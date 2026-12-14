import type { Banco, EstadoSync } from './banco';
import { LIMITE_CATCH_UP, PAGINAS_DE_RECUO, PARALELISMO, UF_BRASIL } from './config';
import { hojeBrasilia, somarDias } from './datas';
import { palavrasDosItens, resumirItens } from './itens';
import {
  chaveDaLinha,
  contratacaoParaLinha,
  estaAberta,
  foraDaRetencao,
  itemParaLinha,
  type ChaveCompra,
  type LinhaContratacao,
  type LinhaItem,
} from './mapear';
import type { ClientePncp, FiltroContratacoes, PaginaContratacoes } from './pncp/cliente';
import { validarContratacao, validarItem } from './pncp/esquemas';
import type { Resumo } from './resumo';

export type Dependencias = {
  cliente: Pick<ClientePncp, 'paginarContratacoes' | 'paginarPropostas' | 'listarItens'>;
  banco: Banco;
  resumo: Resumo;
  agora: () => Date;
  /** Linhas de progresso (uma por chave) para o log da rodada. */
  log?: (linha: string) => void;
  /** Abertas novas ou alteradas, já com os itens gravados (vão para o IndexNow no fim da rodada). */
  novidades?: (linhas: LinhaContratacao[]) => void;
  /** O tempo desta parte da rodada acabou: para depois da página atual, guardando onde parou. */
  esgotou?: () => boolean;
};

/** O tempo acabou no meio de um dia: não é erro, a próxima rodada continua da página guardada. */
export class TempoEsgotado extends Error {
  constructor(readonly pagina: number) {
    super(`tempo da rodada acabou na página ${pagina}`);
    this.name = 'TempoEsgotado';
  }
}

/** Mede uma chave UF × modalidade e emite a linha de progresso ao terminar. */
export function medirChave(prefixo: 'sync' | 'carga', chave: string, deps: Dependencias) {
  const inicio = Date.now();
  const paginasAntes = deps.resumo.paginas;
  return (erro?: string): void => {
    const paginas = deps.resumo.paginas - paginasAntes;
    const segundos = Math.round((Date.now() - inicio) / 1000);
    const base = `[${prefixo}] ${chave} ${erro === undefined ? 'ok' : 'erro'} · ${paginas} páginas · ${segundos} s`;
    deps.log?.(erro === undefined ? base : `${base} · ${erro}`);
  };
}

export function mensagemDe(erro: unknown): string {
  return erro instanceof Error ? erro.message : String(erro);
}

export function processarRegistros(registros: unknown[], resumo: Resumo): LinhaContratacao[] {
  const porId = new Map<string, LinhaContratacao>();
  for (const bruto of registros) {
    const v = validarContratacao(bruto);
    if (!v.ok) {
      resumo.contarInvalido(v.id, v.motivo);
      continue;
    }
    try {
      const linha = contratacaoParaLinha(v.valor);
      porId.set(linha.id, linha);
    } catch (erro) {
      resumo.contarInvalido(v.valor.numeroControlePNCP, mensagemDe(erro));
    }
  }
  const linhas = [...porId.values()];
  resumo.contarValidos(linhas.length);
  return linhas;
}

export function mudou(linha: LinhaContratacao, conhecidas: Map<string, string>): boolean {
  const anterior = conhecidas.get(linha.id);
  return anterior === undefined || Date.parse(linha.atualizada_pncp_em) > Date.parse(anterior);
}

/**
 * Lê os itens de cada compra no PNCP e grava, numa chamada só, as palavras de todas as descrições e o resumo
 * (o texto dos itens não fica no banco). Devolve os ids das compras concluídas.
 */
