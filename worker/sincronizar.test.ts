import { describe, expect, it } from 'vitest';
import { contratacaoParaLinha } from './mapear';
import { validarContratacao } from './pncp/esquemas';
import { Resumo } from './resumo';
import {
  dataHerdada,
  executarSync,
  gravarPagina,
  inicioDaJanela,
  mudou,
  processarRegistros,
  sincronizarChave,
  sincronizarItens,
} from './sincronizar';
import { AGORA, BancoFalso, clienteFalso, contratacaoBruta, idDe, itemBruto, montarDeps } from './testes/fakes';

function linha(opcoes: Parameters<typeof contratacaoBruta>[0] = {}) {
  const r = validarContratacao(contratacaoBruta(opcoes));
  if (!r.ok) throw new Error(r.motivo);
  return contratacaoParaLinha(r.valor);
}

describe('processarRegistros', () => {
  it('separa válidos de inválidos e conta', () => {
    const resumo = new Resumo('t');
    const linhas = processarRegistros([contratacaoBruta({ sequencial: 1 }), { lixo: true }], resumo);
    expect(linhas.map((l) => l.id)).toEqual([idDe(1)]);
    expect(resumo.validos).toBe(1);
    expect(resumo.invalidos).toHaveLength(1);
  });
  it('remove repetidos da mesma página, ficando com o último', () => {
    const resumo = new Resumo('t');
    const linhas = processarRegistros(
      [
        contratacaoBruta({ sequencial: 1, atualizacao: '2026-10-13T07:00:00' }),
        contratacaoBruta({ sequencial: 1, atualizacao: '2026-10-13T09:00:00' }),
      ],
      resumo,
    );
    expect(linhas).toHaveLength(1);
    expect(linhas[0].atualizada_pncp_em).toBe('2026-10-13T12:00:00.000Z');
  });
});

describe('mudou', () => {
  const l = linha({ atualizacao: '2026-10-13T07:22:24' });
  it('compra desconhecida conta como mudança', () => {
    expect(mudou(l, new Map())).toBe(true);
  });
  it('mesma data em formatos diferentes não é mudança', () => {
    expect(mudou(l, new Map([[l.id, '2026-10-13T10:22:24+00:00']]))).toBe(false);
  });
  it('data mais nova é mudança', () => {
    expect(mudou(l, new Map([[l.id, '2026-10-13T09:00:00+00:00']]))).toBe(true);
  });
});

describe('gravarPagina', () => {
  it('busca itens só das abertas novas ou alteradas', async () => {
    const banco = new BancoFalso();
    const cliente = clienteFalso();
    const deps = montarDeps(banco, cliente);
    await banco.upsertContratacoes([
      linha({ sequencial: 3, atualizacao: '2026-10-13T07:22:24' }),
      linha({ sequencial: 4, atualizacao: '2026-10-12T07:00:00' }),
    ]);
    await gravarPagina(
      [
        linha({ sequencial: 1 }), // aberta e nova
        linha({ sequencial: 2, encerramento: '2026-10-12T10:00:00' }), // encerrada há 2 dias (dentro da retenção)
        linha({ sequencial: 3, atualizacao: '2026-10-13T07:22:24' }), // aberta, sem mudança
        linha({ sequencial: 4, atualizacao: '2026-10-13T07:22:24' }), // aberta, alterada
      ],
      deps,
    );
    expect(cliente.itensPedidos.sort()).toEqual([idDe(1), idDe(4)].sort());
    expect(banco.contratacoes.size).toBe(4);
    expect(deps.resumo.contratacoesGravadas).toBe(4);
  });
  it('avisa as novidades (abertas novas ou alteradas, já com itens) para o IndexNow', async () => {
    const banco = new BancoFalso();
    const novidades: string[] = [];
    const deps = { ...montarDeps(banco, clienteFalso()), novidades: (ls: Array<{ id: string }>) => novidades.push(...ls.map((l) => l.id)) };
    await banco.upsertContratacoes([linha({ sequencial: 3, atualizacao: '2026-10-13T07:22:24' })]);
    await gravarPagina(
      [
        linha({ sequencial: 1 }), // aberta e nova
        linha({ sequencial: 2, encerramento: '2026-10-12T10:00:00' }), // encerrada
        linha({ sequencial: 3, atualizacao: '2026-10-13T07:22:24' }), // sem mudança
      ],
      deps,
    );
    expect(novidades).toEqual([idDe(1)]);
  });
  it('compra cujos itens falharam não é novidade (ainda não está pronta)', async () => {
    const novidades: string[] = [];
    const cliente = clienteFalso({
      itens: () => {
        throw new Error('HTTP 503');
      },
    });
    const deps = { ...montarDeps(new BancoFalso(), cliente), novidades: (ls: Array<{ id: string }>) => novidades.push(...ls.map((l) => l.id)) };
    await gravarPagina([linha({ sequencial: 1 })], deps);
    expect(novidades).toEqual([]);
  });
});

