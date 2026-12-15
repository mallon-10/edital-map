import { describe, expect, it } from 'vitest';
// Sem o mock de server-only: o módulo roda no navegador.
import { compraDoPncp, dataDoPncp } from './compra';

const compra = { id: 'C1', cnpj: '46482865000132', ano: 2026, sequencial: 415 };
const ok = (corpo: unknown) => new Response(JSON.stringify(corpo), { status: 200 });
function fetchFalso(resposta: Response | Error) {
  const urls: string[] = [];
  const f = (async (url: string | URL | Request) => {
    urls.push(String(url));
    if (resposta instanceof Error) throw resposta;
    return resposta;
  }) as typeof fetch;
  return { f, urls };
}

/** Resposta real do PNCP (14/12/2026), resumida. */
const RESPOSTA = {
  amparoLegal: { codigo: 1, descricao: 'pregão: modalidade de licitação obrigatória para aquisição de bens e serviços comuns', nome: 'Lei 14.133/2021, Art. 28, I' },
  dataInclusao: '2026-12-07T14:16:57',
  dataAtualizacao: '2026-12-08T09:05:00',
  informacaoComplementar: '',
  linkProcessoEletronico: null,
  linkSistemaOrigem: 'http://www.licitailhabela.com.br',
  modoDisputaNome: 'Aberto-Fechado',
  numeroCompra: 'PE107',
  numeroControlePNCP: '46482865000132-1-000415/2026',
  orcamentoSigilosoDescricao: 'Compra sem sigilo',
  processo: '3520400.427.00005020/2026-74',
  tipoInstrumentoConvocatorioNome: 'Edital',
  usuarioNome: 'BR Conectado',
  fontesOrcamentarias: [{ nome: 'Tesouro' }, { descricao: 'Convênio federal' }, 'lixo'],
  unidadeOrgao: { codigoUnidade: '1', nomeUnidade: 'Unidade Compradora Prefeitura de Ilhabela' },
  orgaoEntidade: { poderId: 'E', esferaId: 'M' },
};

describe('compraDoPncp (identificadores e dados administrativos, lidos no navegador)', () => {
  it('lê do endereço de consulta e traz só o que existe, com nomes nossos', async () => {
    const { f, urls } = fetchFalso(ok(RESPOSTA));
    const d = await compraDoPncp(compra, f, 'https://pncp.gov.br/api/consulta');
    expect(urls).toEqual(['https://pncp.gov.br/api/consulta/v1/orgaos/46482865000132/compras/2026/415']);
    expect(d).toEqual({
      numeroCompra: 'PE107',
      processo: '3520400.427.00005020/2026-74',
      amparoLegal: { nome: 'Lei 14.133/2021, Art. 28, I', descricao: 'pregão: modalidade de licitação obrigatória para aquisição de bens e serviços comuns' },
      modoDisputa: 'Aberto-Fechado',
      instrumento: 'Edital',
      orcamento: 'Compra sem sigilo',
      linkProcesso: null,
      sistemaPublicador: 'BR Conectado',
      fontes: ['Tesouro', 'Convênio federal'],
      unidadeCodigo: '1',
      poder: 'Executivo',
      incluidaEm: '07/12/2026, 14h16',
      alteradaEm: '08/12/2026, 09h05',
    });
  });
  it('campos vazios ou de outro tipo viram null (nada inventado); link só com http(s)', async () => {
    const d = await compraDoPncp(
      compra,
      fetchFalso(ok({ numeroCompra: '  ', processo: 42, amparoLegal: 'x', linkProcessoEletronico: 'javascript:alert(1)', fontesOrcamentarias: null, orgaoEntidade: { poderId: 'Z' } })).f,
      'https://x',
    );
    expect(d).toEqual({
      numeroCompra: null, processo: null, amparoLegal: null, modoDisputa: null, instrumento: null, orcamento: null, linkProcesso: null,
      sistemaPublicador: null, fontes: [], unidadeCodigo: null, poder: null, incluidaEm: null, alteradaEm: null,
    });
    expect((await compraDoPncp(compra, fetchFalso(ok({ linkProcessoEletronico: 'https://sei.gov.br/p/1' })).f, 'https://x')).linkProcesso).toBe('https://sei.gov.br/p/1');
  });
  it('erro HTTP, rede fora ou resposta fora do formato lançam exceção (a aba mostra "indisponível agora")', async () => {
    await expect(compraDoPncp(compra, fetchFalso(new Response('x', { status: 500 })).f, 'https://x')).rejects.toThrow('HTTP 500');
    await expect(compraDoPncp(compra, fetchFalso(new Error('rede')).f, 'https://x')).rejects.toThrow('rede');
    await expect(compraDoPncp(compra, fetchFalso(ok([1])).f, 'https://x')).rejects.toThrow('fora do formato');
  });
});

describe('dataDoPncp (o PNCP manda o horário de Brasília sem fuso: mostrado como veio)', () => {
  it('data e hora, só a data, e o que não é data', () => {
    expect(dataDoPncp('2026-12-07T14:16:57')).toBe('07/12/2026, 14h16');
    expect(dataDoPncp('2026-12-07T09:00:00', { hora: false })).toBe('07/12/2026');
    expect(dataDoPncp('2026-12-07T09:00:00')).toBe('07/12/2026, 09h');
    expect(dataDoPncp('ontem')).toBeNull();
    expect(dataDoPncp(null)).toBeNull();
  });
});