export async function sincronizarItens(compras: ChaveCompra[], deps: Dependencias): Promise<Set<string>> {
  const gravadas = new Set<string>();
  const fila = [...compras];
  // Poucas por vez, para o fim do tempo valer no meio de uma página lenta (antes, 50 compras entravam na fila de uma vez).
  const trabalhador = async () => {
    for (let compra = fila.shift(); compra && !deps.esgotou?.(); compra = fila.shift()) {
      try {
        const brutos = await deps.cliente.listarItens(compra);
        const porNumero = new Map<number, LinhaItem>();
        for (const bruto of brutos) {
          const v = validarItem(bruto, compra.id);
          if (v.ok) porNumero.set(v.valor.numeroItem, itemParaLinha(v.valor, compra.id));
          else deps.resumo.registrarAviso(`item:${v.id}`, v.motivo);
        }
        const itens = [...porNumero.values()];
        if (itens.length === 0) {
          // Lista vazia pode ser resposta transitória do PNCP: não apagar o que já temos.
          deps.resumo.registrarAviso(`itens:${compra.id}`, 'lista de itens vazia; palavras e resumo antigos mantidos');
        } else {
          await deps.banco.gravarResumoItens(compra.id, palavrasDosItens(itens.map((i) => i.descricao)), resumirItens(itens));
        }
        deps.resumo.contarItens(1, itens.length);
        gravadas.add(compra.id);
      } catch (erro) {
        deps.resumo.registrarAviso(`itens:${compra.id}`, mensagemDe(erro));
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALELISMO, compras.length) }, trabalhador));
  return gravadas;
}

const EPOCA = '1970-01-01T00:00:00.000Z';

export async function gravarPagina(recebidas: LinhaContratacao[], deps: Dependencias): Promise<void> {
  if (recebidas.length === 0) return;
  const agora = deps.agora();
  const conhecidas = await deps.banco.atualizacoesConhecidas(recebidas.map((l) => l.id));
  const fora = recebidas.filter((l) => foraDaRetencao(l, agora));
  if (fora.length > 0) {
    deps.resumo.contarForaDaRetencao(fora.length);
    // Já gravada e agora fora da retenção (prazo passou de 7 dias ou sumiu): sai do banco em vez de ficar velha.
    const remover = fora.filter((l) => conhecidas.has(l.id)).map((l) => l.id);
    if (remover.length > 0) await deps.banco.removerContratacoes(remover);
  }
  const linhas = recebidas.filter((l) => !foraDaRetencao(l, agora));
  if (linhas.length === 0) return;
  const precisamItens = new Set(linhas.filter((l) => estaAberta(l, agora) && mudou(l, conhecidas)).map((l) => l.id));
  // Ordem de gravação: quem precisa de itens entra primeiro com o timestamp anterior (ou 1970, se for nova).
  // Se o processo cair antes de os itens gravarem, a próxima rodada ainda vê a compra como alterada
  // e busca os itens de novo; o timestamp real só vale depois que os itens entram.
  const recusadas = await deps.banco.upsertContratacoes(
    linhas.map((l) => (precisamItens.has(l.id) ? { ...l, atualizada_pncp_em: conhecidas.get(l.id) ?? EPOCA } : l)),
  );
  for (const { id, motivo } of recusadas) {
    deps.resumo.contarInvalido(id, motivo);
    precisamItens.delete(id);
  }
  deps.resumo.contarContratacoes(linhas.length - recusadas.length);
  if (precisamItens.size === 0) return;
  const comItens = await sincronizarItens(linhas.filter((l) => precisamItens.has(l.id)).map(chaveDaLinha), deps);
  const definitivas = linhas.filter((l) => comItens.has(l.id));
  if (definitivas.length > 0) {
    await deps.banco.upsertContratacoes(definitivas);
    deps.novidades?.(definitivas);
  }
}

export async function processarPaginas(paginas: AsyncIterable<PaginaContratacoes>, deps: Dependencias): Promise<void> {
  for await (const pagina of paginas) {
    deps.resumo.contarPagina();
    await gravarPagina(processarRegistros(pagina.registros, deps.resumo), deps);
    if (pagina.pagina < pagina.totalPaginas && deps.esgotou?.()) throw new TempoEsgotado(pagina.pagina);
  }
}

