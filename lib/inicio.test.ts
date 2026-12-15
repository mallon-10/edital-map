import { describe, expect, it } from 'vitest';
import { filtrosDoRecorte, RECORTES, indicadoresDaAbertura, posicaoNoMeio, juntarEditais, OFERTA_FECHADA_DIAS, ofertaFechada, proximaPagina, temMais, tituloDaBusca } from './inicio';
import type { FiltrosTela } from './tipos';

const VAZIO: FiltrosTela = { q: '', uf: '', cidade: null, valorMin: null, modalidades: [], dias: null, valorMax: null, soMeEpp: false, publicadaHa: null, orgao: null, raio: null };

describe('indicadoresDaAbertura (só números do banco)', () => {
  it('abertas, novas em 7 dias e o valor mediano, com rótulo', () => {
    expect(indicadoresDaAbertura(18_125, { novasEmSete: 2_310, mediana: 397_663 })).toEqual([
      { valor: '18.125', rotulo: 'licitações abertas agora' },
      { valor: '2.310', rotulo: 'publicadas nos últimos 7 dias' },
      { valor: 'R$\u00a0397\u00a0mil', rotulo: 'é o valor estimado típico (mediana)' },
    ]);
  });
  it('o que falhou ou deu zero não aparece (nada de "0 novas" nem "R$ 0")', () => {
    expect(indicadoresDaAbertura(18_125, null).map((i) => i.rotulo)).toEqual(['licitações abertas agora']);
    expect(indicadoresDaAbertura(0, { novasEmSete: 0, mediana: 0 })).toEqual([]);
  });
});

describe('posicaoNoMeio', () => {
  it('depois do 5º edital; lista curta, depois do último', () => {
    expect(posicaoNoMeio(20)).toBe(4);
    expect(posicaoNoMeio(5)).toBe(4);
    expect(posicaoNoMeio(3)).toBe(2);
    expect(posicaoNoMeio(1)).toBe(0);
  });
});

describe('tituloDaBusca', () => {
  it('sem termo e sem lugar: licitações abertas no Brasil', () => {
    expect(tituloDaBusca(VAZIO)).toBe('Licitações abertas no Brasil');
  });
  it('termo com a primeira letra maiúscula e o lugar', () => {
    expect(tituloDaBusca({ ...VAZIO, q: 'uniforme', uf: 'SC' })).toBe('Uniforme em Santa Catarina');
    expect(tituloDaBusca({ ...VAZIO, q: '  luva nitrílica ', uf: 'BA' })).toBe('Luva nitrílica na Bahia');
    expect(tituloDaBusca({ ...VAZIO, q: 'EPI' })).toBe('EPI no Brasil');
  });
  it('cidade vale mais que a UF; raio aparece junto', () => {
    const cidade = { ibge: '4208203', nome: 'Itajaí', uf: 'SC' };
    expect(tituloDaBusca({ ...VAZIO, q: 'epi', uf: 'SC', cidade })).toBe('Epi em Itajaí/SC');
    expect(tituloDaBusca({ ...VAZIO, cidade, raio: 50 })).toBe('Licitações abertas a 50 km de Itajaí/SC');
  });
  it('termos excluídos ficam fora do título', () => {
    expect(tituloDaBusca({ ...VAZIO, q: 'material de limpeza -escolar' })).toBe('Material de limpeza no Brasil');
  });
});

describe('oferta fechada', () => {
  const agora = new Date('2026-10-21T12:00:00Z');
  it(`some por ${OFERTA_FECHADA_DIAS} dias depois de fechar`, () => {
    expect(ofertaFechada(String(agora.getTime() - 6 * 86_400_000), agora)).toBe(true);
    expect(ofertaFechada(String(agora.getTime() - 8 * 86_400_000), agora)).toBe(false);
  });
  it('sem registro, ou registro estranho, a oferta aparece', () => {
    expect(ofertaFechada(null, agora)).toBe(false);
    expect(ofertaFechada('abc', agora)).toBe(false);
    expect(ofertaFechada(String(agora.getTime() + 86_400_000 * 30), agora)).toBe(false);
  });
});

describe('lista que carrega ao rolar', () => {
  const ed = (id: string) => ({ id }) as unknown as import('./tipos').EditalResumo;
  it('a próxima página segue as que já estão na tela (20 por página), a partir da primeira do endereço', () => {
    expect(proximaPagina(1, 20)).toBe(2);
    expect(proximaPagina(1, 40)).toBe(3);
    expect(proximaPagina(3, 20)).toBe(4);
    expect(proximaPagina(1, 0)).toBe(1);
  });
  it('junta sem repetir (um edital novo pode empurrar outro para a página seguinte)', () => {
    expect(juntarEditais([ed('a'), ed('b')], [ed('b'), ed('c')]).map((e) => e.id)).toEqual(['a', 'b', 'c']);
  });
  it('tem mais enquanto a tela mostra menos que o total', () => {
    expect(temMais({ total: 41, editais: Array.from({ length: 40 }, (_, i) => ed(String(i))) })).toBe(true);
    expect(temMais({ total: 40, editais: Array.from({ length: 40 }, (_, i) => ed(String(i))) })).toBe(false);
  });
});

describe('recortes do topo (filtros reais, sem número)', () => {
  it('todos, publicados nos últimos 7 dias ou que encerram em 7 dias', () => {
    expect(RECORTES.map((r) => r.id)).toEqual(['todos', 'novos', 'encerram']);
    expect(filtrosDoRecorte('todos')).toEqual({ publicadaHa: null, dias: null });
    expect(filtrosDoRecorte('novos')).toEqual({ publicadaHa: 7, dias: null });
    expect(filtrosDoRecorte('encerram')).toEqual({ publicadaHa: null, dias: 7 });
  });
});