describe('gravarPagina · ordem de gravação', () => {
  const ANTIGA = '2026-10-12T07:00:00';
  it('itens falham numa compra alterada: fica com o timestamp antigo e a próxima rodada pede os itens de novo', async () => {
    const banco = new BancoFalso();
    const antiga = linha({ sequencial: 4, atualizacao: ANTIGA });
    await banco.upsertContratacoes([antiga]);
    let falhar = true;
    const cliente = clienteFalso({
      itens: () => {
        if (falhar) throw new Error('HTTP 503');
        return [itemBruto(1)];
      },
    });
    const deps = montarDeps(banco, cliente);
    const nova = linha({ sequencial: 4, atualizacao: '2026-10-13T07:22:24' });
    await gravarPagina([nova], deps);
    expect(banco.contratacoes.get(idDe(4))?.atualizada_pncp_em).toBe(antiga.atualizada_pncp_em);
    expect(deps.resumo.contratacoesGravadas).toBe(1);
    falhar = false;
    await gravarPagina([nova], deps);
    expect(cliente.itensPedidos).toEqual([idDe(4), idDe(4)]);
    expect(banco.contratacoes.get(idDe(4))?.atualizada_pncp_em).toBe(nova.atualizada_pncp_em);
    expect(banco.resumos.get(idDe(4))?.resumo.total).toBe(1);
    expect(deps.resumo.contratacoesGravadas).toBe(2);
  });
  it('compra nova cujos itens falham fica com o timestamp provisório de 1970', async () => {
    const banco = new BancoFalso();
    const cliente = clienteFalso({
      itens: () => {
        throw new Error('HTTP 503');
      },
    });
    await gravarPagina([linha({ sequencial: 1 })], montarDeps(banco, cliente));
    expect(banco.contratacoes.get(idDe(1))?.atualizada_pncp_em).toBe('1970-01-01T00:00:00.000Z');
  });
  it('caminho feliz: grava o timestamp real e os itens', async () => {
    const banco = new BancoFalso();
    const l = linha({ sequencial: 1 });
    const deps = montarDeps(banco, clienteFalso());
    await gravarPagina([l], deps);
    expect(banco.contratacoes.get(idDe(1))?.atualizada_pncp_em).toBe(l.atualizada_pncp_em);
    expect(banco.resumos.get(idDe(1))?.resumo.total).toBe(1);
    expect(deps.resumo.contratacoesGravadas).toBe(1);
  });
});

describe('gravarPagina · retenção', () => {
  it('não grava encerrada há mais de 7 dias nem sem prazo, e conta no resumo', async () => {
    const banco = new BancoFalso();
    const cliente = clienteFalso();
    const deps = montarDeps(banco, cliente);
    await gravarPagina(
      [
        linha({ sequencial: 1 }), // aberta
        linha({ sequencial: 2, encerramento: '2026-10-10T10:00:00' }), // encerrada há 4 dias: fica
        linha({ sequencial: 3, encerramento: '2026-10-01T10:00:00' }), // encerrada há 13 dias: fora
        linha({ sequencial: 4, encerramento: null }), // sem prazo: fora
      ],
      deps,
    );
    expect([...banco.contratacoes.keys()].sort()).toEqual([idDe(1), idDe(2)]);
    expect(deps.resumo.contratacoesGravadas).toBe(2);
    expect(deps.resumo.foraDaRetencao).toBe(2);
    expect(cliente.itensPedidos).toEqual([idDe(1)]);
    expect(banco.removidas).toEqual([]);
  });
  it('contratação já gravada que sai da retenção é apagada', async () => {
    const banco = new BancoFalso();
    await banco.upsertContratacoes([linha({ sequencial: 5 })]);
    const deps = montarDeps(banco, clienteFalso());
    await gravarPagina([linha({ sequencial: 5, encerramento: null, atualizacao: '2026-10-14T08:00:00' })], deps);
    expect(banco.contratacoes.has(idDe(5))).toBe(false);
    expect(banco.removidas).toEqual([idDe(5)]);
  });
});

