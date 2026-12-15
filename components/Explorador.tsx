'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { PainelCnpj } from '@/components/cnpj/PainelCnpj';
import { LARGURA_AMPLA } from '@/components/ui/estilos';
import { hrefAlertaDaBusca } from '@/lib/alertaDaBusca';
import { consultarCnpj, type RespostaCnpj } from '@/lib/cliente/cnpj';
import { trocarEndereco } from '@/lib/cliente/endereco';
import { medir } from '@/lib/cliente/medir';
import { rastrear } from '@/lib/cliente/rastrear';
import { registrar } from '@/lib/cliente/registrar';
import { guardarUltimaBusca, guardarVolta, tomarVolta, type Volta } from '@/lib/cliente/volta';
import { FILTROS_VAZIOS, normalizarTela, ordemEfetiva, paraParametros, recursosUsados } from '@/lib/filtros';
import { moedaCurta } from '@/lib/formato';
import type { Raio } from '@/lib/geo';
import { filtrosDoRecorte, indicadoresDaAbertura, juntarEditais, proximaPagina, temMais, tituloDaBusca, type NumerosAbertura } from '@/lib/inicio';
import { ofertaDaBusca } from '@/lib/ofertaBusca';
import { resumirPontos } from '@/lib/painel';
import { urlDosPontos } from '@/lib/pontosMapa';
import { segmentoDaBusca } from '@/lib/rastreio';
import { temTermo } from '@/lib/relevancia/termos';
import type { Cidade, EditalResumo, FiltrosTela, Ordem, PontoMapa, ResultadoBusca } from '@/lib/tipos';
import { mesmaBusca, urlDaBusca, type EstadoTela, type Vista } from '@/lib/urlBusca';
import { CartaoCurso } from './CartaoCurso';
import { Mapa } from './Mapa';
import { Abertura } from './inicio/Abertura';
import { BarraFiltros, FiltrosRapidos, SeletorVista } from './inicio/BarraFiltros';
import { BuscaPrincipal } from './inicio/BuscaPrincipal';
import { BuscaTopo, type PedidoTopo } from './inicio/BuscaTopo';
import { CabecalhoResultados } from './inicio/CabecalhoResultados';
import { ColunaLista } from './inicio/ColunaLista';
import { FolhaFiltros } from './inicio/FolhaFiltros';
import { IconeFechar, IconeLista, IconeMapa } from './inicio/Icones';
import { OfertaBusca } from './inicio/OfertaBusca';
import { ResumoMercado } from './inicio/ResumoMercado';

const ERRO_LISTA = 'Não foi possível buscar agora. Confira a conexão e tente de novo.';
const ERRO_MAPA = 'Não foi possível carregar o mapa agora.';
const TEMPO_LIMITE_MS = 20_000;

/** Abaixo de lg (1024 px) a lista vem primeiro e o mapa é uma tela à parte. */
const CONSULTA_CELULAR = '(max-width: 1023px)';
const ehCelular = () => window.matchMedia(CONSULTA_CELULAR).matches;
/** Rolagem suave, menos para quem pediu ao sistema menos movimento. */
const comportamento = (): ScrollBehavior => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

/** Busca JSON da API. O erro lançado sempre traz texto em português: o da API, quando houver, ou o `padrao`. */
async function obter<T>(url: string, padrao: string): Promise<T> {
  let resposta: Response;
  try {
    // Sem prazo, uma busca travada deixaria o botão "Buscando…" desabilitado para sempre.
    const signal = typeof AbortSignal.timeout === 'function' ? AbortSignal.timeout(TEMPO_LIMITE_MS) : undefined;
    resposta = await fetch(url, { signal });
  } catch {
    throw new Error(padrao);
  }
  let corpo: unknown = null;
  try {
    corpo = await resposta.json();
  } catch {
    // página de erro que não é JSON (502 do servidor, por exemplo)
  }
  if (!resposta.ok) {
    const erro = typeof corpo === 'object' && corpo !== null ? (corpo as { erro?: unknown }).erro : null;
    throw new Error(typeof erro === 'string' && erro.trim() ? erro : padrao);
  }
  if (corpo === null) throw new Error(padrao);
  return corpo as T;
}

