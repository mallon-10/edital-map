import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const ler = (caminho: string) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');

describe('página do edital', () => {
  const pagina = ler('app/edital/[slug]/page.tsx');
  it('sem limite do dia nem cadeado: nada de contar o edital, cartão dos planos ou link oficial bloqueado', () => {
    expect(pagina).not.toMatch(/decidirEdital|CartaoLimite|usoDoDia|bloqueado=|maisNoPro|PARECIDOS_GRATIS/);
    expect(pagina).toContain('<BotaoEditalOficial href={linkOficial(e)} slug={e.slug} />');
    expect(pagina).toContain('variante="barra"');
  });
  it('cabeçalho com situação e ações, depois o resumo executivo, a linha do tempo e as abas', () => {
    const corpo = pagina.slice(pagina.indexOf('  return ('));
    const resumo = corpo.indexOf('aria-label="Resumo do edital"');
    expect(resumo).toBeGreaterThan(-1);
    expect(pagina).toContain('avisoSituacao(e.situacao_id)');
    expect(corpo.indexOf('<EtiquetaSituacao')).toBeLessThan(resumo);
    expect(corpo.indexOf('<BotaoCompartilhar')).toBeLessThan(resumo);
    expect(corpo.indexOf('<LinhaTempo')).toBeGreaterThan(resumo);
    expect(corpo.indexOf('<AbasEdital')).toBeGreaterThan(corpo.indexOf('<LinhaTempo'));
  });
  it('abas com tudo o que o PNCP publica: itens, requisitos, documentos e informações completas', () => {
    for (const id of ["'visao-geral'", "'itens'", "'requisitos'", "'documentos'", "'completo'"]) expect(pagina).toContain(`id: ${id}`);
    expect(pagina).toContain('<ResumoOportunidade');
    expect(pagina).toContain('<ItensDoEdital');
    expect(pagina).toContain('<DocumentosDoPncp');
    expect(pagina).toContain('<InformacoesCompletas');
    // Requisitos: o padrão da lei, nunca uma lista inventada nem a decisão de quem pode participar.
    expect(pagina).toContain('não a lista deste edital');
    expect(pagina).not.toMatch(/sua empresa (pode|está apta)/i);
  });
});
