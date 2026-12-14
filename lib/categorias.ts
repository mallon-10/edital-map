import { chave } from './relevancia/termos';
import { ASSUNTOS, type Assunto } from './seo/assuntos';

/**
 * Filtro "Categoria" da busca: cada categoria é um assunto do site (lib/seo/assuntos.ts) e escolher uma busca o termo dele, com
 * os termos relacionados. Não existe categoria no PNCP; o nome mostrado é o do assunto.
 */
export type Categoria = Pick<Assunto, 'slug' | 'termo'> & { nome: string };

const comMaiuscula = (t: string) => t.charAt(0).toLocaleUpperCase('pt-BR') + t.slice(1);

/** Em ordem alfabética, com a inicial maiúscula. */
export const CATEGORIAS: readonly Categoria[] = ASSUNTOS.map((a) => ({ slug: a.slug, termo: a.termo, nome: comMaiuscula(a.nome) })).sort((a, b) =>
  a.nome.localeCompare(b.nome, 'pt-BR'),
);

/** Categoria que é a busca atual (o termo ou o nome, sem acento, caixa nem plural), ou null. */
export function categoriaDaBusca(q: string): Categoria | null {
  const k = chave(q);
  return k ? (CATEGORIAS.find((c) => chave(c.termo) === k || chave(c.nome) === k) ?? null) : null;
}

/** Buscas de exemplo da página inicial: todas trazem editais abertos (conferido em 14/12/2026). */
export const EXEMPLOS_DE_BUSCA: readonly string[] = ['Móveis escolares', 'Serviços de limpeza', 'Equipamentos industriais', 'Materiais de construção', 'Uniformes'];
