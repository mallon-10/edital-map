import { describe, expect, it } from 'vitest';
import { etapasDoEdital } from './linhaTempo';

const AGORA = new Date('2026-12-14T15:00:00Z');
const BASE = { publicada_em: '2026-12-07T17:16:57Z', abertura_em: '2026-12-08T12:00:00Z', encerramento_em: '2026-12-21T12:00:00Z' };

describe('etapasDoEdital (linha do tempo só com as datas que existem)', () => {
  it('publicação, abertura e encerramento; a atual é a de agora', () => {
    const e = etapasDoEdital(BASE, AGORA);
    expect(e.map((x) => [x.nome, x.estado])).toEqual([
      ['Publicação', 'feita'],
      ['Abertura das propostas', 'feita'],
      ['Encerramento das propostas', 'atual'],
    ]);
    expect(e[2].quando).toBe('21/12/2026, 09h');
    expect(e[2].detalhe).toBe('Restam 7 dias');
  });
  it('antes da abertura: a abertura é a próxima', () => {
    const e = etapasDoEdital({ ...BASE, abertura_em: '2026-12-15T12:00:00Z' }, AGORA);
    expect(e.map((x) => x.estado)).toEqual(['feita', 'atual', 'futura']);
  });
  it('depois do encerramento: tudo feito, sem etapa atual', () => {
    const e = etapasDoEdital({ ...BASE, encerramento_em: '2026-12-13T12:00:00Z' }, AGORA);
    expect(e.map((x) => x.estado)).toEqual(['feita', 'feita', 'feita']);
  });
  it('data que não existe não vira etapa; abertura igual à publicação também não', () => {
    expect(etapasDoEdital({ ...BASE, abertura_em: null }, AGORA).map((x) => x.nome)).toEqual(['Publicação', 'Encerramento das propostas']);
    expect(etapasDoEdital({ ...BASE, abertura_em: BASE.publicada_em }, AGORA).map((x) => x.nome)).toEqual(['Publicação', 'Encerramento das propostas']);
    expect(etapasDoEdital({ publicada_em: null, abertura_em: null, encerramento_em: null }, AGORA)).toEqual([]);
  });
  it('prazo de enchimento do PNCP (9999) não vira data', () => {
    const e = etapasDoEdital({ ...BASE, encerramento_em: '9999-12-31T23:59:59Z' }, AGORA);
    expect(e[2]).toMatchObject({ nome: 'Encerramento das propostas', quando: 'Sem data final', estado: 'atual' });
  });
});
