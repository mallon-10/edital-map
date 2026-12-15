import { describe, expect, it } from 'vitest';
import { filtrarItens } from './itensBusca';
import type { ItemEdital } from './tipos';

const item = (numero: number, descricao: string): ItemEdital => ({
  numero, descricao, quantidade: 1, unidade: 'UN', valor_unitario_estimado: 10, valor_total_estimado: 10, sigiloso: false,
  material_ou_servico: 'M', beneficio_id: null, beneficio_nome: null, criterio_julgamento: null,
});
const ITENS = [item(1, 'Luva de procedimento nitrílica'), item(2, 'Bota de segurança PVC'), item(12, 'Óculos de proteção incolor')];

describe('filtrarItens (pesquisa na tabela de itens)', () => {
  it('sem acento nem caixa, todas as palavras', () => {
    expect(filtrarItens(ITENS, 'LUVA nitrilica').map((i) => i.numero)).toEqual([1]);
    expect(filtrarItens(ITENS, 'oculos').map((i) => i.numero)).toEqual([12]);
    expect(filtrarItens(ITENS, 'luva bota')).toEqual([]);
  });
  it('número do item também acha', () => {
    expect(filtrarItens(ITENS, '12').map((i) => i.numero)).toEqual([12]);
  });
  it('vazio devolve todos', () => {
    expect(filtrarItens(ITENS, '   ')).toBe(ITENS);
  });
});