export function processarJanela(
  endpoint: 'publicacao' | 'atualizacao',
  filtro: FiltroContratacoes,
  deps: Dependencias,
  paginaInicial = 1,
): Promise<void> {
  return processarPaginas(deps.cliente.paginarContratacoes(endpoint, filtro, paginaInicial), deps);
}

export function chaveEstado(uf: string, modalidade: number): string {
  return `atualizacao:${uf}:${modalidade}`;
}

/**
 * Data de partida de uma chave nacional nova: a mais antiga entre as chaves por UF da mesma modalidade
 * (a última data boa de cada UF), para nenhuma janela se perder na troca para o país inteiro.
 */
export function dataHerdada(estados: EstadoSync[], modalidade: number): string | null {
  const padrao = new RegExp(`^atualizacao:([A-Z]{2}):${modalidade}$`);
  const datas = estados
    .filter((e) => {
      const m = padrao.exec(e.chave);
      return m !== null && m[1] !== UF_BRASIL;
    })
    .map((e) => e.ultima_data)
    .sort();
  return datas[0] ?? null;
}

/**
 * Início da janela de atualização: a última data boa (sem estado, ontem), limitada a
 * 3 h antes de agora. Assim, até as 03h de Brasília a rodada ainda relê ontem (mudanças
 * que o índice do PNCP demora a mostrar); depois disso lê a partir da última data boa.
 * Data no futuro (relógio adiantado) fica limitada pelo segundo termo.
 */
export function inicioDaJanela(ultimaData: string | null | undefined, agora: Date): string {
  const base = ultimaData || somarDias(hojeBrasilia(agora), -1);
  const limite = hojeBrasilia(new Date(agora.getTime() - 3 * 3600 * 1000));
  return base < limite ? base : limite;
}

/** Onde a leitura de um dia parou (linha própria em sync_estado: a data é o dia; `erro` guarda a página). */
export function chaveParada(uf: string, modalidade: number): string {
  return `parada:${uf}:${modalidade}`;
}

const paginaDaParada = (e: EstadoSync | null, dia: string): number =>
  e?.status === 'parcial' && e.ultima_data === dia ? Math.max(1, Number(/^pagina=(\d+)$/.exec(e.erro ?? '')?.[1] ?? 1) - PAGINAS_DE_RECUO) : 1;

/**
 * Lê a modalidade um dia por vez, do mais antigo para hoje, e guarda o avanço a cada dia: uma rodada que falha ou estoura o
 * tempo não refaz o que já leu. Antes a janela inteira valia como uma coisa só e, com alguns dias de atraso, nunca terminava
 * (a sincronização ficou parada de 30/11 a 14/12/2026). Um dia passado que para no meio recomeça poucas páginas antes
 * (compras alteradas depois mudam de dia e puxam as outras para trás); o dia de hoje, que ainda muda, recomeça do zero.
 * Devolve 'ok' (em dia), 'parcial' (o tempo acabou) ou 'erro'.
 */
