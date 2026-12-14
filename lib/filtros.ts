import { UFS_BRASIL, type RecursoUsado } from './eventos';
import type { FiltrosBusca, FiltrosTela, Ordem } from './tipos';

/** As 27 UFs em ordem alfabética, para os seletores de UF. */
export const UFS_ORDENADAS: readonly string[] = [...UFS_BRASIL].sort();
/** Faixas do filtro de valor (mínimo e máximo). */
export const VALORES = [10_000, 50_000, 100_000, 500_000, 1_000_000, 5_000_000, 10_000_000] as const;
/** Prazo: encerram nos próximos N dias. */
export const PRAZOS_DIAS = [7, 15, 30] as const;
/** Publicação: publicados nos últimos N dias. */
export const PUBLICADOS_DIAS = [3, 7, 30] as const;
/** Filtros vazios da tela: ponto de partida e "Limpar filtros". */
export const FILTROS_VAZIOS: FiltrosTela = {
  q: '', uf: '', cidade: null, valorMin: null, valorMax: null, modalidades: [], dias: null, publicadaHa: null, soMeEpp: false, orgao: null, raio: null,
};
export const MODALIDADES: ReadonlyArray<{ id: number; nome: string }> = [
  { id: 6, nome: 'Pregão eletrônico' },
  { id: 7, nome: 'Pregão presencial' },
  { id: 4, nome: 'Concorrência eletrônica' },
  { id: 8, nome: 'Dispensa' },
  { id: 12, nome: 'Credenciamento' },
];
const IDS_MODALIDADE = MODALIDADES.map((m) => m.id);
/** Raios do filtro Pro, em km a partir da sede do município escolhido. */
export const RAIOS_KM = [50, 100, 200] as const;
/** Ordens da lista, na ordem do seletor. Os ids são os aceitos por buscar_editais (guarda em scripts/migracoes.test.ts). */
export const ORDENS: ReadonlyArray<{ id: Ordem; rotulo: string }> = [
  { id: 'relevancia', rotulo: 'Maior relevância' },
  { id: 'recentes', rotulo: 'Mais recentes' },
  { id: 'prazo', rotulo: 'Menor prazo' },
  { id: 'maior_valor', rotulo: 'Maior valor' },
  { id: 'menor_valor', rotulo: 'Menor valor' },
];
/** Editais por página da lista (as duas vistas). */
export const POR_PAGINA = 20;
/** Última página aceita (20.000 editais). */
export const MAX_PAGINA = 1000;

/**
 * Valor (R$) que vai ao banco como filtro: só positivo. 0 (ou vazio) é "sem limite" e vira null: no banco,
 * p_valor_max = 0 não casaria nada e p_valor_min = 0 tiraria os editais sem valor informado.
 */
export function limiteDeValor(v: number | null | undefined): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : null;
}

export function lerOrdem(v: string | null): Ordem | null {
  return ORDENS.find((o) => o.id === v)?.id ?? null;
}

/** Ordem que vale: a pedida; sem pedido, relevância com termo e menor prazo sem termo (relevância sem termo vira prazo). */
export function ordemEfetiva(ordem: Ordem | null, temTermo: boolean): Ordem {
  if (!temTermo) return ordem === null || ordem === 'relevancia' ? 'prazo' : ordem;
  return ordem ?? 'relevancia';
}

/** CNPJ do órgão comprador: 14 caracteres, os 12 primeiros podem ser letras (CNPJ alfanumérico), como em SLUG_EDITAL. */
const CNPJ = /^[0-9A-Z]{12}\d{2}$/;

export function lerFiltros(p: URLSearchParams): FiltrosBusca {
  const q = (p.get('q') ?? '').trim().slice(0, 100) || null;
  const ufBruta = (p.get('uf') ?? '').toUpperCase();
  const uf = UFS_BRASIL.includes(ufBruta) ? ufBruta : null;
  const ibgeBruto = p.get('ibge') ?? '';
  const ibge = /^\d{7}$/.test(ibgeBruto) ? ibgeBruto : null;
  const daLista = (nome: string, aceitos: readonly number[]) => {
    const v = Number(p.get(nome));
    return aceitos.includes(v) ? v : null;
  };
  const dias = daLista('dias', PRAZOS_DIAS);
  const publicadaHa = daLista('publicada', PUBLICADOS_DIAS);
  const soMeEpp = p.get('meepp') === '1';
  const pg = Number(p.get('pagina') ?? 1);
  const pagina = Number.isInteger(pg) && pg >= 1 && pg <= MAX_PAGINA ? pg : 1;
  const ordem = lerOrdem(p.get('ordem'));
  const valorMin = daLista('valor', VALORES);
  const maximo = daLista('valor_max', VALORES);
  // Faixa invertida não traria nada: vale só o mínimo.
  const valorMax = maximo !== null && (valorMin === null || maximo > valorMin) ? maximo : null;
  const ids = [...new Set((p.get('modalidades') ?? '').split(',').map((s) => Number(s.trim())))]
    .filter((id) => IDS_MODALIDADE.includes(id))
    .sort((a, b) => a - b);
  const orgaoBruto = (p.get('orgao') ?? '').trim().toUpperCase();
  const orgao = CNPJ.test(orgaoBruto) ? orgaoBruto : null;
  // O raio só vale com município: é contado a partir da sede dele.
  const r = Number(p.get('raio'));
  const raio = ibge && (RAIOS_KM as readonly number[]).includes(r) ? r : null;
  return { q, uf, ibge, dias, pagina, ordem, valorMin, valorMax, soMeEpp, publicadaHa, modalidades: ids.length ? ids : null, orgao, raio };
}