describe('chave nacional (BR)', () => {
  const estado = (chave: string, ultima_data: string) => ({ chave, ultima_data, ultima_execucao: null, status: 'ok', erro: null });
  it('dataHerdada: a mais antiga das chaves por UF da modalidade, ignorando BR e outras modalidades', () => {
    expect(
      dataHerdada(
        [
          estado('atualizacao:SC:6', '2026-10-13'),
          estado('atualizacao:PR:6', '2026-10-11'),
          estado('atualizacao:BR:6', '2026-10-01'),
          estado('atualizacao:PR:16', '2026-09-01'),
          estado('atualizacao:RS:8', '2026-09-01'),
        ],
        6,
      ),
    ).toBe('2026-10-11');
    expect(dataHerdada([], 6)).toBeNull();
  });
  it('chave BR nova começa da data herdada e consulta sem uf', async () => {
    const banco = new BancoFalso();
    await banco.gravarEstado(estado('atualizacao:SC:6', '2026-10-13'));
    await banco.gravarEstado(estado('atualizacao:PR:6', '2026-10-11'));
    await banco.gravarEstado(estado('atualizacao:PR:8', '2026-10-01'));
    const cliente = clienteFalso();
    expect(await sincronizarChave('BR', 6, montarDeps(banco, cliente))).toBe('ok');
    // Um dia por vez, para guardar o avanço a cada dia lido.
    expect(cliente.chamadas).toEqual(
      ['2026-10-11', '2026-10-12', '2026-10-13', '2026-10-14'].map((dia) => ({ endpoint: 'atualizacao', filtro: { uf: 'BR', modalidade: 6, dataInicial: dia, dataFinal: dia } })),
    );
    expect(banco.estados.get('atualizacao:BR:6')).toMatchObject({ ultima_data: '2026-10-14', status: 'ok' });
  });
  it('chave BR que já existe não olha as chaves por UF', async () => {
    const banco = new BancoFalso();
    await banco.gravarEstado(estado('atualizacao:BR:6', '2026-10-14'));
    await banco.gravarEstado(estado('atualizacao:SC:6', '2026-10-01'));
    const cliente = clienteFalso();
    await sincronizarChave('BR', 6, montarDeps(banco, cliente));
    expect(cliente.chamadas[0].filtro.dataInicial).toBe('2026-10-14');
  });
  it('sem nenhuma chave, começa ontem', async () => {
    const cliente = clienteFalso();
    await sincronizarChave('BR', 6, montarDeps(new BancoFalso(), cliente));
    expect(cliente.chamadas[0].filtro.dataInicial).toBe('2026-10-13');
  });
});

describe('sincronizarItens', () => {
  const COMPRA = { id: 'C1', cnpj: '1', ano: 2026, sequencial: 1 };
  it('grava uma vez as palavras e o resumo dos itens, sem guardar linhas de itens', async () => {
    const banco = new BancoFalso();
    const deps = montarDeps(
      banco,
      clienteFalso({
        itens: () => [
          itemBruto(1),
          itemBruto(2, { descricao: 'Luva nitrílica tamanho M', tipoBeneficio: 1, criterioJulgamentoNome: 'Menor preço' }),
        ],
      }),
    );
    const gravadas = await sincronizarItens([COMPRA], deps);
    expect(gravadas.has('C1')).toBe(true);
    expect(banco.resumos.get('C1')).toEqual({
      palavras: 'Corda material: polietileno, tipo: trançada, diâmetro: 40, aplicação: uso geral Luva nitrílica tamanho M',
      resumo: { total: 2, materiais: 2, servicos: 0, com_beneficio: 1, exclusivos: 1, cota: 0, criterios: ['Menor preço'] },
    });
    expect(deps.resumo.itensLidos).toBe(2);
  });
  it('com item inválido, grava a partir dos válidos e avisa', async () => {
    const banco = new BancoFalso();
    const deps = montarDeps(banco, clienteFalso({ itens: () => [itemBruto(1), { numeroItem: 2 }] }));
    await sincronizarItens([COMPRA], deps);
    expect(banco.resumos.get('C1')?.resumo.total).toBe(1);
    expect(deps.resumo.avisos[0].chave).toBe('item:C1#2');
  });
  it('lista vazia mantém palavras e resumo antigos, gera aviso e conta como sucesso', async () => {
    const banco = new BancoFalso();
    const antigo = { palavras: 'antigo', resumo: { total: 9, materiais: 9, servicos: 0, com_beneficio: 0, exclusivos: 0, cota: 0, criterios: [] } };
    banco.resumos.set('C1', antigo);
    const deps = montarDeps(banco, clienteFalso({ itens: () => [] }));
    const gravadas = await sincronizarItens([COMPRA], deps);
    expect(banco.resumos.get('C1')).toEqual(antigo);
    expect(deps.resumo.avisos).toEqual([{ chave: 'itens:C1', mensagem: 'lista de itens vazia; palavras e resumo antigos mantidos' }]);
    expect(gravadas.has('C1')).toBe(true);
  });
  it('falha ao listar itens vira aviso, sem derrubar a rodada', async () => {
    const banco = new BancoFalso();
    const deps = montarDeps(
      banco,
      clienteFalso({
        itens: () => {
          throw new Error('HTTP 503');
        },
      }),
    );
    await sincronizarItens([COMPRA], deps);
    expect(deps.resumo.avisos).toEqual([{ chave: 'itens:C1', mensagem: 'HTTP 503' }]);
    expect(deps.resumo.erros).toEqual([]);
    expect(banco.resumos.has('C1')).toBe(false);
  });
});

