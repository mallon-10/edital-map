import { BASE_CONSULTA } from '@/worker/config';
import type { ChaveCompra } from '@/worker/mapear';
import { comPrazo } from './prazo';

/** Mesma espera dos documentos e itens: roda no navegador com a página já na tela. */
const TIMEOUT_MS = 25_000;

/**
 * Dados administrativos da compra que o banco não guarda (aba "Informações completas" do edital). Lidos do PNCP no navegador
 * de quem visita; o que o PNCP não trouxe fica null (a página diz "não informado"), nunca é preenchido por nós.
 */
export type DetalhesCompra = {
  numeroCompra: string | null;
  processo: string | null;
  amparoLegal: { nome: string; descricao: string | null } | null;
  modoDisputa: string | null;
  instrumento: string | null;
  orcamento: string | null;
  linkProcesso: string | null;
  /** Sistema que publicou a compra no PNCP (usuarioNome). */
  sistemaPublicador: string | null;
  fontes: string[];
  unidadeCodigo: string | null;
  poder: string | null;
  incluidaEm: string | null;
  alteradaEm: string | null;
};

const PODERES: Record<string, string> = { E: 'Executivo', L: 'Legislativo', J: 'Judiciário', N: 'Não se aplica' };
const DATA_PNCP = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/;

function objeto(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
const texto = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

/**
 * Data do PNCP, que já vem no horário de Brasília e sem fuso: mostrada como veio ("07/12/2026, 14h16"), sem conversão. Fora do
 * formato: null.
 */
export function dataDoPncp(v: unknown, { hora = true }: { hora?: boolean } = {}): string | null {
  const m = typeof v === 'string' ? DATA_PNCP.exec(v) : null;
  if (!m) return null;
  const [, ano, mes, dia, h, min] = m;
  const dataCurta = `${dia}/${mes}/${ano}`;
  return hora ? `${dataCurta}, ${h}h${min === '00' ? '' : min}` : dataCurta;
}

/**
 * Uma compra pela API de consulta do PNCP (o endereço antigo responde 301). Rede fora, timeout, HTTP de erro ou resposta fora do
 * formato lançam exceção.
 */
export async function compraDoPncp(compra: ChaveCompra, buscar: typeof fetch = fetch, base: string = BASE_CONSULTA, timeoutMs: number = TIMEOUT_MS): Promise<DetalhesCompra> {
  const prazo = comPrazo(timeoutMs);
  let corpo: string;
  try {
    const resp = await buscar(`${base}/v1/orgaos/${compra.cnpj}/compras/${compra.ano}/${compra.sequencial}`, {
      headers: { Accept: 'application/json' },
      signal: prazo.signal,
    });
    if (!resp.ok) throw new Error(`compra do PNCP: HTTP ${resp.status}`);
    corpo = await resp.text();
  } catch (erro) {
    if (prazo.signal.aborted) throw new Error('compra do PNCP: sem resposta no prazo');
    throw erro;
  } finally {
    prazo.encerrar();
  }
  const c: unknown = corpo ? JSON.parse(corpo) : null;
  if (!objeto(c)) throw new Error('compra do PNCP: resposta fora do formato');
  const amparo = objeto(c.amparoLegal) ? c.amparoLegal : null;
  const nomeAmparo = amparo ? texto(amparo.nome) : null;
  const link = texto(c.linkProcessoEletronico);
  const fontes = Array.isArray(c.fontesOrcamentarias)
    ? c.fontesOrcamentarias.flatMap((f) => (objeto(f) ? [texto(f.nome) ?? texto(f.descricao)].filter((x): x is string => x !== null) : []))
    : [];
  const unidade = objeto(c.unidadeOrgao) ? c.unidadeOrgao : {};
  const orgao = objeto(c.orgaoEntidade) ? c.orgaoEntidade : {};
  return {
    numeroCompra: texto(c.numeroCompra),
    processo: texto(c.processo),
    amparoLegal: nomeAmparo ? { nome: nomeAmparo, descricao: texto(amparo?.descricao) } : null,
    modoDisputa: texto(c.modoDisputaNome),
    instrumento: texto(c.tipoInstrumentoConvocatorioNome),
    orcamento: texto(c.orcamentoSigilosoDescricao),
    linkProcesso: link && /^https?:\/\//i.test(link) ? link : null,
    sistemaPublicador: texto(c.usuarioNome),
    fontes,
    unidadeCodigo: texto(unidade.codigoUnidade),
    poder: PODERES[String(orgao.poderId)] ?? null,
    incluidaEm: dataDoPncp(c.dataInclusao),
    alteradaEm: dataDoPncp(c.dataAtualizacao),
  };
}