const mensagem = (e: unknown, padrao: string) => (e instanceof Error && e.message ? e.message : padrao);

/** Evento "busca" com o total achado (null: a busca falhou). */
function registrarBusca(f: FiltrosTela, total: number | null) {
  registrar('busca', { q: f.q.trim() || null, uf: f.uf || null, dias: f.dias, total });
  const parametros = { segmento: segmentoDaBusca(f.q), uf: f.uf || null };
  rastrear('search_performed', parametros);
  if (total !== null) rastrear('search_results_viewed', { ...parametros, resultados: total });
}

type Props = {
  filtrosIniciais: FiltrosTela;
  /** Vista, página e ordem lidas do endereço. */
  estadoInicial: EstadoTela;
  /** Lista da busca do endereço, já consultada no servidor. */
  inicial: ResultadoBusca;
  agoraInicial: string;
  atualizadoEm: string | null;
  /** Novas em 7 dias e valor mediano do país (null: a consulta falhou). Só aparecem na abertura, sem busca. */
  numerosAbertura: NumerosAbertura | null;
  /** Oferta do Pro junto da busca (mostrarOferta, decidido no servidor). */
  oferta: boolean;
  /** Pontos do mapa da busca do endereço, chegando depois do HTML (null: sem filtros, vêm da CDN, ou falhou). */
  pontosIniciais: Promise<PontoMapa[] | null> | null;
};

/** Parte do estado guardada ao sair da página (o resto da Volta é calculado na hora de guardar). */
type Guardavel = Pick<Volta, 'filtros' | 'resultado' | 'selecionadoId'>;

/**
 * Tela de busca (página inicial): campo, filtros presos no topo e os resultados em lista, mapa ou os dois lado a lado. Guarda a
 * busca no endereço, restaura tudo na volta do edital e mede a busca.
 */