export function chaveFiltros(f: FiltrosBusca): string {
  return JSON.stringify([f.q?.toLowerCase() ?? null, f.uf, f.ibge, f.dias, f.pagina, f.ordem, f.valorMin, f.modalidades, f.orgao, f.raio, f.valorMax, f.soMeEpp, f.publicadaHa]);
}

/**
 * Filtros da tela (e a página e a ordem da lista) → parâmetros de `/api/busca`, `/api/mapa`, `/api/exportar` e `/api/contagem`.
 * O mapa (`comCidade: false`) não leva a cidade sozinha (mostra todas, para o usuário escolher outra);
 * com raio, leva a cidade e o raio.
 */
export function paraParametros(
  f: FiltrosTela,
  opcoes: { comCidade?: boolean; pagina?: number; ordem?: Ordem | null } = {},
): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q.trim()) p.set('q', f.q.trim());
  // Com raio a UF não vai: o raio atravessa a divisa de estado.
  if (f.uf && !ufIgnoradaPeloRaio(f)) p.set('uf', f.uf);
  if (f.dias) p.set('dias', String(f.dias));
  if (f.publicadaHa) p.set('publicada', String(f.publicadaHa));
  if (f.valorMin) p.set('valor', String(f.valorMin));
  if (f.valorMax) p.set('valor_max', String(f.valorMax));
  if (f.soMeEpp) p.set('meepp', '1');
  if (f.modalidades.length) p.set('modalidades', [...f.modalidades].sort((a, b) => a - b).join(','));
  if (f.orgao) p.set('orgao', f.orgao.cnpj);
  const raio = f.cidade && f.raio ? f.raio : null;
  if (f.cidade && (opcoes.comCidade !== false || raio)) p.set('ibge', f.cidade.ibge);
  if (raio) p.set('raio', String(raio));
  if (opcoes.ordem) p.set('ordem', opcoes.ordem);
  if (opcoes.pagina && opcoes.pagina > 1) p.set('pagina', String(opcoes.pagina));
  return p;
}

/** UF escolhida que não vale agora porque há raio (o raio atravessa a divisa); o chip de UF avisa. */
export function ufIgnoradaPeloRaio(f: FiltrosTela): boolean {
  return Boolean(f.uf && f.cidade && f.raio);
}

/**
 * Sem município não há raio: tirar a cidade (ou trocar a UF, que tira a cidade) tira o raio.
 * Município de outra UF (com raio o mapa cruza a divisa e deixa escolher um vizinho de outro estado): a UF passa a ser a dele,
 * para a tela não ficar com "UF: SC" e "Rio Negro/PR" (lista vazia quando o raio sai).
 */
export function normalizarTela(f: FiltrosTela): FiltrosTela {
  if (!f.cidade) return f.raio === null ? f : { ...f, raio: null };
  return f.uf && f.uf !== f.cidade.uf ? { ...f, uf: f.cidade.uf } : f;
}

/** "Limpar filtros": tira todos os filtros; o termo fica. */
export function limparFiltros(f: FiltrosTela): FiltrosTela {
  return { ...FILTROS_VAZIOS, q: f.q };
}

/** Recursos Pro de filtro que o evento usou_recurso registra. */
export type RecursoFiltro = Extract<RecursoUsado, 'filtro_orgao' | 'filtro_raio'>;

/** Filtros Pro que passaram a valer nesta mudança (evento usou_recurso); manter ou tirar um filtro não conta. */
export function recursosUsados(antes: FiltrosTela, depois: FiltrosTela): RecursoFiltro[] {
  const usados: RecursoFiltro[] = [];
  if (depois.orgao && depois.orgao.cnpj !== antes.orgao?.cnpj) usados.push('filtro_orgao');
  if (depois.cidade && depois.raio && (depois.raio !== antes.raio || depois.cidade.ibge !== antes.cidade?.ibge)) usados.push('filtro_raio');
  return usados;
}

/** Termo da busca de órgão: sem os curingas do ilike (% _ \), espaços colapsados, até 60 caracteres; null com menos de 3 letras. */
export function lerTermoOrgao(q: string | null): string | null {
  const t = (q ?? '').replace(/[%_\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60).trim();
  return (t.match(/\p{L}/gu) ?? []).length >= 3 ? t : null;
}

/** Quantos filtros estão valendo (botão "Filtros (n)" do celular). A faixa de valor conta como um; o termo não conta. */
export function filtrosAtivos(f: FiltrosTela): number {
  return [f.uf, f.cidade, f.cidade && f.raio, f.valorMin || f.valorMax, f.modalidades.length > 0, f.orgao, f.dias, f.publicadaHa, f.soMeEpp].filter(Boolean).length;
}