describe('janela e chave', () => {
  const MEIO_DIA = new Date('2026-10-14T15:00:00Z'); // 12h em Brasília
  const MADRUGADA = new Date('2026-10-14T04:30:00Z'); // 01h30 em Brasília
  it('sem estado (chave nunca sincronizada), começa ontem', () => {
    expect(inicioDaJanela(null, MEIO_DIA)).toBe('2026-10-13');
  });
  it('com última data boa de hoje, começa hoje', () => {
    expect(inicioDaJanela('2026-10-14', MEIO_DIA)).toBe('2026-10-14');
  });
  it('com última data boa anterior a ontem (falha antiga), começa nela', () => {
    expect(inicioDaJanela('2026-10-09', MEIO_DIA)).toBe('2026-10-09');
  });
  it('com última data no futuro (relógio adiantado), começa hoje', () => {
    expect(inicioDaJanela('2026-10-15', MEIO_DIA)).toBe('2026-10-14');
  });
  it('até as 3h de Brasília ainda relê ontem', () => {
    expect(inicioDaJanela('2026-10-14', MADRUGADA)).toBe('2026-10-13');
  });
});

describe('sincronizarChave', () => {
  it('lê de ontem até hoje e marca o estado como ok', async () => {
    const banco = new BancoFalso();
    const cliente = clienteFalso({ paginas: () => [[contratacaoBruta({ sequencial: 1 })]] });
    const deps = montarDeps(banco, cliente);
    expect(await sincronizarChave('SC', 6, deps)).toBe('ok');
    expect(cliente.chamadas).toEqual([
      { endpoint: 'atualizacao', filtro: { uf: 'SC', modalidade: 6, dataInicial: '2026-10-13', dataFinal: '2026-10-13' } },
      { endpoint: 'atualizacao', filtro: { uf: 'SC', modalidade: 6, dataInicial: '2026-10-14', dataFinal: '2026-10-14' } },
    ]);
    expect(banco.estados.get('atualizacao:SC:6')).toEqual({
      chave: 'atualizacao:SC:6',
      ultima_data: '2026-10-14',
      ultima_execucao: AGORA.toISOString(),
      status: 'ok',
      erro: null,
    });
    expect(banco.contratacoes.has(idDe(1))).toBe(true);
  });
  it('loga uma linha de progresso ao terminar a chave com sucesso', async () => {
    const linhas: string[] = [];
    const cliente = clienteFalso({ paginas: () => [[contratacaoBruta({ sequencial: 1 })]] });
    const deps = { ...montarDeps(new BancoFalso(), cliente), log: (l: string) => linhas.push(l) };
    await sincronizarChave('SC', 6, deps);
    expect(linhas).toHaveLength(1);
    expect(linhas[0].startsWith('[sync] atualizacao:SC:6 ok · 2 páginas · ')).toBe(true);
  });
  it('loga a linha de erro com a mensagem', async () => {
    const linhas: string[] = [];
    const cliente = clienteFalso({
      paginas: () => {
        throw new Error('Falhou 4 vezes');
      },
    });
    const deps = { ...montarDeps(new BancoFalso(), cliente), log: (l: string) => linhas.push(l) };
    await sincronizarChave('SC', 6, deps);
    expect(linhas).toHaveLength(1);
    expect(linhas[0].startsWith('[sync] atualizacao:SC:6 erro · 0 páginas · ')).toBe(true);
    expect(linhas[0].endsWith('Falhou 4 vezes')).toBe(true);
  });
  it('com última data boa de hoje, lê a partir de hoje', async () => {
    const banco = new BancoFalso();
    await banco.gravarEstado({ chave: 'atualizacao:SC:6', ultima_data: '2026-10-14', ultima_execucao: null, status: 'ok', erro: null });
    const cliente = clienteFalso();
    await sincronizarChave('SC', 6, montarDeps(banco, cliente));
    expect(cliente.chamadas[0].filtro.dataInicial).toBe('2026-10-14');
  });
  it('depois de falha, retoma da última data boa', async () => {
    const banco = new BancoFalso();
    await banco.gravarEstado({ chave: 'atualizacao:SC:6', ultima_data: '2026-10-09', ultima_execucao: null, status: 'erro', erro: 'x' });
    const cliente = clienteFalso();
    await sincronizarChave('SC', 6, montarDeps(banco, cliente));
    expect(cliente.chamadas[0].filtro.dataInicial).toBe('2026-10-09');
  });
  it('erro não avança a data e entra no resumo', async () => {
    const banco = new BancoFalso();
    await banco.gravarEstado({ chave: 'atualizacao:SC:6', ultima_data: '2026-10-09', ultima_execucao: null, status: 'ok', erro: null });
    const deps = montarDeps(
      banco,
      clienteFalso({
        paginas: () => {
          throw new Error('Falhou 4 vezes');
        },
      }),
    );
    expect(await sincronizarChave('SC', 6, deps)).toBe('erro');
    expect(deps.resumo.erros).toEqual([{ chave: 'atualizacao:SC:6', mensagem: 'Falhou 4 vezes' }]);
    expect(banco.estados.get('atualizacao:SC:6')).toMatchObject({ ultima_data: '2026-10-09', status: 'erro', erro: 'Falhou 4 vezes' });
  });
});

