import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TIPOS_EVENTO, TIPOS_EVENTO_CONTA, TIPOS_EVENTO_NAVEGACAO, TIPOS_EVENTO_OPORTUNIDADES, TIPOS_EVENTO_SERVIDOR } from '../lib/eventos';
import { ERRO_TETO_ALERTAS } from '../lib/alertas/regras';
import { ORDENS } from '../lib/filtros';
import { LIMITES_CONTA } from '../lib/limitesConta';
import { NOTA_MINIMA_RADAR } from '../lib/radar';
import { PESOS } from '../lib/relevancia/pontuacao';
import { SITUACOES_FORA_DAS_ABERTAS } from '../lib/situacao';

const ler = (caminho: string) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');

describe('migração 0005 (palavras dos itens)', () => {
  const sql = ler('supabase/migrations/0005_palavras_itens.sql');
  it('usa a mesma configuração de texto de itens.busca (0001)', () => {
    expect(ler('supabase/migrations/0001_init.sql')).toContain("to_tsvector('portuguese', public.sem_acento(descricao))");
    expect(sql).toContain("strip(to_tsvector('portuguese', public.sem_acento(coalesce(p_palavras, ''))))");
  });
  it('a busca nos itens usa itens_palavras e a lista não devolve mais o trecho do item', () => {
    expect(sql).toContain('c.itens_palavras @@ t.tq');
    expect(sql).not.toContain('item_trecho');
  });
  it('só o servidor grava palavras e resumo e busca editais', () => {
    expect(sql).toContain('revoke execute on function public.gravar_resumo_itens(text, text, jsonb) from public, anon, authenticated;');
    expect(sql).toContain(
      'revoke execute on function public.buscar_editais(text, text[], text, int, numeric, int[], int, int) from public, anon, authenticated;',
    );
    expect(sql).toContain('revoke execute on function public.abertas(text, text[], numeric) from public, anon, authenticated;');
    expect(sql).toContain('revoke execute on function public.resumo_itens(text) from public, anon, authenticated;');
    for (const funcao of [
      'gravar_resumo_itens(text, text, jsonb)',
      'buscar_editais(text, text[], text, int, numeric, int[], int, int)',
      'abertas(text, text[], numeric)',
      'resumo_itens(text)',
    ]) {
      expect(sql).toContain(`grant execute on function public.${funcao} to service_role;`);
    }
  });
  it('preenche só a janela de retenção, calculando antes de travar contratacoes', () => {
    expect(sql).toContain("set local lock_timeout = '10s';");
    expect(sql.match(/c\.encerramento_em > now\(\) - interval '7 days'/g)?.length).toBe(3);
    const travaContratacoes = sql.indexOf('alter table public.contratacoes');
    expect(sql.indexOf('create temp table palavras_0005 on commit drop')).toBeGreaterThan(-1);
    expect(sql.indexOf('create temp table palavras_0005 on commit drop')).toBeLessThan(travaContratacoes);
    expect(sql.indexOf('create temp table resumos_0005 on commit drop')).toBeGreaterThan(-1);
    expect(sql.indexOf('create temp table resumos_0005 on commit drop')).toBeLessThan(travaContratacoes);
    expect(sql).toContain("itens_palavras = coalesce(p.v, ''::tsvector)");
  });
  it('resumo_itens não quebra com criterios fora de formato', () => {
    expect(sql).toContain("case when jsonb_typeof(x.r -> 'criterios') = 'array'");
  });
});

describe('migração 0006 (retenção e agenda)', () => {
  const sql = ler('supabase/migrations/0006_retencao.sql');
  it('apaga todo dia as encerradas há mais de 7 dias e as sem prazo', () => {
    expect(sql).toContain("where encerramento_em is null or encerramento_em < now() - interval '7 days'");
    expect(sql).toContain("cron.schedule('retencao-contratacoes', '45 4 * * *', $$select public.aplicar_retencao()$$)");
  });
  it('remove a tabela itens sem cascade (algo inesperado dependendo dela faz a migração falhar)', () => {
    expect(sql).toContain('drop table public.itens;');
    expect(sql).not.toContain('cascade');
  });
  it('o workflow sincroniza o país inteiro (UFS: BR)', () => {
    expect(ler('.github/workflows/sync.yml')).toMatch(/UFS: BR\r?\n/);
  });
  it('sync a cada 3 h no pg_cron (só altera se diferente) e no GitHub Actions', () => {
    expect(sql).toContain("schedule := '17 */3 * * *'");
    expect(sql).toContain("schedule is distinct from '17 */3 * * *'");
    expect(ler('.github/workflows/sync.yml')).toContain("- cron: '17 */3 * * *'");
  });
  it('só o servidor executa aplicar_retencao', () => {
    expect(sql).toContain('revoke execute on function public.aplicar_retencao() from public, anon, authenticated;');
    expect(sql).toContain('grant execute on function public.aplicar_retencao() to service_role;');
  });
  it('o site diz que atualiza várias vezes ao dia', () => {
    expect(ler('app/sobre/page.tsx')).toContain('várias vezes ao dia');
  });
});

describe('migração 0007 (recursos Pro)', () => {
  const sql = ler('supabase/migrations/0007_recursos_pro.sql');
  const NOVAS = [
    'abertas_unicas(text, text[], numeric, int[], text)',
    'municipios_no_raio(text, int)',
    'buscar_editais(text, text[], text, int, numeric, int[], int, int, text, int)',
    'mapa_editais(text, text[], int, numeric, int[], text, text, int)',
    'orgaos_abertos(text, int)',
    'relacionados(text, int)',
  ];

  it('troca as assinaturas na mesma transação, com os parâmetros novos de padrão nulo', () => {
    expect(sql).toContain("set local lock_timeout = '10s';");
    for (const [antiga, nome] of [
      ['drop function public.buscar_editais(text, text[], text, int, numeric, int[], int, int);', 'buscar_editais'],
      ['drop function public.mapa_editais(text, text[], int, numeric, int[]);', 'mapa_editais'],
      ['drop function public.abertas_unicas(text, text[], numeric, int[]);', 'abertas_unicas'],
    ]) {
      expect(sql).toContain(antiga);
      expect(sql.indexOf(antiga)).toBeLessThan(sql.indexOf(`create function public.${nome}(`));
    }
    expect(sql).toContain('p_modalidades int[] default null, p_orgao text default null)');
    expect(sql).toContain('p_orgao text default null, p_raio_km int default null)');
    expect(sql).toContain('p_orgao text default null, p_ibge text default null, p_raio_km int default null)');
    expect(sql).toContain("notify pgrst, 'reload schema';");
  });
  it('o órgão filtra antes de tirar as duplicadas e a lista devolve o link de origem', () => {
    expect(sql).toContain('and (p_orgao is null or a.cnpj = p_orgao)');
    expect(sql).toContain('modalidade_nome text, srp boolean, link_origem text, onde text, total bigint)');
  });
  it('órgãos: o CNPJ abre o distinct on e o order by, como a lista filtrada por órgão', () => {
    expect(sql).toContain('select distinct on (c.cnpj, c.codigo_ibge, c.encerramento_em, c.valor_estimado, public.objeto_normalizado(c.objeto))');
    expect(sql).toContain('order by c.cnpj, c.codigo_ibge, c.encerramento_em, c.valor_estimado, public.objeto_normalizado(c.objeto),');
    expect(sql).toContain('abertas_unicas, orgaos_abertos, relacionados');
  });
  it('raio: haversine sobre municipios.lat/lng, a mesma regra na lista e no mapa', () => {
    expect(sql).toContain('2 * 6371 * asin(least(1, sqrt(');
    expect(sql.match(/u\.codigo_ibge in \(select public\.municipios_no_raio\(p_ibge, p_raio_km\)\)/g)?.length).toBe(2);
  });
  it('relacionados: palavras do objeto, só abertas, sem o próprio edital e sem duplicadas', () => {
    expect(sql).toContain("unnest(ts_filter(c.busca, '{a}')) u");
    expect(sql).toContain('limit 16) p) as tq');
    expect(sql).toContain('on a.encerramento_em > now()');
    expect(sql).toContain('and (a.busca @@ o.tq or a.itens_palavras @@ o.tq)');
    expect(sql).toContain('and a.id <> o.id');
    expect(sql).toContain('select distinct on (k.codigo_ibge, k.encerramento_em, k.valor_estimado, public.objeto_normalizado(k.objeto)) k.*');
    expect(sql).toContain('* (case when a.uf = o.uf then 2 else 1 end) as relevancia');
    expect(sql).toContain('order by x.relevancia desc, x.encerramento_em, x.id');
  });
  it('eventos aceitam usou_recurso', () => {
    expect(sql).toContain('alter table public.eventos drop constraint eventos_tipo_check;');
    expect(sql).toContain(
      "check (tipo in ('busca', 'abriu_edital', 'clicou_edital_oficial', 'pediu_alerta', 'quer_recurso', 'usou_recurso'));",
    );
  });
  it('só o servidor executa as funções novas e as trocadas', () => {
    for (const f of NOVAS) {
      expect(sql).toContain(`revoke execute on function public.${f} from public, anon, authenticated;`);
      expect(sql).toContain(`grant execute on function public.${f} to service_role;`);
    }
  });
});

