import type { ItemEdital } from './tipos';

const normal = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');

/** Pesquisa na tabela de itens: todas as palavras, sem acento nem caixa, na descrição ou no número do item. */
export function filtrarItens(itens: ItemEdital[], termo: string): ItemEdital[] {
  const palavras = normal(termo).split(/\s+/).filter(Boolean);
  if (palavras.length === 0) return itens;
  return itens.filter((i) => {
    const alvo = `${i.numero} ${normal(i.descricao)}`;
    return palavras.every((p) => (/^\d+$/.test(p) ? String(i.numero) === p || alvo.includes(p) : alvo.includes(p)));
  });
}