describe('sincronizarChave · avanço guardado', () => {
  const estado = (ultima_data: string, ultima_execucao: string | null = '2026-10-10T12:00:00.000Z') =>
    ({ chave: 'atualizacao:SC:6', ultima_data, ultima_execucao, status: 'ok', erro: null });

  it('falha no terceiro dia: os dois primeiros ficam valendo e a última atualização boa não muda', async () => {
    const banco = new BancoFalso();
    await banco.gravarEstado(estado('2026-10-10'));
    const cliente = clienteFalso({
      paginas: (_e, f) => {
        if (f.dataInicial === '2026-10-12') throw new Error('PNCP fora');
        return [[]];
      },
    });
    expect(await sincronizarChave('SC', 6, montarDeps(banco, cliente))).toBe('erro');
    expect(banco.estados.get('atualizacao:SC:6')).toMatchObject({ ultima_data: '2026-10-12', status: 'erro', ultima_execucao: '2026-10-10T12:00:00.000Z' });
  });

  it('o tempo acaba no meio de um dia passado: guarda a página e a próxima rodada recomeça duas antes', async () => {
    const banco = new BancoFalso();
    await banco.gravarEstado(estado('2026-10-12'));
    const dez = Array.from({ length: 10 }, () => []);
    const deps = montarDeps(banco, clienteFalso({ paginas: () => dez }));
    expect(await sincronizarChave('SC', 6, { ...deps, esgotou: () => deps.resumo.paginas >= 6 })).toBe('parcial');
    expect(deps.resumo.erros).toEqual([]);
    expect(banco.estados.get('atualizacao:SC:6')).toMatchObject({ ultima_data: '2026-10-12', status: 'parcial' });

    const depois = clienteFalso({ paginas: () => dez });
    expect(await sincronizarChave('SC', 6, montarDeps(banco, depois))).toBe('ok');
    // Dia 12 da página 4; os dias 13 e 14, do começo.
    expect(depois.paginasIniciais).toEqual([4, 1, 1]);
  });

  it('registro que o banco recusa conta como inválido e não derruba a modalidade', async () => {
    const banco = new BancoFalso();
    banco.recusar.add(idDe(1));
    const cliente = clienteFalso({ paginas: () => [[contratacaoBruta({ sequencial: 1 }), contratacaoBruta({ sequencial: 2 })]] });
    const deps = montarDeps(banco, cliente);
    expect(await sincronizarChave('SC', 6, deps)).toBe('ok');
    expect([...banco.contratacoes.keys()]).toEqual([idDe(2)]);
    expect(deps.resumo.invalidos[0]).toEqual({ id: idDe(1), motivo: 'recusada' });
  });
});