describe('migração 0008 (relacionados mais leve)', () => {
  const sql = ler('supabase/migrations/0008_relacionados_leve.sql');
  it('a busca da origem é montada uma vez só, com até 8 palavras do objeto', () => {
    expect(sql).toContain("set local lock_timeout = '10s';");
    expect(sql).toContain('as materialized');
    expect(sql).toContain('limit 8');
    expect(sql).toContain("'^[a-z0-9]{3,}$'");
  });
  it('candidatas só pelo objeto; os itens só pesam na relevância', () => {
    expect(sql).toContain('a.busca @@ o.tq');
    expect(sql).not.toContain('a.itens_palavras @@ o.tq');
    expect(sql).toContain('ts_rank(coalesce(a.itens_palavras');
  });
  it('ordena primeiro e só então tira cópias e duplicadas (60 no máximo)', () => {
    expect(sql).toContain('limit 60');
    expect(sql.indexOf('limit 60')).toBeLessThan(sql.indexOf('select distinct on'));
  });
  it('mais palavras genéricas na lista', () => {
    for (const p of ['outros', 'outras', 'demais', 'kit', 'kits', 'conjunto', 'utilizacao', 'utilizar', 'aquisicao', 'contratacao', 'servicos']) {
      expect(sql).toMatch(new RegExp(`[' ]${p}[' ]`));
    }
  });
  it('só o servidor executa', () => {
    expect(sql).toContain('revoke execute on function public.relacionados(text, int) from public, anon, authenticated;');
    expect(sql).toContain('grant execute on function public.relacionados(text, int) to service_role;');
  });
});

describe('eventos e portão (recursos Pro)', () => {
  it('a restrição de eventos.tipo da 0007 aceita todos os tipos que o site grava', () => {
    const sql = ler('supabase/migrations/0007_recursos_pro.sql');
    const restricao = sql.slice(sql.indexOf('add constraint eventos_tipo_check'));
    for (const tipo of [...TIPOS_EVENTO, 'pediu_alerta']) expect(restricao).toContain(`'${tipo}'`);
  });
  it('o portão mostra usou_recurso por recurso, sem internos', () => {
    const portao = ler('docs/fase-2-portao.sql');
    expect(portao).toContain("where tipo = 'usou_recurso' and not interno and visitante not in (select visitante from internos)");
    expect(portao).toContain('as uso_por_recurso,');
  });
});