export function Explorador({ filtrosIniciais, estadoInicial, inicial, agoraInicial, atualizadoEm, numerosAbertura, oferta, pontosIniciais }: Props) {
  const [filtros, setFiltros] = useState<FiltrosTela>(filtrosIniciais);
  // Lista, mapa ou os dois; a página e a ordem da lista. Vão no endereço e não contam como busca.
  const [vista, setVista] = useState<Vista>(estadoInicial.vista);
  // O mapa (biblioteca e fundo) só é baixado onde aparece: no celular, só na vista Mapa. null = ainda não se sabe a largura.
  const [celular, setCelular] = useState<boolean | null>(null);
  // Lista que carrega ao rolar: a primeira página que o endereço pediu (as seguintes se juntam embaixo, fora do endereço).
  const primeiraPagina = useRef(estadoInicial.pagina);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erroMais, setErroMais] = useState<string | null>(null);
  const [ordem, setOrdem] = useState<Ordem | null>(estadoInicial.ordem);
  const [resultado, setResultado] = useState<ResultadoBusca>(inicial);
  // Última busca já respondida: a oferta só muda com o resultado na tela (nunca com um total velho, nem ao trocar a ordem).
  const [buscaPronta, setBuscaPronta] = useState<{ filtros: FiltrosTela; total: number } | null>({ filtros: filtrosIniciais, total: inicial.total });
  // Campo da busca com um CNPJ: a empresa e as categorias aparecem embaixo dele (a busca só roda em "Ver editais").
  const [cnpj, setCnpj] = useState<
    { estado: 'carregando' } | { estado: 'erro'; erro: string } | { estado: 'ok'; r: RespostaCnpj } | null
  >(null);
  const verCnpj = useCallback(async (numero: string) => {
    setCnpj({ estado: 'carregando' });
    try {
      setCnpj({ estado: 'ok', r: await consultarCnpj(numero) });
    } catch (falha) {
      setCnpj({ estado: 'erro', erro: falha instanceof Error ? falha.message : 'Não deu para consultar o CNPJ agora.' });
    }
  }, []);
  const [agora, setAgora] = useState(() => new Date(agoraInicial));
  const [carregandoLista, setCarregandoLista] = useState(false);
  const [erroLista, setErroLista] = useState<string | null>(null);
  const [erroMapa, setErroMapa] = useState<string | null>(null);
  const [pontos, setPontos] = useState<PontoMapa[]>([]);
  // Falso enquanto os pontos da busca atual não chegam: a soma dos valores e o resumo do mercado esperam por eles.
  const [pontosProntos, setPontosProntos] = useState(false);
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null);
  const [folhaAberta, setFolhaAberta] = useState(false);
  // Erro do Exportar (o botão fica no cabeçalho dos resultados, o aviso na lista); some quando a busca muda.
  const [erroExportar, setErroExportar] = useState<string | null>(null);
  // Falso até o primeiro filtro mudado pelo usuário: o foco do mapa na abertura (link direto, volta do edital) não anima.
  const [animarFoco, setAnimarFoco] = useState(false);
  // Sede de cada município já visto no mapa: centro do círculo do raio (a cidade escolhida sempre veio de um ponto do mapa).
  const [centros, setCentros] = useState<Record<string, [number, number]>>({});
  // Numeração dos pedidos: só a resposta do pedido mais recente pode mudar a tela.
  const pedidoLista = useRef(0);
  const pedidoMapa = useRef(0);
  // Para voltar do edital no mesmo lugar: a posição da página, a busca do mapa e o estado da tela.
  const rolagemPagina = useRef(0);
  const rolagemPaginaPendente = useRef<number | null>(null);
  const filtrosDoMapa = useRef<FiltrosTela>(FILTROS_VAZIOS);
  const paraGuardar = useRef<Guardavel | null>(null);
  // Começo dos resultados, para onde a página vai quando a busca muda com a pessoa lá embaixo na lista.
  const inicioLista = useRef<HTMLElement>(null);
  const rolarDepois = useRef<'topo' | 'resultados' | null>(null);
  // O que vai no endereço além dos filtros (vista, página, ordem), sempre o mais recente (callbacks antigos leem daqui).
  const estadoAtual = useRef<EstadoTela>(estadoInicial);
  /** Escreve a busca no endereço com o estado atual mais as mudanças (sem recarregar nem criar entrada no histórico). */
  const escreverEndereco = useCallback((f: FiltrosTela, mudancas: Partial<EstadoTela> = {}) => {
    estadoAtual.current = { ...estadoAtual.current, ...mudancas };
    trocarEndereco(urlDaBusca(f, estadoAtual.current));
  }, []);

  const painel = useMemo(() => resumirPontos(pontos), [pontos]);
  const parametrosBusca = paraParametros(filtros, { ordem }).toString();
  useEffect(() => setErroExportar(null), [parametrosBusca]);
  // O mapa não recebe a cidade sozinha (mostra todas): aí a soma dos pontos não é a da lista.
  const somaVale = pontosProntos && !(filtros.cidade && !filtros.raio);
  const valorTotal = somaVale ? moedaCurta(painel.valorTotal) : null;
  const selecionado = resultado.editais.find((e) => e.id === selecionadoId) ?? null;
  const comTermo = temTermo(filtros.q);
  const comBusca = paraParametros(filtros).toString() !== '';
  const ofertaBuscada = oferta && buscaPronta ? ofertaDaBusca(buscaPronta.filtros, buscaPronta.total) : null;
  // Sede do município filtrado (com ou sem raio): o mapa vai até ela; com raio, ela é o centro do círculo.
  const centro = filtros.cidade ? centros[filtros.cidade.ibge] : undefined;
  const sedeMapa = centro ?? null;
  const raioMapa = useMemo<Raio | null>(
    () => (centro && filtros.raio ? { lng: centro[0], lat: centro[1], km: filtros.raio } : null),
    [centro, filtros.raio],
  );
  const soMapa = vista === 'mapa';
  const mostrarMapa = celular !== null && (soMapa || (vista === 'combinada' && !celular));

  useEffect(() => {
    const consulta = window.matchMedia(CONSULTA_CELULAR);
    const mudou = () => setCelular(consulta.matches);
    mudou();
    consulta.addEventListener('change', mudou);
    return () => consulta.removeEventListener('change', mudou);
  }, []);

  // A abertura sai da tela junto com a busca e muda a altura da página: rolar antes do desenho erraria o destino.
  useEffect(() => {
    const destino = rolarDepois.current;
    if (!destino) return;
    rolarDepois.current = null;
    if (destino === 'topo') window.scrollTo({ top: 0, behavior: comportamento() });
    // Quem mudou um filtro no topo continua onde está; quem estava no meio da lista volta ao começo dela.
    else if ((inicioLista.current?.getBoundingClientRect().top ?? 0) < 0) inicioLista.current?.scrollIntoView({ block: 'start' });
  }, [filtros]);

  /**
   * 'ok', 'erro' (falha) ou 'velho' (um pedido mais novo tomou o lugar: esta resposta não vale).
   * `aoTerminar`: total achado (null se falhou); não roda quando um pedido mais novo tomou o lugar.
   */
  const carregarLista = useCallback(
    async (
      f: FiltrosTela,
      lista: { pagina?: number; ordem?: Ordem | null; aoTerminar?: (total: number | null) => void } = {},
    ): Promise<'ok' | 'erro' | 'velho'> => {
      const id = ++pedidoLista.current;
      // A posição de uma volta do edital que ainda não foi aplicada é da lista antiga: não vale para a nova.
      rolagemPaginaPendente.current = null;
      setCarregandoLista(true);
      setErroMais(null);
      try {
        const ordemPedida = lista.ordem === undefined ? estadoAtual.current.ordem : lista.ordem;
        const novo = await obter<ResultadoBusca>(`/api/busca?${paraParametros(f, { pagina: lista.pagina ?? 1, ordem: ordemPedida })}`, ERRO_LISTA);
        if (id !== pedidoLista.current) return 'velho';
        setResultado(novo);
        lista.aoTerminar?.(novo.total);
        if (f.q.trim()) medir('buscou', { chave: 'dia' });
        setSelecionadoId(null);
        setAgora(new Date());
        setErroLista(null);
        return 'ok';
      } catch (e) {
        if (id !== pedidoLista.current) return 'velho';
        lista.aoTerminar?.(null);
        setErroLista(mensagem(e, ERRO_LISTA));
        return 'erro';
      } finally {
        if (id === pedidoLista.current) setCarregandoLista(false);
      }
    },
    [],
  );

  /** `pronto`: os pontos que o servidor já mandou com a página (sem eles, ou se falharam, pede a /api/mapa). */
  const carregarMapa = useCallback(async (f: FiltrosTela, pronto?: Promise<PontoMapa[] | null> | null) => {
    const id = ++pedidoMapa.current;
    filtrosDoMapa.current = f;
    setPontosProntos(false);
    try {
      // Os mesmos parâmetros da lista (o servidor ignora a cidade sem raio no mapa).
      // A promessa que vem do servidor é a do React: o `.catch()` dela não devolve outra promessa, então `await` com try.
      let daPagina: PontoMapa[] | null = null;
      if (pronto) {
        try {
          daPagina = await pronto;
        } catch {
          daPagina = null;
        }
      }
      const novos = daPagina ?? (await obter<PontoMapa[]>(urlDosPontos(paraParametros(f)), ERRO_MAPA));
      if (id !== pedidoMapa.current) return;
      setPontos(novos);
      setCentros((anteriores) => {
        const todos = { ...anteriores };
        for (const p of novos) todos[p.codigo_ibge] = [p.lng, p.lat];
        return todos;
      });
      setPontosProntos(true);
      setErroMapa(null);
    } catch (e) {
      if (id !== pedidoMapa.current) return;
      setErroMapa(mensagem(e, ERRO_MAPA));
    }
  }, []);

  // Estado que a página guarda ao sair (a limpeza do efeito de montagem não enxerga o estado novo).
  useEffect(() => {
    paraGuardar.current = { filtros, resultado, selecionadoId };
  }, [filtros, resultado, selecionadoId]);

  // Última busca, para o "Buscar" da barra do celular nas outras páginas.
  useEffect(() => guardarUltimaBusca(urlDaBusca(filtros, { ordem })), [filtros, ordem]);

  // Volta do edital: devolve a página à posição em que estava.
  useEffect(() => {
    if (rolagemPaginaPendente.current === null) return;
    window.scrollTo(0, rolagemPaginaPendente.current);
    rolagemPaginaPendente.current = null;
  }, [resultado]);

  // Posição da página ao sair. A limpeza de um efeito de layout roda antes de o Next levar a página nova ao topo;
  // a do useEffect abaixo (que guarda a volta e vem depois desta) pode rodar já com a página nova na tela.
  useLayoutEffect(
    () => () => {
      rolagemPagina.current = window.scrollY;
    },
    [carregarMapa, filtrosIniciais, estadoInicial],
  );

  // Montagem: voltando do edital (mesmo endereço), restaura busca, lista e posição; senão, vale o que o servidor
  // desenhou. Ao sair da página (ir ao edital, a outra aba), guarda o estado para a volta.
  useEffect(() => {
    const volta = tomarVolta(window.location.pathname + window.location.search);
    if (volta) {
      setFiltros(volta.filtros);
      setResultado(volta.resultado);
      setBuscaPronta({ filtros: volta.filtros, total: volta.resultado.total });
      setSelecionadoId(volta.selecionadoId);
      // Os prazos ("restam 2 dias") contam a partir de agora, não da hora em que a lista foi guardada.
      setAgora(new Date());
      rolagemPaginaPendente.current = volta.rolagemPagina ?? null;
      void carregarMapa(volta.filtrosMapa);
    } else {
      // Endereço canônico (ordem dos parâmetros, valores inválidos fora): a volta compara por ele.
      trocarEndereco(urlDaBusca(filtrosIniciais, estadoInicial));
      // Busca que chegou pronta no endereço (link do CNPJ, anúncio, compartilhada): conta, com o total do servidor.
      if (filtrosIniciais.q.trim()) registrarBusca(filtrosIniciais, inicial.total);
      // A lista veio pronta do servidor; os pontos da mesma busca vêm com a página (ou da CDN, sem filtros).
      void carregarMapa(filtrosIniciais, pontosIniciais);
    }
    return () => {
      const atual = paraGuardar.current;
      if (!atual) return;
      guardarVolta({
        ...atual,
        endereco: urlDaBusca(atual.filtros, estadoAtual.current),
        filtrosMapa: filtrosDoMapa.current,
        rolagemPagina: rolagemPagina.current,
      });
    };
  }, [carregarMapa, filtrosIniciais, estadoInicial, inicial.total, pontosIniciais]);

  /** Troca a vista e escreve no endereço. Não busca de novo: os pontos já estão carregados (ou são pedidos outra vez, se falharam). */
  function mudarVista(v: Vista) {
    if (v === vista) return;
    setVista(v);
    escreverEndereco(filtros, { vista: v });
    if (ehCelular()) window.scrollTo({ top: 0 });
    if (v !== 'lista' && erroMapa !== null) void carregarMapa(filtrosDoMapa.current);
  }

  /** Aplica filtros novos: a lista sempre; o mapa só quando muda o que ele recebe. Toda mudança respondida grava o evento "busca". */
  function aplicar(pedido: FiltrosTela, opcoes: { aoTopo?: boolean; vista?: Vista } = {}) {
    // Sem município não há raio (trocar a UF ou tirar a cidade tira o raio também).
    const novo = normalizarTela(pedido);
    // O mapa recebe tudo menos a cidade sozinha; com raio, recebe a cidade e o raio.
    const mudouMapa = paraParametros(novo, { comCidade: false }).toString() !== paraParametros(filtros, { comCidade: false }).toString();
    setFiltros(novo);
    setAnimarFoco(true);
    // Filtro novo começa na página 1 (a ordem escolhida fica).
    primeiraPagina.current = 1;
    // Quem buscou pelo campo volta ao topo, com o campo e os resultados na mesma tela (efeito acima, depois do desenho).
    rolarDepois.current = opcoes.aoTopo ? 'topo' : 'resultados';
    if (opcoes.vista) setVista(opcoes.vista);
    escreverEndereco(novo, { pagina: 1, ...(opcoes.vista ? { vista: opcoes.vista } : {}) });
    for (const recurso of recursosUsados(filtros, novo)) registrar('usou_recurso', { recurso });
    void carregarLista(novo, {
      aoTerminar: (total) => {
        registrarBusca(novo, total);
        setBuscaPronta(total === null ? null : { filtros: novo, total });
      },
    });
    // Repetir a busca depois de um erro do mapa tenta o mapa de novo.
    if (mudouMapa || erroMapa !== null) void carregarMapa(novo);
  }

  /** Busca pelo campo ou por um exemplo: o lugar e os outros filtros continuam valendo (aparecem logo abaixo do campo). */
  function buscar(q: string) {
    aplicar({ ...filtros, q }, { aoTopo: true });
  }

  /** Busca do topo (sem busca na tela): termo, estado e a aba de recorte (publicados na semana ou encerram em 7 dias). */
  function buscarDoTopo({ q, uf, recorte }: PedidoTopo) {
    aplicar({ ...filtros, q, uf, cidade: uf === filtros.uf ? filtros.cidade : null, ...filtrosDoRecorte(recorte) }, { aoTopo: true });
  }

  // O Mapa guarda o callback numa ref atualizada a cada render: uma função comum basta.
  // No mapa em tela inteira, escolher a cidade mostra os editais dela (no celular, a lista).
  function escolherCidade(c: Cidade) {
    aplicar({ ...filtros, cidade: c }, soMapa ? { vista: 'combinada', aoTopo: true } : {});
  }

  const fecharFolha = useCallback(() => setFolhaAberta(false), []);

  /** Mouse sobre um card (computador): o ponto dele acende no mapa. Clicar abre o edital. */
  function selecionar(e: EditalResumo) {
    setSelecionadoId(e.id);
  }

  /**
   * Fim da lista na tela (ou "Carregar mais"): acrescenta a próxima página da mesma busca, sem repetir. Não grava o evento
   * "busca", não muda o mapa nem o endereço (a volta do edital guarda a lista inteira). Uma busca nova no meio do caminho
   * descarta esta resposta.
   */
  async function carregarMais() {
    if (carregandoMais || carregandoLista || !temMais(resultado)) return;
    const pedido = pedidoLista.current;
    setCarregandoMais(true);
    setErroMais(null);
    try {
      const pagina = proximaPagina(primeiraPagina.current, resultado.editais.length);
      const novo = await obter<ResultadoBusca>(`/api/busca?${paraParametros(filtros, { pagina, ordem: estadoAtual.current.ordem })}`, ERRO_LISTA);
      if (pedido !== pedidoLista.current) return;
      setResultado((r) => ({ total: novo.total, editais: juntarEditais(r.editais, novo.editais) }));
    } catch (e) {
      if (pedido === pedidoLista.current) setErroMais(mensagem(e, ERRO_LISTA));
    } finally {
      setCarregandoMais(false);
    }
  }

  /** Outra ordem da mesma busca: recomeça da página 1; não grava o evento "busca"; o mapa não muda. */
  async function mudarOrdem(o: Ordem) {
    const antes = { ordem, pagina: primeiraPagina.current };
    setOrdem(o);
    primeiraPagina.current = 1;
    escreverEndereco(filtros, { ordem: o, pagina: 1 });
    // Falhou: a lista na tela é a da ordem anterior; o seletor e o endereço voltam para ela.
    if ((await carregarLista(filtros, { pagina: 1, ordem: o })) === 'erro') {
      setOrdem(antes.ordem);
      primeiraPagina.current = antes.pagina;
      escreverEndereco(filtros, { ordem: antes.ordem, pagina: antes.pagina });
    }
  }

  const painelCnpj = cnpj ? (
        <div className="relative mt-2 text-left motion-safe:animate-entrar">
          {cnpj.estado === 'carregando' ? (
            <p role="status" className="rounded-lg border border-line bg-raised p-4 text-sm text-ink-muted">
              Consultando o CNPJ…
            </p>
          ) : cnpj.estado === 'erro' ? (
            <p role="alert" className="rounded-lg bg-pin-soft p-4 pr-12 text-sm text-pin-strong">
              {cnpj.erro}
            </p>
          ) : (
            <PainelCnpj
              key={cnpj.r.empresa.razao}
              r={cnpj.r}
              aoVer={(q, uf) => {
                setCnpj(null);
                aplicar({ ...FILTROS_VAZIOS, q, uf }, { aoTopo: true });
              }}
            />
          )}
          <button
            type="button"
            onClick={() => setCnpj(null)}
            aria-label="Fechar"
            className="absolute right-1 top-1 flex size-11 items-center justify-center rounded-sm text-ink-muted hover:bg-sunken"
          >
            <IconeFechar className="size-4" />
          </button>
        </div>
      ) : null;

  return (
    <div className="flex flex-col">
      {comBusca ? (
        <div className={LARGURA_AMPLA}>
          <div className="max-w-[720px] pb-2 pt-3 lg:pt-4">
            <BuscaPrincipal q={filtros.q} carregando={carregandoLista} aoBuscar={buscar} aoCnpj={verCnpj} />
            {painelCnpj}
          </div>
        </div>
      ) : (
        <Abertura indicadores={indicadoresDaAbertura(resultado.total, numerosAbertura)} aoBuscar={buscar}>
          <BuscaTopo carregando={carregandoLista} aoBuscar={buscarDoTopo} aoCnpj={verCnpj} />
          <div className="mx-auto max-w-[720px]">{painelCnpj}</div>
        </Abertura>
      )}
      {/* Filtros presos no topo enquanto a lista rola. */}
      <div className="sticky top-0 z-30 border-b border-line bg-surface">
        <div className={`${LARGURA_AMPLA} flex items-center gap-3 py-2`}>
          <div className="flex min-w-0 flex-1 lg:hidden">
            <FiltrosRapidos filtros={filtros} aoMudar={aplicar} aoAbrir={() => setFolhaAberta(true)} />
          </div>
          <div className="hidden min-w-0 flex-1 lg:flex">
            <BarraFiltros filtros={filtros} pontos={pontos} aoMudar={aplicar} />
          </div>
          <div className="hidden lg:block">
            <SeletorVista vista={vista} aoMudar={mudarVista} />
          </div>
        </div>
      </div>
      <main className={`${LARGURA_AMPLA} pb-10 pt-4 lg:pt-5`}>
        <div className={vista === 'combinada' ? 'lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:items-start lg:gap-6' : ''}>
          <section
            aria-label="Lista de editais"
            ref={inicioLista}
            className={`flex min-w-0 scroll-mt-[72px] flex-col gap-4 ${vista === 'lista' ? 'mx-auto w-full max-w-[1120px]' : ''}`}
          >
            <CabecalhoResultados
              titulo={tituloDaBusca(filtros)}
              principal={comBusca}
              total={resultado.total}
              carregando={carregandoLista}
              valor={valorTotal}
              atualizadoEm={atualizadoEm}
              agora={agora}
              ordem={ordemEfetiva(ordem, comTermo)}
              temTermo={comTermo}
              aoMudarOrdem={mudarOrdem}
              parametrosBusca={parametrosBusca}
              aoErroExportar={setErroExportar}
              exportarLimitado={Boolean(resultado.bloqueados)}
              hrefAlerta={hrefAlertaDaBusca(filtros)}
            />
            {soMapa ? (
              [erroLista, erroExportar].filter(Boolean).map((erro) => (
                <p key={erro} role="alert" className="rounded-md bg-pin-soft px-4 py-3 text-sm text-pin-strong">
                  {erro}
                </p>
              ))
            ) : (
              <>
                {somaVale ? (
                  <ResumoMercado painel={painel} aoEscolherUf={(uf) => aplicar({ ...filtros, uf, cidade: null })} aoEscolherCidade={escolherCidade} />
                ) : null}
                <ColunaLista
                  resultado={resultado}
                  agora={agora}
                  filtros={filtros}
                  carregandoLista={carregandoLista}
                  erro={erroLista}
                  erroExportar={erroExportar}
                  aoSelecionar={selecionar}
                  carregandoMais={carregandoMais}
                  erroMais={erroMais}
                  aoCarregarMais={carregarMais}
                  aoRecomecar={() => void carregarLista(filtros, { pagina: 1 })}
                  aoAplicar={aplicar}
                  oferta={
                    ofertaBuscada && buscaPronta ? (
                      <OfertaBusca key={ofertaBuscada.chave} oferta={ofertaBuscada} segmento={segmentoDaBusca(buscaPronta.filtros.q)} total={buscaPronta.total} />
                    ) : null
                  }
                  noMeio={<CartaoCurso id="curso-inicio" />}
                />
              </>
            )}
          </section>
          {vista === 'lista' ? null : (
            <section
              aria-label="Mapa"
              className={
                soMapa
                  ? 'relative mt-4 h-[calc(100svh-250px)] min-h-[380px] overflow-hidden rounded-lg border border-line bg-[#f8f6f0] lg:h-[calc(100dvh-190px)]'
                  : 'sticky top-[68px] hidden h-[calc(100dvh-84px)] overflow-hidden rounded-lg border border-line bg-[#f8f6f0] lg:block'
              }
            >
              {mostrarMapa ? (
                <Mapa pontos={pontos} destaque={selecionado?.codigo_ibge ?? null} aoEscolherCidade={escolherCidade} raio={raioMapa} sede={sedeMapa} animarFoco={animarFoco} />
              ) : null}
              <p className="pointer-events-none absolute bottom-2 left-2 z-10 rounded-xs bg-raised/90 px-2 py-1 text-xs text-ink-muted">
                Cada ponto é a sede do órgão, não o local de entrega.
              </p>
              {erroMapa ? (
                <p role="alert" className="absolute left-3 top-3 z-10 max-w-[calc(100%-5rem)] rounded-md bg-pin-soft px-3 py-2 text-xs text-pin-strong">
                  {erroMapa}
                </p>
              ) : null}
            </section>
          )}
        </div>
      </main>
      {/* Celular: um toque troca entre a lista e o mapa, sempre ao alcance do polegar. */}
      <button
        type="button"
        onClick={() => mudarVista(soMapa ? 'combinada' : 'mapa')}
        className="fixed bottom-[calc(var(--altura-barra)+14px)] left-1/2 z-30 inline-flex h-11 -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-5 text-[15px] font-semibold text-surface shadow-flutua lg:hidden"
      >
        {soMapa ? <IconeLista className="size-4" /> : <IconeMapa className="size-4" />}
        {soMapa ? 'Lista' : 'Mapa'}
      </button>
      <FolhaFiltros
        aberta={folhaAberta}
        filtros={filtros}
        pontos={pontos}
        // Aplicar sem mudar nada só fecha (não refaz a busca).
        aoAplicar={(f) => {
          if (!mesmaBusca(f, filtros)) aplicar(f, { aoTopo: true });
        }}
        aoFechar={fecharFolha}
      />
    </div>
  );
}