describe('executarSync', () => {
  it('passa por todas as UFs e modalidades e faz o catch-up de itens', async () => {
    const banco = new BancoFalso();
    await banco.upsertContratacoes([linha({ sequencial: 7 })]); // aberta, sem itens
    const cliente = clienteFalso();
    await executarSync(montarDeps(banco, cliente), ['SC', 'PR'], [6, 8]);
    expect([...new Set(cliente.chamadas.map((c) => `${c.filtro.uf}:${c.filtro.modalidade}`))]).toEqual(['SC:6', 'SC:8', 'PR:6', 'PR:8']);
    expect(cliente.itensPedidos).toEqual([idDe(7)]);
  });
  it('modalidade lenta usa só a parte dela do tempo: as outras rodam, e o que sobrar continua', async () => {
    const banco = new BancoFalso();
    let agora = AGORA.getTime();
    const cliente = clienteFalso({
      paginas: (_e, f) => {
        agora += (f.modalidade === 6 ? 12 : 1) * 60 * 1000; // a modalidade 6 leva 12 min por dia lido
        return [[]];
      },
    });
    await banco.gravarEstado({ chave: 'atualizacao:BR:6', ultima_data: '2026-10-08', ultima_execucao: null, status: 'ok', erro: null });
    const deps = { ...montarDeps(banco, cliente), agora: () => new Date(agora) };
    await executarSync(deps, ['BR'], [6, 8, 4], AGORA.getTime() + 40 * 60 * 1000);
    const ordem = cliente.chamadas.map((c) => c.filtro.modalidade);
    expect(ordem.slice(0, 3)).toEqual([6, 6, 8]);
    expect(ordem.lastIndexOf(6)).toBeGreaterThan(ordem.lastIndexOf(4));
    expect(banco.estados.get('atualizacao:BR:8')?.status).toBe('ok');
    expect(banco.estados.get('atualizacao:BR:4')?.status).toBe('ok');
    expect(banco.estados.get('atualizacao:BR:6')?.ultima_data).toBe('2026-10-11');
  });
  it('depois do prazo não começa novas chaves nem faz o catch-up, e avisa quais ficaram', async () => {
    const banco = new BancoFalso();
    await banco.upsertContratacoes([linha({ sequencial: 7 })]); // aberta, sem itens
    let agora = AGORA.getTime();
    const cliente = clienteFalso({
      paginas: () => {
        agora += 30 * 60 * 1000;
        return [[]];
      },
    });
    const deps = { ...montarDeps(banco, cliente), agora: () => new Date(agora) };
    await executarSync(deps, ['SC', 'PR'], [6, 8], AGORA.getTime() + 20 * 60 * 1000);
    expect(cliente.chamadas.map((c) => `${c.filtro.uf}:${c.filtro.modalidade}`)).toEqual(['SC:6']);
    expect(deps.resumo.avisos.at(-1)).toEqual({ chave: 'prazo da rodada', mensagem: 'chaves não iniciadas: atualizacao:SC:8, atualizacao:PR:6, atualizacao:PR:8' });
    expect(cliente.itensPedidos).toEqual([]);
    expect(banco.estados.has('atualizacao:PR:6')).toBe(false);
  });
  it('sem prazo, não limita nada', async () => {
    const cliente = clienteFalso();
    const deps = montarDeps(new BancoFalso(), cliente);
    await executarSync(deps, ['SC'], [6, 8]);
    expect(cliente.chamadas).toHaveLength(4);
    expect(deps.resumo.avisos).toEqual([]);
  });
  it('loga o catch-up de itens com o número de compras', async () => {
    const banco = new BancoFalso();
    await banco.upsertContratacoes([linha({ sequencial: 7 }), linha({ sequencial: 8 })]);
    const linhas: string[] = [];
    const deps = { ...montarDeps(banco, clienteFalso()), log: (l: string) => linhas.push(l) };
    await executarSync(deps, ['SC'], [6]);
    expect(linhas).toContain('[sync] catch-up de itens · 2 compras');
  });
});
