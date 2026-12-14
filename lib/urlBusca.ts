import { lerFiltros, normalizarTela } from './filtros';
import type { Cidade, FiltrosBusca, FiltrosTela, Ordem, Orgao } from './tipos';

/**
 * Como o resultado aparece: lista e mapa lado a lado (padrão; no celular, a lista), só a lista ou só o mapa. Trocar não conta
 * como busca.
 */
export type Vista = 'combinada' | 'lista' | 'mapa';
/** O que, além dos filtros, a página inicial guarda no endereço. Nada disso entra na busca contada do dia. */
export type EstadoTela = { vista: Vista; pagina: number; ordem: Ordem | null };
export const ESTADO_PADRAO: EstadoTela = { vista: 'combinada', pagina: 1, ordem: null };

/**
 * Endereço da página inicial com a busca, para voltar do edital e compartilhar:
 * /?q=luva&uf=SC&municipio=4209102&valor=50000&modalidades=6,8&valor_max=…&meepp=1&orgao=…&raio=100&dias=7&publicada=7[&ordem=…][&pagina=N][&vista=lista|mapa].
 * `municipio` é o código IBGE (na API o mesmo valor se chama `ibge`). Os padrões ficam fora: lista e mapa juntos, página 1, ordem padrão.
 * Links antigos com `tela=lista` continuam abrindo (o parâmetro é ignorado: no celular a lista já vem primeiro).
 */
export function urlDaBusca(f: FiltrosTela, estado: Partial<EstadoTela> = {}): string {
  const e = { ...ESTADO_PADRAO, ...estado };
  const p = new URLSearchParams();
  const q = f.q.trim();
  if (q) p.set('q', q);
  if (f.uf) p.set('uf', f.uf);
  if (f.cidade) p.set('municipio', f.cidade.ibge);
  if (f.valorMin) p.set('valor', String(f.valorMin));
  if (f.valorMax) p.set('valor_max', String(f.valorMax));
  if (f.soMeEpp) p.set('meepp', '1');
  if (f.modalidades.length) p.set('modalidades', [...f.modalidades].sort((a, b) => a - b).join(','));
  if (f.orgao) p.set('orgao', f.orgao.cnpj);
  if (f.cidade && f.raio) p.set('raio', String(f.raio));
  if (f.dias) p.set('dias', String(f.dias));
  if (f.publicadaHa) p.set('publicada', String(f.publicadaHa));
  if (e.ordem) p.set('ordem', e.ordem);
  if (e.pagina > 1) p.set('pagina', String(e.pagina));
  if (e.vista !== 'combinada') p.set('vista', e.vista);
  const texto = p.toString();
  return texto ? `/?${texto}` : '/';
}

/** Lê a busca do endereço com as mesmas validações da API (`lerFiltros`), com a página e a ordem; e a vista. */
export function lerBuscaDaUrl(p: URLSearchParams): { busca: FiltrosBusca; estado: EstadoTela } {
  const api = new URLSearchParams(p);
  api.delete('ibge');
  api.delete('municipio');
  const municipio = p.get('municipio');
  if (municipio) api.set('ibge', municipio);
  const busca = lerFiltros(api);
  const pedida = p.get('vista');
  const vista: Vista = pedida === 'lista' || pedida === 'mapa' ? pedida : 'combinada';
  return { busca, estado: { vista, pagina: busca.pagina, ordem: busca.ordem } };
}

/**
 * Busca do endereço + nomes lidos do banco (município e órgão) → filtros da tela.
 * Município ou órgão que o banco não conhece saem (e o raio sai com o município); município de outra UF leva a UF dele.
 */
export function montarTela(busca: FiltrosBusca, cidade: Cidade | null, orgao: Orgao | null): FiltrosTela {
  return normalizarTela({
    q: busca.q ?? '',
    uf: busca.uf ?? '',
    cidade: busca.ibge && cidade?.ibge === busca.ibge ? cidade : null,
    valorMin: busca.valorMin,
    valorMax: busca.valorMax,
    soMeEpp: busca.soMeEpp,
    publicadaHa: busca.publicadaHa,
    modalidades: busca.modalidades ?? [],
    dias: busca.dias,
    orgao: busca.orgao && orgao?.cnpj === busca.orgao ? orgao : null,
    raio: busca.raio,
  });
}

/** `searchParams` de uma página do Next → URLSearchParams (nome repetido: vale o primeiro). */
export function paraUrlSearchParams(sp: Record<string, string | string[] | undefined>): URLSearchParams {
  const p = new URLSearchParams();
  for (const [nome, valor] of Object.entries(sp)) {
    const v = Array.isArray(valor) ? valor[0] : valor;
    if (v !== undefined) p.set(nome, v);
  }
  return p;
}

/** Mesma combinação de filtros (o que a página escreveria no endereço): aplicar a folha sem mudança não refaz a busca. */
export function mesmaBusca(a: FiltrosTela, b: FiltrosTela): boolean {
  return urlDaBusca(normalizarTela(a)) === urlDaBusca(normalizarTela(b));
}