export async function sincronizarChave(uf: string, modalidade: number, deps: Dependencias): Promise<'ok' | 'parcial' | 'erro'> {
  const chave = chaveEstado(uf, modalidade);
  const parada = chaveParada(uf, modalidade);
  const concluir = medirChave('sync', chave, deps);
  const hoje = hojeBrasilia(deps.agora());
  let dia = somarDias(hoje, -1);
  let estadoLido = false;
  let ultimaBoa: string | null = null;
  const gravar = (status: 'ok' | 'parcial' | 'erro', ultima_data: string, erro: string | null) =>
    // `ultima_execucao` só anda quando a modalidade fica em dia: é dela que sai o "atualizado há…" do site.
    deps.banco.gravarEstado({ chave, ultima_data, ultima_execucao: status === 'ok' ? deps.agora().toISOString() : ultimaBoa, status, erro });
  try {
    const estado = await deps.banco.lerEstado(chave);
    const ultima = estado
      ? estado.ultima_data
      : uf === UF_BRASIL
        ? dataHerdada(await deps.banco.estadosDaModalidade(modalidade), modalidade)
        : null;
    ultimaBoa = estado?.ultima_execucao ?? null;
    estadoLido = true;
    dia = inicioDaJanela(ultima, deps.agora());
    while (dia <= hoje) {
      const inicial = dia < hoje ? paginaDaParada(await deps.banco.lerEstado(parada), dia) : 1;
      await processarJanela('atualizacao', { uf, modalidade, dataInicial: dia, dataFinal: dia }, deps, inicial);
      if (dia === hoje) break;
      dia = somarDias(dia, 1);
      await gravar('parcial', dia, null);
      if (deps.esgotou?.()) throw new TempoEsgotado(0);
    }
    await gravar('ok', hoje, null);
    concluir();
    return 'ok';
  } catch (erro) {
    const mensagem = mensagemDe(erro);
    const semTempo = erro instanceof TempoEsgotado;
    if (semTempo) deps.resumo.registrarAviso(chave, `${mensagem} (dia ${dia}); a próxima rodada continua`);
    else deps.resumo.registrarErro(chave, mensagem);
    concluir(mensagem);
    // Sem ter lido o estado, não sabemos a última data boa: não sobrescrever.
    if (estadoLido) {
      await gravar(semTempo ? 'parcial' : 'erro', dia, semTempo ? null : mensagem.slice(0, 1000)).catch(() => undefined);
      if (semTempo && erro.pagina > 0 && dia < hoje) {
        await deps.banco
          .gravarEstado({ chave: parada, ultima_data: dia, ultima_execucao: deps.agora().toISOString(), status: 'parcial', erro: `pagina=${erro.pagina}` })
          .catch(() => undefined);
      }
    }
    return semTempo ? 'parcial' : 'erro';
  }
}

/**
 * Roda todas as chaves e o catch-up de itens. `prazo` é um instante (ms): o tempo que resta é dividido entre as chaves que
 * faltam, para uma modalidade grande ou lenta não deixar as outras sem rodar; sobrando tempo, as que pararam no meio
 * continuam. Chaves puladas não gravam estado e a próxima rodada as pega.
 */
export async function executarSync(
  deps: Dependencias,
  ufs: string[],
  modalidades: readonly number[],
  prazo?: number,
): Promise<void> {
  const agora = () => deps.agora().getTime();
  const passouDoPrazo = () => prazo !== undefined && agora() >= prazo;
  const naoIniciadas: string[] = [];
  let fila = ufs.flatMap((uf) => modalidades.map((modalidade) => ({ uf, modalidade })));
  for (let volta = 1; fila.length > 0 && !(volta > 1 && passouDoPrazo()); volta++) {
    const incompletas: typeof fila = [];
    for (const [i, { uf, modalidade }] of fila.entries()) {
      if (passouDoPrazo()) {
        if (volta === 1) naoIniciadas.push(chaveEstado(uf, modalidade));
        continue;
      }
      const fimDaChave = prazo === undefined ? Infinity : agora() + (prazo - agora()) / (fila.length - i);
      const resultado = await sincronizarChave(uf, modalidade, { ...deps, esgotou: () => agora() >= fimDaChave });
      if (resultado === 'parcial') incompletas.push({ uf, modalidade });
    }
    fila = incompletas;
  }
  if (naoIniciadas.length > 0) deps.resumo.registrarAviso('prazo da rodada', `chaves não iniciadas: ${naoIniciadas.join(', ')}`);
  if (passouDoPrazo()) return;
  try {
    const pendentes = await deps.banco.abertasSemItens(LIMITE_CATCH_UP);
    await sincronizarItens(pendentes, { ...deps, esgotou: passouDoPrazo });
    deps.log?.(`[sync] catch-up de itens · ${pendentes.length} compras`);
  } catch (erro) {
    deps.resumo.registrarAviso('catch-up de itens', mensagemDe(erro));
  }
}