describe('migração 0009 (limites do grátis e lista de espera)', () => {
  const sql = ler('supabase/migrations/0009_limites_lista_espera.sql');
  const DIA_BRASILIA = "(now() at time zone 'America/Sao_Paulo')::date";

  it('uma transação curta e o PostgREST relê as funções no fim', () => {
    expect(sql).toContain("set local lock_timeout = '10s';");
    expect(sql.trimEnd().endsWith("notify pgrst, 'reload schema';")).toBe(true);
  });
  it('uso_diario: uma linha por visitante, dia, tipo e chave', () => {
    expect(sql).toContain('create table public.uso_diario (');
    expect(sql).toContain("tipo       text not null check (tipo in ('busca', 'edital')),");
    expect(sql).toContain('primary key (visitante, dia, tipo, chave)');
  });
  it('registrar_uso: trava por visitante e tipo antes de contar; repetir não conta; além do limite não grava', () => {
    expect(sql).toContain('create function public.registrar_uso(p_visitante uuid, p_tipo text, p_chave text, p_limite int)');
    expect(sql).toContain('returns table (permitido boolean, usados int)');
    const trava = sql.indexOf("perform pg_advisory_xact_lock(hashtextextended('uso_diario:' || p_visitante::text || ':' || p_tipo, 0));");
    const conta = sql.indexOf('select count(*)::int into v_usados');
    const repetida = sql.indexOf('return query select true, v_usados;');
    const recusada = sql.indexOf('return query select false, v_usados;');
    const grava = sql.indexOf('insert into public.uso_diario (visitante, dia, tipo, chave)');
    expect(trava).toBeGreaterThan(-1);
    expect(trava).toBeLessThan(conta);
    expect(conta).toBeLessThan(repetida);
    expect(repetida).toBeLessThan(recusada);
    expect(recusada).toBeLessThan(grava);
    expect(sql).toContain('return query select true, v_usados + 1;');
  });
  it('dia de Brasília no registro, no selo e na limpeza (e só nesses três lugares)', () => {
    expect(sql.split(DIA_BRASILIA).length - 1).toBe(3);
  });
  it('uso_do_dia devolve buscas e editais de hoje', () => {
    expect(sql).toContain('create function public.uso_do_dia(p_visitante uuid)');
    expect(sql).toContain('returns table (buscas int, editais int)');
  });
  it('lista_espera: plano basic ou pro, com o hash do IP para o limite de envios', () => {
    expect(sql).toContain("plano      text not null check (plano in ('basic', 'pro')),");
    expect(sql).toContain('create index lista_espera_ip_idx on public.lista_espera (ip_hash, criado_em);');
  });
  it('eventos.tipo ganha limite_atingido sem perder nenhum tipo da 0007', () => {
    const tipos = (texto: string) => {
      const trecho = texto.slice(texto.indexOf('add constraint eventos_tipo_check'));
      return [...trecho.slice(0, trecho.indexOf(';')).matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
    };
    const antes = tipos(ler('supabase/migrations/0007_recursos_pro.sql'));
    const depois = tipos(sql);
    expect(antes).toHaveLength(6);
    // 'assinou' nasce na 0015 (pagamento).
    for (const t of [...antes, ...TIPOS_EVENTO, ...TIPOS_EVENTO_SERVIDOR.filter((x) => x !== 'assinou')]) expect(depois).toContain(t);
    expect(depois).toContain('limite_atingido');
  });
  it('a retenção diária apaga o uso dos dias anteriores e continua apagando as contratações', () => {
    expect(sql).toContain('create or replace function public.aplicar_retencao()');
    expect(sql).toContain(`delete from public.uso_diario where dia < ${DIA_BRASILIA};`);
    expect(sql).toContain("where encerramento_em is null or encerramento_em < now() - interval '7 days'");
    expect(sql).not.toContain('cron.schedule');
  });
  it('só o servidor lê e grava', () => {
    for (const t of ['uso_diario', 'lista_espera']) {
      expect(sql).toContain(`alter table public.${t} enable row level security;`);
      expect(sql).toContain(`revoke all on table public.${t} from public, anon, authenticated;`);
      expect(sql).toContain(`grant select, insert, delete on table public.${t} to service_role;`);
    }
    for (const f of ['registrar_uso(uuid, text, text, int)', 'uso_do_dia(uuid)', 'aplicar_retencao()']) {
      expect(sql).toContain(`revoke execute on function public.${f} from public, anon, authenticated;`);
      expect(sql).toContain(`grant execute on function public.${f} to service_role;`);
    }
  });
});

describe('portão (limites do grátis)', () => {
  const portao = ler('docs/fase-2-portao.sql');
  it('mostra quem bateu no limite e a lista de espera, sem internos', () => {
    expect(portao).toContain("where tipo = 'limite_atingido' and not interno and visitante not in (select visitante from internos)");
    expect(portao).toContain('as limite_atingido_por_tipo,');
    expect(portao).toContain('select visitante from public.lista_espera where interno and visitante is not null');
    expect(portao).toContain('as lista_espera_por_plano;');
  });
});

describe('migração 0010 (período da lista de espera)', () => {
  const sql = ler('supabase/migrations/0010_lista_espera_periodo.sql');
  it('uma transação curta, só a coluna periodo (mensal por padrão, mensal ou anual)', () => {
    expect(sql).toContain("set local lock_timeout = '10s';");
    expect(sql).toContain('alter table public.lista_espera');
    expect(sql).toContain("add column periodo text not null default 'mensal'");
    expect(sql).toContain("constraint lista_espera_periodo_check check (periodo in ('mensal', 'anual'))");
    expect(sql).not.toMatch(/create |drop |grant |policy/i);
  });
});

/** Do `inicio` (ex.: "create function public.x(") até o `$$;` que fecha o corpo, com fim de linha \n. */
describe('migração 0014 (conta e Meu Radar)', () => {
  const sql = ler('supabase/migrations/0014_conta_radar.sql').replace(/\r\n/g, '\n');
  const corpo = (inicio: string) => {
    const c = corpoDe(sql, inicio);
    expect(c, inicio).not.toBe('');
    return c;
  };
  const NOVOS_ABERTAS = 'p_ibges text[] default null, p_valor_max numeric default null, p_so_me_epp boolean default null';

  it('uma transação curta e o PostgREST relê as funções no fim', () => {
    expect(sql).toContain("set local lock_timeout = '10s';");
    expect(sql.trimEnd().endsWith("notify pgrst, 'reload schema';")).toBe(true);
  });
  it('perfil: planos gratis, basic e pro e a última visita ao radar', () => {
    expect(sql).toContain('alter table public.perfis drop constraint perfis_plano_check;');
    expect(sql).toContain("add constraint perfis_plano_check check (plano in ('gratis', 'basic', 'pro'))");
    expect(sql).toContain('add column ultima_visita_radar timestamptz');
  });
  it('radar: colunas novas, checagens e um radar por conta', () => {
    for (const c of [
      "add column municipios text[] not null default '{}'",
      'add column valor_max numeric(16,2)',
      'add column so_me_epp boolean not null default false',
      'add column atualizado_em timestamptz not null default now()',
      'check (cardinality(termos) between 1 and 10)',
      'check (cardinality(termos_excluir) <= 10)',
      'check (cardinality(municipios) <= 50)',
      'check (cardinality(ufs) = 0 or cardinality(municipios) = 0)',
      'check (valor_min is null or valor_max is null or valor_min <= valor_max)',
      'create unique index radares_user_id_key on public.radares (user_id);',
    ]) {
      expect(sql).toContain(c);
    }
  });
  it('dados da conta só pelo servidor: sem políticas, RLS ligado, sem acesso de anon/authenticated', () => {
    for (const p of ['"perfil próprio" on public.perfis', '"radares próprios" on public.radares', '"salvos próprios" on public.salvos']) {
      expect(sql).toContain(`drop policy ${p};`);
    }
    expect(sql).not.toMatch(/create policy/i);
    for (const t of ['perfis', 'radares', 'salvos', 'alertas_enviados']) {
      expect(sql).toContain(`alter table public.${t} enable row level security;`);
      expect(sql).toContain(`revoke all on table public.${t} from public, anon, authenticated;`);
      expect(sql).toContain(`grant select, insert, update, delete on table public.${t} to service_role;`);
    }
  });
  it('as assinaturas antigas saem antes das novas', () => {
    const antigas = [
      'drop function public.buscar_editais(text, text[], text, int, numeric, int[], int, int, text, int, text[], text[], text[], text);',
      'drop function public.abertas_unicas(tsquery, tsquery, text[], numeric, int[], text, text, int, int);',
    ];
    for (const d of antigas) {
      expect(sql).toContain(d);
      expect(sql.indexOf(d)).toBeLessThan(sql.indexOf('create function public.abertas_unicas('));
    }
  });
  it('abertas_unicas = corpo da 0011 + municípios, valor máximo e ME/EPP', () => {
    const c12 = corpo('create function public.abertas_unicas(');
    const c11 = corpoDe(ler('supabase/migrations/0011_busca_relevancia.sql'), 'create function public.abertas_unicas(');
    const filtros = [
      '    and (p_ibges is null or cardinality(p_ibges) = 0 or c.codigo_ibge = any(p_ibges))\n',
      '    and (p_valor_max is null or nullif(c.valor_estimado, 0) <= p_valor_max)\n',
      '    and (p_so_me_epp is not true or public.exclusivo_me_epp(c.itens_resumo))\n',
    ];
    for (const f of filtros) expect(c12).toContain(f);
    let semNovos = c12.replace(`p_dias int default null,\n                                      ${NOVOS_ABERTAS})`, 'p_dias int default null)');
    for (const f of filtros) semNovos = semNovos.replace(f, '');
    expect(semNovos).toBe(c11);
  });
  it('buscar_editais = corpo da 0011 com os filtros novos nas duas chamadas', () => {
    const c12 = corpo('create function public.buscar_editais(');
    const c11 = corpoDe(ler('supabase/migrations/0011_busca_relevancia.sql'), 'create function public.buscar_editais(');
    expect(c12.split('p_raio_km, p_dias, p_ibges, p_valor_max, p_so_me_epp)').length - 1).toBe(2);
    const semNovos = c12
      .replace(`p_ordem text default null,\n  ${NOVOS_ABERTAS})`, 'p_ordem text default null)')
      .replaceAll('p_raio_km, p_dias, p_ibges, p_valor_max, p_so_me_epp)', 'p_raio_km, p_dias)');
    expect(semNovos).toBe(c11);
  });
  it('ME/EPP com a regra da etiqueta do edital: todos os itens exclusivos', () => {
    const c = corpo('create function public.exclusivo_me_epp(');
    expect(c).toContain("coalesce((p_resumo ->> 'total')::int, 0) > 0");
    expect(c).toContain("coalesce((p_resumo ->> 'exclusivos')::int, 0) = (p_resumo ->> 'total')::int");
  });
  it('contagens do radar sobre a mesma abertas_unicas; prazo próximo = mesma conta de p_dias 7', () => {
    const c = corpo('create function public.radar_contagens(');
    expect(c).toContain('public.abertas_unicas(t.tq, t.tq_excluir, p_ufs, p_valor_min, p_modalidades, null, null, null, null, p_ibges, p_valor_max, p_so_me_epp)');
    expect(c).toContain('count(*) filter (where p_desde is not null and u.publicada_em > p_desde)');
    expect(c).toContain("(date_trunc('day', now() at time zone 'America/Sao_Paulo') + make_interval(days => 7 + 1)) at time zone 'America/Sao_Paulo'");
    expect(corpoDe(ler('supabase/migrations/0011_busca_relevancia.sql'), 'create function public.abertas_unicas(')).toContain(
      "(date_trunc('day', now() at time zone 'America/Sao_Paulo') + make_interval(days => p_dias + 1)) at time zone 'America/Sao_Paulo'",
    );
  });
  it('busca de município sem acento, por prefixo primeiro, até 20', () => {
    const c = corpo('create function public.buscar_municipios(');
    expect(c).toContain("public.sem_acento(m.nome) ilike public.sem_acento(q) || '%'");
    expect(c).toContain('limit least(greatest(coalesce(p_limite, 10), 1), 20)');
  });
  it('eventos: a restrição aceita os de antes e os da conta', () => {
    const tipos = (texto: string) => {
      const trecho = texto.slice(texto.indexOf('add constraint eventos_tipo_check'));
      return [...trecho.slice(0, trecho.indexOf(';')).matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
    };
    const antes = tipos(ler('supabase/migrations/0009_limites_lista_espera.sql'));
    const depois = tipos(sql);
    // 'assinou' nasce na 0015 (pagamento).
    for (const t of [...antes, ...TIPOS_EVENTO, ...TIPOS_EVENTO_SERVIDOR.filter((x) => x !== 'assinou'), ...TIPOS_EVENTO_CONTA]) expect(depois).toContain(t);
  });
  it('só o servidor executa (cada assinatura)', () => {
    for (const f of [
      'exclusivo_me_epp(jsonb)',
      'abertas_unicas(tsquery, tsquery, text[], numeric, int[], text, text, int, int, text[], numeric, boolean)',
      'buscar_editais(text, text[], text, int, numeric, int[], int, int, text, int, text[], text[], text[], text, text[], numeric, boolean)',
      'radar_contagens(text[], text[], text[], text[], text[], numeric, numeric, int[], boolean, timestamptz)',
      'buscar_municipios(text, int)',
    ]) {
      expect(sql).toContain(`revoke execute on function public.${f} from public, anon, authenticated;`);
      expect(sql).toContain(`grant execute on function public.${f} to service_role;`);
    }
  });
});

describe('migração 0016 (Minhas Oportunidades e alertas)', () => {
  const sql = ler('supabase/migrations/0016_oportunidades_alertas.sql').replace(/\r\n/g, '\n');
  const s14 = ler('supabase/migrations/0014_conta_radar.sql');
  const corpo = (inicio: string) => {
    const c = corpoDe(sql, inicio);
    expect(c, inicio).not.toBe('');
    return c;
  };
  const SEM_IDS = 'where p_sem_ids is null or u.id <> all(p_sem_ids)';

  it('uma transação curta e o PostgREST relê as funções no fim', () => {
    expect(sql).toContain("set local lock_timeout = '10s';");
    expect(sql.trimEnd().endsWith("notify pgrst, 'reload schema';")).toBe(true);
  });
  it('salvos: status, observação até 500, atualizado_em, sem a chave estrangeira e com índices', () => {
    for (const c of [
      'alter table public.salvos drop constraint salvos_contratacao_id_fkey;',
      "add column status text not null default 'salvo'",
      'add column observacao text',
      'add column atualizado_em timestamptz not null default now()',
      "check (status in ('salvo', 'analise', 'participar', 'descartado'))",
      'check (observacao is null or char_length(observacao) <= 500)',
      'create index salvos_user_status_idx on public.salvos (user_id, status);',
      'create index salvos_contratacao_idx on public.salvos (contratacao_id);',
    ]) {
      expect(sql).toContain(c);
    }
  });
  it('alertas_enviados só sai vazia e volta por alerta, com chave dupla', () => {
    expect(sql).toContain("raise exception 'alertas_enviados tem linhas; esperado vazio antes da 0016';");
    expect(sql.indexOf('raise exception')).toBeLessThan(sql.indexOf('drop table public.alertas_enviados;'));
    expect(sql).toContain('alerta_id       uuid not null references public.alertas(id) on delete cascade,');
    expect(sql).toContain('primary key (alerta_id, contratacao_id)');
  });
  it('alertas com as checagens do radar; histórico com os 4 status', () => {
    for (const c of [
      'user_id         uuid not null references auth.users(id) on delete cascade,',
      'check (char_length(nome) between 1 and 60)',
      'check (cardinality(termos) between 1 and 10)',
      'check (cardinality(termos_excluir) <= 10)',
      'check (cardinality(municipios) <= 50)',
      'check (cardinality(ufs) = 0 or cardinality(municipios) = 0)',
      'check (valor_min is null or valor_max is null or valor_min <= valor_max)',
      'ativo           boolean not null default true,',
      'ultimo_envio_em timestamptz,',
      'create index alertas_user_id_idx on public.alertas (user_id);',
      "check (status in ('enviado', 'sem_novidades', 'falhou', 'pulado_plano'))",
      'create index envios_alerta_alerta_idx on public.envios_alerta (alerta_id, iniciado_em desc);',
    ]) {
      expect(sql).toContain(c);
    }
  });
  it('tabelas novas só pelo servidor: RLS ligado, sem políticas, sem anon/authenticated', () => {
    expect(sql).not.toMatch(/create policy/i);
    for (const t of ['alertas', 'alertas_enviados', 'envios_alerta', 'envios_resumo']) {
      expect(sql).toContain(`alter table public.${t} enable row level security;`);
      expect(sql).toContain(`revoke all on table public.${t} from public, anon, authenticated;`);
      expect(sql).toContain(`grant select, insert, update, delete on table public.${t} to service_role;`);
    }
  });
  it('assinaturas antigas de buscar_editais e radar_contagens saem antes das novas', () => {
    for (const d of [
      'drop function public.buscar_editais(text, text[], text, int, numeric, int[], int, int, text, int, text[], text[], text[], text, text[], numeric, boolean);',
      'drop function public.radar_contagens(text[], text[], text[], text[], text[], numeric, numeric, int[], boolean, timestamptz);',
    ]) {
      expect(sql).toContain(d);
      expect(sql.indexOf(d)).toBeLessThan(sql.indexOf('create function public.buscar_editais('));
      expect(sql.indexOf(d)).toBeLessThan(sql.indexOf('create function public.radar_contagens('));
    }
  });
  it('buscar_editais = corpo da 0014 + p_sem_ids nas duas ordens (antes do total e da página)', () => {
    const c16 = corpo('create function public.buscar_editais(');
    const c14 = corpoDe(s14, 'create function public.buscar_editais(');
    expect(c16).toContain(`      cross join lateral public.acertos_busca(u.busca, u.itens_palavras, v_termos, v_tqs, v_frases, v_digitados, v_relacionados) a\n      ${SEM_IDS}\n      order by a.pontuacao desc`);
    expect(c16).toContain(`p_ibges, p_valor_max, p_so_me_epp) u\n        ${SEM_IDS}\n        order by`);
    const semNovos = c16
      .replace('p_so_me_epp boolean default null,\n  p_sem_ids text[] default null)', 'p_so_me_epp boolean default null)')
      .replace(`      ${SEM_IDS}\n`, '')
      .replace(`        ${SEM_IDS}\n`, '');
    expect(semNovos).toBe(c14);
  });
  it('radar_contagens = corpo da 0014 + p_sem_ids', () => {
    const c16 = corpo('create function public.radar_contagens(');
    const c14 = corpoDe(s14, 'create function public.radar_contagens(');
    const semNovos = c16
      .replace('p_desde timestamptz default null, p_sem_ids text[] default null)', 'p_desde timestamptz default null)')
      .replace(`  ${SEM_IDS}\n`, '');
    expect(semNovos).toBe(c14);
  });
  it('plano da conta: gratis ou pro (perfis.plano ou assinatura válida com o e-mail da conta; basic antigo = pro)', () => {
    const c = corpo('create function public.plano_da_conta(');
    expect(c).toContain("security definer set search_path = ''");
    expect(c).toContain('select p.plano from public.perfis p where p.id = p_user');
    expect(c).toContain('join public.assinaturas a on lower(trim(a.email)) = lower(trim(u.email))');
    expect(c).toContain("a.status <> 'estornada' and a.valido_ate > now()");
    expect(c).toContain("select case when bool_or(plano in ('pro', 'basic')) then 'pro' else 'gratis' end");
  });
  it('resumo semanal: preferência ligada por padrão, histórico próprio, só Pro com radar e uma vez por semana', () => {
    expect(sql).toContain('alter table public.perfis add column resumo_semanal boolean not null default true;');
    expect(sql).toContain("status       text not null check (status in ('enviado', 'sem_novidades', 'falhou')),");
    const contas = corpo('create function public.contas_para_resumo(');
    expect(contas).toContain("security definer set search_path = ''");
    expect(contas).toContain("where p.resumo_semanal and u.email is not null and public.plano_da_conta(r.user_id) = 'pro'");
    expect(contas).toContain("e.status = 'enviado' and e.iniciado_em > now() - interval '6 days'");
    expect(corpo('create function public.parar_resumo_semanal(')).toContain('update public.perfis set resumo_semanal = false where id = p_user returning true');
  });
  it('resumo do radar: as mesmas abertas do radar sem descartados; novas = publicação em 7 dias; prazo = conta de p_dias 7', () => {
    const c = corpo('create function public.resumo_do_radar(');
    expect(c).toContain('from public.abertas_unicas(v_tq, v_tq_excluir, p_ufs, p_valor_min, p_modalidades, null, null, null, null, p_ibges, p_valor_max, p_so_me_epp) u');
    expect(c).toContain('cross join lateral public.acertos_busca(u.busca, u.itens_palavras, v_termos, v_tqs, v_frases, v_digitados, v_relacionados) a');
    expect(c).toContain("s.status = 'descartado')");
    expect(c).toContain("v_semana timestamptz := now() - interval '7 days';");
    expect(c).toContain("(date_trunc('day', now() at time zone 'America/Sao_Paulo') + make_interval(days => 7 + 1)) at time zone 'America/Sao_Paulo'");
    expect(c).toContain("'valor_total', (select coalesce(sum(nullif(b.valor_estimado, 0)), 0) from base b)");
    for (const k of ['total', 'novas', 'prazo_proximo', 'com_valor', 'novos', 'encerrando', 'orgaos', 'cidades']) expect(c).toContain(`'${k}', `);
  });
  it('gravar_salvo: trava por conta, edital existe ao criar, limite fora dos descartados, descartados até 500', () => {
    const c = corpo('create function public.gravar_salvo(');
    expect(c).toContain("perform pg_advisory_xact_lock(hashtextextended('salvos:' || p_user::text, 0));");
    expect(c).toContain("return 'sem_edital';");
    expect(c).toContain("if p_status <> 'descartado' and (v_atual is null or v_atual = 'descartado') then");
    expect(c).toContain("s.status <> 'descartado';");
    expect(c).toContain('if v_usados >= 500 then');
    expect(c).toContain('on conflict (user_id, contratacao_id) do update set status = excluded.status, atualizado_em = now();');
  });
  it('alertas_para_envio: só ativos, e-mail atual e plano da conta na hora', () => {
    const c = corpo('create function public.alertas_para_envio(');
    expect(c).toContain("security definer set search_path = ''");
    expect(c).toContain('public.plano_da_conta(a.user_id)');
    expect(c).toContain('where a.ativo and u.email is not null');
  });
  it('editais do alerta: a mesma busca do radar, janela, sem repetir e sem descartados', () => {
    const c = corpo('create function public.editais_do_alerta(');
    const lista = corpo('create function public.buscar_editais(');
    const lateral = 'cross join lateral public.acertos_busca(u.busca, u.itens_palavras, v_termos, v_tqs, v_frases, v_digitados, v_relacionados) a';
    expect(c).toContain(lateral);
    expect(lista).toContain(lateral);
    expect(c).toContain('from public.abertas_unicas(v_tq, v_tq_excluir, p_ufs, p_valor_min, p_modalidades, null, null, null, null, p_ibges, p_valor_max, p_so_me_epp) u');
    // Folga de 15 min: itens que chegam logo depois de uma rodada não perdem o edital (a chave dupla evita repetir).
    expect(c).toContain("where greatest(u.sincronizada_em, u.atualizada_pncp_em) > p_desde - interval '15 minutes'");
    expect(c).toContain('not exists (select 1 from public.alertas_enviados e where e.alerta_id = p_alerta and e.contratacao_id = u.id)');
    expect(c).toContain("s.status = 'descartado')");
    expect(c).toContain('order by a.pontuacao desc, u.encerramento_em, u.id');
    expect(c).toContain('limit least(greatest(coalesce(p_limite, 20), 1), 50);');
  });
  it('registrar envio: histórico sempre; alertas_enviados e janela só quando enviado', () => {
    const c = corpo('create function public.registrar_envio_alerta(');
    expect(c).toContain('insert into public.envios_alerta');
    expect(c).toContain("if p_status = 'enviado' then");
    expect(c.indexOf("if p_status = 'enviado' then")).toBeLessThan(c.indexOf('insert into public.alertas_enviados'));
    expect(c).toContain('on conflict do nothing;');
    expect(c).toContain('set ultimo_envio_em = case when p_avancar then p_selecionado_em');
  });
  it('retenção: salvos seguram a contratação, descartados saem com ela, mantém o da 0015', () => {
    const c = corpo('create or replace function public.aplicar_retencao(');
    for (const l of [
      "delete from public.uso_diario where dia < (now() at time zone 'America/Sao_Paulo')::date;",
      "delete from public.checkouts where criado_em < now() - interval '30 days';",
      "delete from public.cakto_eventos where recebido_em < now() - interval '180 days';",
      "delete from public.envios_alerta where iniciado_em < now() - interval '180 days';",
      "delete from public.envios_resumo where iniciado_em < now() - interval '180 days';",
      "where s.contratacao_id = c.id and s.status = 'descartado'",
      "delete from public.salvos s where s.status = 'descartado' and not exists (select 1 from public.contratacoes c where c.id = s.contratacao_id);",
      'and not exists (select 1 from public.salvos s where s.contratacao_id = c.id)',
    ]) {
      expect(c).toContain(l);
    }
    expect(c.indexOf("s.status = 'descartado'")).toBeLessThan(c.indexOf('with apagadas as'));
    expect(c.trimEnd().endsWith('select count(*) from apagadas\n$$;')).toBe(true);
  });
  it('eventos: os 12 de antes (0014 + assinou) e os 5 da fase', () => {
    const tipos = (texto: string) => {
      const trecho = texto.slice(texto.indexOf('add constraint eventos_tipo_check'));
      return [...trecho.slice(0, trecho.indexOf(';')).matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
    };
    const depois = tipos(sql);
    for (const t of [...tipos(s14), 'assinou', ...TIPOS_EVENTO, ...TIPOS_EVENTO_SERVIDOR, ...TIPOS_EVENTO_CONTA, ...TIPOS_EVENTO_OPORTUNIDADES]) {
      expect(depois).toContain(t);
    }
    expect(depois).toHaveLength(17);
  });
  it('só o servidor executa (cada assinatura)', () => {
    for (const f of [
      'plano_da_conta(uuid)',
      'gravar_salvo(uuid, text, text, int)',
      'salvos_da_conta(uuid)',
      'alertas_para_envio()',
      'editais_do_alerta(uuid, timestamptz, text[], text[], text[], text[], text[], numeric, numeric, int[], boolean, int)',
      'registrar_envio_alerta(uuid, text, int, int, text, text, text[], timestamptz, boolean)',
      'contas_para_resumo()',
      'resumo_do_radar(uuid, text[], text[], text[], text[], text[], numeric, numeric, int[], boolean)',
      'parar_resumo_semanal(uuid)',
      'buscar_editais(text, text[], text, int, numeric, int[], int, int, text, int, text[], text[], text[], text, text[], numeric, boolean, text[])',
      'radar_contagens(text[], text[], text[], text[], text[], numeric, numeric, int[], boolean, timestamptz, text[])',
      'aplicar_retencao()',
    ]) {
      expect(sql).toContain(`revoke execute on function public.${f} from public, anon, authenticated;`);
      expect(sql).toContain(`grant execute on function public.${f} to service_role;`);
    }
  });
});

function corpoDe(texto: string, inicio: string): string {
  const t = texto.replace(/\r\n/g, '\n');
  const i = t.indexOf(inicio);
  if (i < 0) return '';
  const abre = t.indexOf('$$', i);
  return t.slice(i, t.indexOf('$$;', abre + 2) + 3);
}

describe('migração 0011 (busca, relevância e situação)', () => {
  const sql = ler('supabase/migrations/0011_busca_relevancia.sql');
  const corpo = (inicio: string) => {
    const c = corpoDe(sql, inicio);
    expect(c, inicio).not.toBe('');
    return c;
  };

  it('uma transação curta e o PostgREST relê as funções no fim', () => {
    expect(sql).toContain("set local lock_timeout = '10s';");
    expect(sql.trimEnd().endsWith("notify pgrst, 'reload schema';")).toBe(true);
  });
  it('as assinaturas antigas saem antes das novas (o site no ar segue chamando sem os parâmetros novos)', () => {
    const antigas = [
      'drop function public.buscar_editais(text, text[], text, int, numeric, int[], int, int, text, int);',
      'drop function public.mapa_editais(text, text[], int, numeric, int[], text, text, int);',
      'drop function public.abertas_unicas(text, text[], numeric, int[], text);',
    ];
    for (const d of antigas) {
      expect(sql).toContain(d);
      expect(sql.indexOf(d)).toBeLessThan(sql.indexOf('create function public.buscar_editais('));
    }
    const busca = corpo('create function public.buscar_editais(');
    for (const p of ["p_termos text[] default null", "p_relacionados text[] default null", "p_excluir text[] default null", "p_ordem text default null"]) {
      expect(busca).toContain(p);
    }
    expect(busca).toContain('situacao_id int, pontuacao int, termos_objeto text[], termos_itens text[], frase boolean)');
    const mapa = corpo('create function public.mapa_editais(');
    for (const p of ["p_termos text[] default null", "p_relacionados text[] default null", "p_excluir text[] default null"]) {
      expect(mapa).toContain(p);
    }
  });
  it('aberta num lugar só: prazo no futuro e situação fora de revogada e anulada', () => {
    expect(corpo('create function public.em_aberto(')).toContain(
      `select p_encerramento > now() and coalesce(p_situacao, 0) not in (${SITUACOES_FORA_DAS_ABERTAS.join(', ')})`,
    );
    expect(sql.split('> now()').length - 1).toBe(1);
  });
  it('todas as funções que listam ou contam abertas usam em_aberto', () => {
    for (const f of [
      'create or replace function public.abertas(',
      'create function public.abertas_unicas(',
      'create or replace function public.orgaos_abertos(',
      'create or replace function public.relacionados(',
    ]) {
      expect(corpo(f)).toContain('public.em_aberto(');
    }
    for (const f of ['create function public.buscar_editais(', 'create function public.mapa_editais(']) {
      expect(corpo(f)).toContain('public.abertas_unicas(');
      expect(corpo(f)).toContain('public.termos_da_busca(q, p_termos)');
    }
  });
  it('abertas, orgaos_abertos e relacionados: o corpo de antes, só com em_aberto no lugar do prazo', () => {
    const igual = (novo: string, antigo: string, aberta: string, prazo: string) =>
      expect(novo.replace('create or replace function', 'create function').replace(aberta, prazo)).toBe(
        antigo.replace('create or replace function', 'create function'),
      );
    igual(
      corpo('create or replace function public.abertas('),
      corpoDe(ler('supabase/migrations/0005_palavras_itens.sql'), 'create or replace function public.abertas('),
      'public.em_aberto(c.encerramento_em, c.situacao_id)',
      'c.encerramento_em > now()',
    );
    igual(
      corpo('create or replace function public.orgaos_abertos('),
      corpoDe(ler('supabase/migrations/0007_recursos_pro.sql'), 'create function public.orgaos_abertos('),
      'public.em_aberto(c.encerramento_em, c.situacao_id)',
      'c.encerramento_em > now()',
    );
    igual(
      corpo('create or replace function public.relacionados('),
      corpoDe(ler('supabase/migrations/0008_relacionados_leve.sql'), 'create or replace function public.relacionados('),
      'public.em_aberto(a.encerramento_em, a.situacao_id)',
      'a.encerramento_em > now()',
    );
  });
  it('excluídos tiram pelo objeto; termos acham no objeto ou nas palavras dos itens', () => {
    const unicas = corpo('create function public.abertas_unicas(');
    expect(unicas).toContain('(p_tq is null or c.busca @@ p_tq or c.itens_palavras @@ p_tq)');
    expect(unicas).toContain('(p_tq_excluir is null or not c.busca @@ p_tq_excluir)');
    expect(unicas).toContain('(c.link_origem is null), c.atualizada_pncp_em desc, c.id');
  });
  it('pesos da pontuação iguais aos do site (PESOS)', () => {
    const p = corpo('create function public.pontuacao_busca(');
    expect(p).toContain(`select least(${PESOS.teto},`);
    expect(p).toContain(`case when p_digitado_objeto then ${PESOS.digitadoObjeto} else 0 end`);
    expect(p).toContain(`case when p_digitado_itens then ${PESOS.digitadoItens} else 0 end`);
    expect(p).toContain(`case when p_relacionado_objeto then ${PESOS.relacionadoObjeto} else 0 end`);
    expect(p).toContain(`case when p_relacionado_itens then ${PESOS.relacionadoItens} else 0 end`);
    expect(p).toContain(`+ case when p_frase then ${PESOS.frase} else 0 end`);
    expect(p).toContain(`+ ${PESOS.porTermo} * least(${PESOS.termosExtras}, greatest(0, coalesce(p_distintos, 0) - 1)))`);
  });
  it('acertos: termos dos itens são os que não estão no objeto; frase só dos digitados', () => {
    const a = corpo('create function public.acertos_busca(');
    expect(a).toContain('filter (where not coalesce(p_busca @@ u.tq, false) and p_itens @@ u.tq)');
    expect(a).toContain('coalesce(bool_or(p_busca @@ u.fr), false) as frase');
    expect(corpo('create function public.buscar_editais(')).toContain(
      'case when t.n <= cardinality(v_digitados) then public.consulta_frase(t.termo) end',
    );
  });
  it('ordens iguais às do site; relevância ordena todas, as outras só a página', () => {
    const b = corpo('create function public.buscar_editais(');
    expect(b).toContain(`p_ordem in (${ORDENS.map((o) => `'${o.id}'`).join(', ')})`);
    expect(b).toContain('order by a.pontuacao desc, u.encerramento_em, u.id');
    expect(b).toContain("case when v_ordem = 'recentes' then u.publicada_em end desc nulls last");
    expect(b).toContain("case when v_ordem = 'maior_valor' then nullif(u.valor_estimado, 0) end desc nulls last");
    expect(b).toContain("case when v_ordem = 'menor_valor' then nullif(u.valor_estimado, 0) end asc nulls last");
    expect(b).toContain('set plan_cache_mode = force_custom_plan');
  });
  it('só o servidor executa (cada assinatura)', () => {
    for (const f of [
      'em_aberto(timestamptz, int)',
      'termos_da_busca(text, text[])',
      'consulta_termos(text[])',
      'consulta_frase(text)',
      'pontuacao_busca(boolean, boolean, boolean, boolean, boolean, int)',
      'acertos_busca(tsvector, tsvector, text[], tsquery[], tsquery[], text[], text[])',
      'abertas(text, text[], numeric)',
      'abertas_unicas(tsquery, tsquery, text[], numeric, int[], text, text, int, int)',
      'buscar_editais(text, text[], text, int, numeric, int[], int, int, text, int, text[], text[], text[], text)',
      'mapa_editais(text, text[], int, numeric, int[], text, text, int, text[], text[], text[])',
      'orgaos_abertos(text, int)',
      'relacionados(text, int)',
    ]) {
      expect(sql).toContain(`revoke execute on function public.${f} from public, anon, authenticated;`);
      expect(sql).toContain(`grant execute on function public.${f} to service_role;`);
    }
  });
});

describe('migração 0015 (pagamento pela Cakto)', () => {
  const sql = ler('supabase/migrations/0015_pagamento.sql');
  const tipos = (texto: string) => {
    const trecho = texto.slice(texto.indexOf('add constraint eventos_tipo_check'));
    return [...trecho.slice(0, trecho.indexOf(';')).matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
  };
  it('eventos.tipo ganha assinou sem perder nenhum tipo (inclusive os da Fase 3, 0014)', () => {
    const depois = tipos(sql);
    for (const t of [...TIPOS_EVENTO_CONTA, ...TIPOS_EVENTO, ...TIPOS_EVENTO_SERVIDOR]) {
      expect(depois).toContain(t);
    }
    expect(depois).toHaveLength(12);
  });
  it('tabelas só do servidor e retenção mantida', () => {
    for (const t of ['checkouts', 'assinaturas', 'assinatura_navegadores', 'cakto_eventos']) {
      expect(sql).toContain(`alter table public.${t} enable row level security;`);
    }
    expect(sql).toContain("where encerramento_em is null or encerramento_em < now() - interval '7 days'");
    expect(sql).toContain("delete from public.checkouts where criado_em < now() - interval '30 days';");
  });
});

describe('migração 0024 (efeito único do webhook da Cakto)', () => {
  const sql = ler('supabase/migrations/0024_cakto_efeito_unico.sql').replace(/\r\n/g, '\n');
  it('o histórico já processado não volta a ser aplicado', () => {
    expect(sql).toContain('update public.cakto_eventos set aplicado_em = recebido_em;');
  });
  it('trava por evento, confere o efeito gravado e só depois mexe na assinatura', () => {
    const trava = sql.indexOf("perform pg_advisory_xact_lock(hashtextextended('cakto:' || p_pedido || ':' || p_evento, 0));");
    const confere = sql.indexOf('if v_evento.efeito_em is not null then');
    const altera = sql.indexOf('insert into public.assinaturas');
    expect(trava).toBeGreaterThan(-1);
    expect(trava).toBeLessThan(confere);
    expect(confere).toBeLessThan(altera);
  });
  it('a marca do efeito fica na mesma função que aplica o efeito', () => {
    expect(sql).toContain('set efeito = p_efeito, assinatura = v_id, efeito_em = now()');
  });
  it('só o servidor executa', () => {
    const assinatura = 'aplicar_efeito_cakto(text, text, text, uuid, timestamptz, text, text, text, text, text)';
    expect(sql).toContain(`revoke execute on function public.${assinatura} from public, anon, authenticated;`);
    expect(sql).toContain(`grant execute on function public.${assinatura} to service_role;`);
  });
});

describe('migração 0018 (teto de alertas por conta)', () => {
  const sql = ler('supabase/migrations/0018_alertas_teto.sql').replace(/\r\n/g, '\n');
  it('trava por conta (advisory lock na transação) antes de contar', () => {
    expect(sql).toContain("set local lock_timeout = '10s';");
    expect(sql).toContain("perform pg_advisory_xact_lock(hashtext('alertas:' || new.user_id::text));");
    expect(sql.indexOf('pg_advisory_xact_lock')).toBeLessThan(sql.indexOf('select count(*)'));
    expect(sql).toContain('from public.alertas a where a.user_id = new.user_id');
  });
  it(`recusa a partir de ${LIMITES_CONTA.pro.alertas} (o teto do Pro) com a mensagem que o site reconhece`, () => {
    expect(sql).toContain(`if v_qtd >= ${LIMITES_CONTA.pro.alertas} then`);
    expect(sql).toContain(`raise exception '${ERRO_TETO_ALERTAS}' using errcode = 'P0001';`);
  });
  it('gatilho antes do insert em public.alertas; função security definer, search_path fixo, sem execute para o público', () => {
    expect(sql).toContain('create or replace function public.alertas_teto()');
    expect(sql).toContain("returns trigger language plpgsql security definer set search_path = '' as $$");
    expect(sql).toContain('before insert on public.alertas');
    expect(sql).toContain('for each row execute function public.alertas_teto();');
    expect(sql).toContain('revoke execute on function public.alertas_teto() from public, anon, authenticated;');
  });
  it('não mexe na 0016 (já aplicada)', () => {
    expect(sql).not.toMatch(/drop table|alter table public\.alertas/);
  });
});

describe('migração 0020 (palavra inteira na busca e parecidos pelo assunto)', () => {
  const sql = ler('supabase/migrations/0020_busca_precisa.sql').replace(/\r\n/g, '\n');
  it('palavra completa casa só pelo radical exato; sigla ou pedaço de palavra continua por prefixo', () => {
    expect(sql).toContain('create or replace function public.token_busca(p text)');
    expect(sql).toContain("when length(p) <= 3 or r.lexema is null or r.lexema = p then p || ':*'");
  });
  it('palavras cujo radical colide (publicidade/pública, areia/área, mesa/mês) viram expressões', () => {
    for (const p of ["when 'publicidade'", "when 'areia'", "when 'mesa'", "when 'colete'", "when 'calcado'", "when 'leite'"]) {
      expect(sql).toContain(p);
    }
    expect(sql).toContain('create or replace function public.consulta_ambigua(p text)');
  });
  it('expressão: em sequência no objeto ou todas as palavras nos itens (sem posição, peso D)', () => {
    expect(sql).toContain('create or replace function public.texto_expressao(p_tokens text[], p_itens boolean)');
    expect(sql).toContain("string_agg(case when t like '%:*' then t || 'D' else t || ':D' end, ' & ' order by n) || ')'");
  });
  it('consulta e consulta_frase usam o token novo (mesma assinatura, nada mais muda)', () => {
    expect(sql).toContain('create or replace function public.consulta(q text) returns tsquery');
    expect(sql).toContain('create or replace function public.consulta_frase(p_termo text)');
    expect(sql).not.toMatch(/w \|\| ':\*'|w\.p \|\| ':\*'/);
  });
  it('parecidos: sem o prefixo do portal, peso pela raridade, pelo menos 2 palavras em comum', () => {
    expect(sql).toContain('create or replace function public.relacionados(p_id text, p_limite int default 6)');
    expect(sql).toContain(String.raw`regexp_replace(coalesce(c.objeto, ''), '^\s*\[[^]]*\]\s*-?\s*', '')`);
    expect(sql).toContain('portal compras presente licitacao licitatorio');
    expect(sql).toContain('locacao instalacao manutencao');
    expect(sql).toContain('k.acertos >= least(2, o.qtd)');
    expect(sql).toContain('public.em_aberto(a.encerramento_em, a.situacao_id)');
  });
  it('só o servidor executa as funções novas', () => {
    for (const f of ['token_busca(text)', 'texto_expressao(text[], boolean)', 'consulta_ambigua(text)', 'relacionados(text, int)']) {
      expect(sql).toContain(`revoke execute on function public.${f} from public, anon, authenticated;`);
      expect(sql).toContain(`grant execute on function public.${f} to service_role;`);
    }
  });
});

describe('migração 0021 (painel do dono)', () => {
  const sql = ler('supabase/migrations/0021_painel_admin.sql').replace(/\r\n/g, '\n');
  const tipos = (texto: string) => {
    const trecho = texto.slice(texto.indexOf('add constraint eventos_tipo_check'));
    return [...trecho.slice(0, trecho.indexOf(';')).matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
  };
  it('eventos.tipo ganha pagina_vista sem perder nenhum tipo', () => {
    const antes = tipos(ler('supabase/migrations/0016_oportunidades_alertas.sql'));
    const depois = tipos(sql);
    for (const t of [...antes, ...TIPOS_EVENTO, ...TIPOS_EVENTO_NAVEGACAO, ...TIPOS_EVENTO_SERVIDOR, ...TIPOS_EVENTO_CONTA, ...TIPOS_EVENTO_OPORTUNIDADES]) {
      expect(depois).toContain(t);
    }
    expect(depois).toHaveLength(antes.length + 1);
  });
  it('página vista sai depois de 400 dias; os outros eventos ficam', () => {
    expect(sql).toContain("cron.schedule('retencao-eventos', '50 4 * * *'");
    expect(sql).toContain("delete from public.eventos where tipo = 'pagina_vista' and criado_em < now() - interval '400 days'");
  });
  it('o painel ignora os eventos internos e a origem conta só nas entradas', () => {
    expect(sql).toContain('where not interno and criado_em >= p_desde and criado_em < p_ate');
    expect(sql).toContain("entradas as (select detalhe from e where tipo = 'pagina_vista' and detalhe ? 'origem')");
    expect(sql).toContain("(criado_em at time zone 'America/Sao_Paulo')::date");
  });
  it('só o servidor executa', () => {
    expect(sql).toContain('revoke execute on function public.painel_admin(timestamptz, timestamptz) from public, anon, authenticated;');
    expect(sql).toContain('grant execute on function public.painel_admin(timestamptz, timestamptz) to service_role;');
  });
});

describe('migração 0022 (nota mínima do radar)', () => {
  const sql = ler('supabase/migrations/0022_radar_nota_minima.sql').replace(/\r\n/g, '\n');
  const corpo = (inicio: string) => {
    const c = corpoDe(sql, inicio);
    expect(c, inicio).not.toBe('');
    return c;
  };
  const NOTA = 'a.pontuacao >= public.nota_minima_radar()';

  it('uma transação curta e o PostgREST relê as funções no fim', () => {
    expect(sql).toContain("set local lock_timeout = '10s';");
    expect(sql.trimEnd().endsWith("notify pgrst, 'reload schema';")).toBe(true);
  });
  it('a nota do banco é a mesma do site (NOTA_MINIMA_RADAR)', () => {
    expect(corpo('create function public.nota_minima_radar()')).toContain(`select ${NOTA_MINIMA_RADAR}`);
  });
  it('buscar_editais ganha p_nota_minima (nulo = busca livre, sem corte) nas duas ordens', () => {
    const b = corpo('create function public.buscar_editais(');
    expect(b).toContain('p_sem_ids text[] default null, p_nota_minima int default null)');
    expect(b).toContain('and (p_nota_minima is null or a.pontuacao >= p_nota_minima)');
    expect(b).toContain('and (p_nota_minima is null or v_tq is null');
    expect(sql).toContain(
      'drop function public.buscar_editais(text, text[], text, int, numeric, int[], int, int, text, int, text[], text[], text[], text, text[], numeric, boolean, text[]);',
    );
  });
  it('contagens, alertas e resumo usam a mesma nota', () => {
    expect(corpo('create or replace function public.radar_contagens(')).toContain(NOTA);
    expect(corpo('create or replace function public.editais_do_alerta(')).toContain(NOTA);
    expect(corpo('create or replace function public.resumo_do_radar(')).toContain(NOTA);
  });
  it('alertas e resumo continuam sem os descartados e sem repetir edital', () => {
    const a = corpo('create or replace function public.editais_do_alerta(');
    expect(a).toContain('not exists (select 1 from public.alertas_enviados e where e.alerta_id = p_alerta and e.contratacao_id = u.id)');
    expect(a).toContain("s.status = 'descartado'");
    expect(corpo('create or replace function public.resumo_do_radar(')).toContain("s.status = 'descartado'");
  });
  it('só o servidor executa', () => {
    const sig = 'buscar_editais(text, text[], text, int, numeric, int[], int, int, text, int, text[], text[], text[], text, text[], numeric, boolean, text[], int)';
    for (const f of ['nota_minima_radar()', sig]) {
      expect(sql).toContain(`revoke execute on function public.${f} from public, anon, authenticated;`);
      expect(sql).toContain(`grant execute on function public.${f} to service_role;`);
    }
  });
});

describe('migração 0023 (SEO: modalidades e órgãos)', () => {
  const sql = ler('supabase/migrations/0023_seo_orgaos_modalidades.sql').replace(/\r\n/g, '\n');

  it('uma transação curta e o PostgREST relê as funções no fim', () => {
    expect(sql).toContain("set local lock_timeout = '10s';");
    expect(sql.trimEnd().endsWith("notify pgrst, 'reload schema';")).toBe(true);
  });
  it('as duas contagens usam a regra única de aberta e de duplicada (abertas_unicas)', () => {
    expect(corpoDe(sql, 'create function public.abertos_por_modalidade()')).toContain('from public.abertas_unicas(null, null) a');
    const o = corpoDe(sql, 'create function public.orgaos_abertos_lista()');
    expect(o).toContain('from public.abertas_unicas(null, null) a');
    expect(o).toContain("where nullif(trim(a.orgao_nome), '') is not null");
  });
  it('só o servidor executa', () => {
    for (const f of ['abertos_por_modalidade()', 'orgaos_abertos_lista()']) {
      expect(sql).toContain(`revoke execute on function public.${f} from public, anon, authenticated;`);
      expect(sql).toContain(`grant execute on function public.${f} to service_role;`);
    }
  });
});

describe('migração 0026 (filtros da lista e do mapa)', () => {
  const sql = ler('supabase/migrations/0026_filtros_lista_mapa.sql').replace(/\r\n/g, '\n');
  const BUSCA = 'buscar_editais(text, text[], text, int, numeric, int[], int, int, text, int, text[], text[], text[], text, text[], numeric, boolean, text[], int, int)';
  const MAPA = 'mapa_editais(text, text[], int, numeric, int[], text, text, int, text[], text[], text[], numeric, boolean, int)';
  const PUBLICADA = 'p_publicada_dias is null or u.publicada_em >= now() - make_interval(days => p_publicada_dias)';

  it('uma transação curta e o PostgREST relê as funções no fim', () => {
    expect(sql).toContain("set local lock_timeout = '10s';");
    expect(sql.trimEnd().endsWith("notify pgrst, 'reload schema';")).toBe(true);
  });
  it('troca as assinaturas que estão no ar (buscar_editais da 0022, mapa_editais da 0011)', () => {
    expect(sql).toContain(
      'drop function public.buscar_editais(text, text[], text, int, numeric, int[], int, int, text, int, text[], text[], text[], text, text[], numeric, boolean, text[], int);',
    );
    expect(sql).toContain('drop function public.mapa_editais(text, text[], int, numeric, int[], text, text, int, text[], text[], text[]);');
  });
  it('parâmetros novos no fim e com padrão nulo: o site anterior continua funcionando', () => {
    const b = corpoDe(sql, 'create function public.buscar_editais(');
    expect(b).toContain('p_sem_ids text[] default null, p_nota_minima int default null,\n  p_publicada_dias int default null)');
    const m = corpoDe(sql, 'create function public.mapa_editais(');
    expect(m).toContain('p_excluir text[] default null, p_valor_max numeric default null,');
    expect(m).toContain('p_so_me_epp boolean default null, p_publicada_dias int default null)');
  });
  it('a publicação filtra nas duas ordens da lista e no mapa, antes do total', () => {
    expect(corpoDe(sql, 'create function public.buscar_editais(').split(PUBLICADA)).toHaveLength(3);
    const m = corpoDe(sql, 'create function public.mapa_editais(');
    expect(m).toContain(`where ${PUBLICADA}`);
    expect(m).toContain('p_ibge, p_raio_km, p_dias, null, p_valor_max, p_so_me_epp) u');
  });
  it('só o servidor chama (service_role), como antes', () => {
    for (const f of [BUSCA, MAPA]) {
      expect(sql).toContain(`revoke execute on function public.${f} from public, anon, authenticated;`);
      expect(sql).toContain(`grant execute on function public.${f} to service_role;`);
    }
  });
});
