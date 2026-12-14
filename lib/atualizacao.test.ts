import { describe, expect, it } from 'vitest';
import { dadosCompletosAte } from './atualizacao';

const ok = (ultima_execucao: string) => ({ ultima_data: '2026-12-14', ultima_execucao, status: 'ok' });

describe('dadosCompletosAte', () => {
  it('todas em dia: a rodada boa mais antiga', () => {
    expect(dadosCompletosAte([ok('2026-12-14T15:10:00Z'), ok('2026-12-14T15:02:00+00:00')])).toBe('2026-12-14T15:02:00.000Z');
  });
  it('uma parada: vale o dia até onde ela leu, mesmo com as outras em dia e uma tentativa recente', () => {
    const parada = { ultima_data: '2026-11-30', ultima_execucao: '2026-12-13T22:00:00Z', status: 'erro' };
    expect(dadosCompletosAte([ok('2026-12-14T15:10:00Z'), parada])).toBe('2026-11-30T03:00:00.000Z');
  });
  it('sem nenhum registro, não inventa data', () => {
    expect(dadosCompletosAte([])).toBeNull();
  });
});
