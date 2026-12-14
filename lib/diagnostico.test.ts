import { describe, expect, it } from 'vitest';
import { montarDiagnostico } from './diagnostico';

const AGORA = new Date('2026-12-14T15:00:00Z');
const E = (p: object) => ({ orgao_nome: 'Município de Joinville', municipio_nome: 'Joinville', uf: 'SC', valor_estimado: 1000, publicada_em: '2026-12-12T12:00:00Z', encerramento_em: '2026-12-18T12:00:00Z', ...p });

describe('montarDiagnostico', () => {
  it('conta, soma só o valor informado e separa novas e as que encerram logo', () => {
    const d = montarDiagnostico(
      [E({}), E({ valor_estimado: 0 }), E({ valor_estimado: null, publicada_em: '2026-11-01T12:00:00Z', encerramento_em: '2027-02-01T12:00:00Z', orgao_nome: 'Estado do Paraná', municipio_nome: 'Curitiba', uf: 'PR' })],
      40,
      AGORA,
    );
    expect(d).toMatchObject({ total: 40, lidos: 3, valor: 1000, novasEmSete: 2, encerramEmSete: 2 });
    expect(d.orgaos).toEqual([{ nome: 'Município de Joinville', qtd: 2 }, { nome: 'Estado do Paraná', qtd: 1 }]);
    expect(d.municipios[0]).toEqual({ nome: 'Joinville/SC', qtd: 2 });
  });
  it('sem valor informado, não inventa zero', () => {
    expect(montarDiagnostico([E({ valor_estimado: null })], 1, AGORA).valor).toBeNull();
  });
});
