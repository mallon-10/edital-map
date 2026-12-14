import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CartaoAssessoria } from '@/components/edital/CartaoAssessoria';
import { CartaoMonitorar } from '@/components/edital/CartaoMonitorar';
import { ColunaLista } from '@/components/inicio/ColunaLista';
import { CabecalhoResultados } from '@/components/inicio/CabecalhoResultados';
import { CartaoOfertaBusca } from '@/components/inicio/OfertaBusca';
import { ofertaDaBusca } from './ofertaBusca';
import type { FiltrosTela } from './tipos';

const VAZIO: FiltrosTela = { q: '', uf: '', cidade: null, valorMin: null, modalidades: [], dias: null, valorMax: null, soMeEpp: false, publicadaHa: null, orgao: null, raio: null };
const limpo = (h: string) => h.replace(/<!-- -->/g, '');
const ler = (caminho: string) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');
const nada = () => undefined;

function lista(extra: object) {
  const props = {
    resultado: { total: 0, editais: [] }, agora: new Date(), filtros: VAZIO, carregandoLista: false, erro: null, erroExportar: null, carregandoMais: false, erroMais: null,
    aoSelecionar: nada, aoCarregarMais: nada, aoRecomecar: nada, aoAplicar: nada, ...extra,
  };
  return limpo(renderToStaticMarkup(createElement(ColunaLista, props as never)));
}

function cabecalho(extra: object) {
  const props = {
    titulo: 'Uniformes no Brasil', principal: true, total: 286, carregando: false, valor: null, atualizadoEm: '2026-12-14T09:00:00Z', agora: new Date('2026-12-14T12:00:00Z'),
    ordem: 'relevancia', temTermo: true, aoMudarOrdem: nada, parametrosBusca: 'q=uniforme', aoErroExportar: nada, exportarLimitado: false, hrefAlerta: '/alertas/novo', ...extra,
  };
  return limpo(renderToStaticMarkup(createElement(CabecalhoResultados, props as never)));
}

describe('resposta da busca', () => {
  it('enquanto busca: diz que está buscando e mostra cartões animados no lugar da lista', () => {
    const topo = cabecalho({ carregando: true });
    expect(topo).toContain('Buscando editais…');
    expect(topo).toContain('motion-reduce:animate-none');
    expect(topo).not.toContain('286');
    const html = lista({ carregandoLista: true });
    expect(html.match(/data-esqueleto/g)?.length).toBeGreaterThanOrEqual(3);
    expect(html).toContain('animate-pulse');
    expect(html).toContain('motion-reduce:animate-none');
  });
  it('terminou: confirma com o assunto e a contagem, anunciada ao leitor de tela, com animação de entrada', () => {
    const html = cabecalho({ valor: 'R$ 12,40 mi' });
    expect(html).toMatch(/<h1[^>]*>Uniformes no Brasil<\/h1>/);
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('286</strong> editais abertos');
    expect(html.replace(/<[^>]+>/g, '')).toContain('R$ 12,40 mi em valores estimados');
    expect(html).toContain('animate-entrar');
    expect(lista({ resultado: { total: 286, editais: [] } })).not.toContain('data-esqueleto');
  });
  it('singular, sem valor informado e zero: nunca "R$ 0"', () => {
    expect(cabecalho({ total: 1 })).toContain('1</strong> edital aberto<');
    expect(cabecalho({ total: 0, valor: 'R$ 1 mil' })).not.toContain('valores estimados');
    expect(cabecalho({})).not.toContain('R$');
  });
  it('a data da atualização é a do banco; sem ela, não aparece', () => {
    expect(cabecalho({})).toContain('há 3 h');
    expect(cabecalho({})).toContain('title="14/12/2026, 06h"');
    expect(cabecalho({ atualizadoEm: null })).not.toContain('atualizados');
  });
  it('a oferta vem antes dos editais', () => {
    const html = lista({ oferta: createElement('p', null, 'OFERTA'), resultado: { total: 5, editais: [] } });
    expect(html.indexOf('OFERTA')).toBeGreaterThan(-1);
    expect(html.indexOf('OFERTA')).toBeLessThan(html.indexOf('Esta página não tem editais'));
  });
  it('quem busca é levado aos resultados: campo, exemplo, CNPJ e folha de filtros voltam ao topo', () => {
    const e = ler('components/Explorador.tsx');
    expect(e.match(/aoTopo: true/g)?.length).toBeGreaterThanOrEqual(4);
    expect(e).toContain('oferta={');
  });
  it('a rolagem espera a tela se reorganizar: a abertura sai do topo na mesma hora e mudaria o destino', () => {
    const e = ler('components/Explorador.tsx');
    const efeito = e.slice(e.indexOf('const destino = rolarDepois.current;'));
    expect(efeito.slice(0, 600)).toContain('scrollIntoView');
    const aplicar = e.slice(e.indexOf('function aplicar('), e.indexOf('function escolherCidade'));
    expect(aplicar).toContain("rolarDepois.current = opcoes.aoTopo ? 'topo' : 'resultados'");
    expect(aplicar).not.toMatch(/scrollIntoView|scrollTo/);
    expect(e.indexOf('oferta={')).toBeGreaterThan(e.indexOf('<ColunaLista'));
  });
  it('a lupa vira um giro enquanto busca, parada com movimento reduzido', () => {
    const b = ler('components/inicio/BuscaPrincipal.tsx');
    expect(b).toContain('IconeGiro');
    expect(b).toContain('motion-reduce:animate-none');
  });
  it('a animação de entrada existe no tema', () => {
    const g = ler('app/globals.css');
    expect(g).toContain('--animate-entrar');
    expect(g).toContain('@keyframes entrar');
  });
});

describe('convite do Pro depois da busca', () => {
  const oferta = ofertaDaBusca({ ...VAZIO, q: 'uniforme' }, 281)!;
  const html = limpo(renderToStaticMarkup(createElement(CartaoOfertaBusca, { oferta, segmento: 'uniforme', total: 281, aoFechar: nada })));
  it('uma linha discreta no fluxo da página, com o benefício, o preço e a rotina de verdade', () => {
    expect(html).toContain('Receba automaticamente novas oportunidades para esta pesquisa.');
    expect(html).toContain('todo dia às 7h');
    expect(html).toContain('R$ 37,90/mês');
    expect(html).toContain('animate-entrar');
    expect(html).not.toMatch(/\bfixed\b|role="dialog"/);
  });
  it('uma chamada só, que leva ao alerta com os filtros da busca; para sair fica o X de 44 px', () => {
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('Criar alerta');
    expect(html).toContain('href="/alertas/novo?q=uniforme"');
    expect(html).toMatch(/aria-label="Fechar a oferta"[^>]*size-11/);
  });
});

describe('cartões do edital', () => {
  const assessoria = limpo(renderToStaticMarkup(createElement(CartaoAssessoria, { href: '/assessoria?edital=x', edital: 'x', id: 'b' })));
  it('assessoria curta, com preço, sem lista de itens', () => {
    expect(assessoria).toContain('Quero orientação para este edital');
    expect(assessoria).toContain('a partir de R$ 197');
    expect(assessoria).not.toContain('<ul');
  });
  it('monitorar em destaque para quem não assina; sem venda para o Pro', () => {
    const gratis = limpo(renderToStaticMarkup(createElement(CartaoMonitorar, { href: '/alertas/novo', segmento: null, preco: 'R$ 37,90/mês' })));
    const pro = limpo(renderToStaticMarkup(createElement(CartaoMonitorar, { href: '/alertas/novo', segmento: null, preco: null })));
    expect(gratis).toContain('bg-ink');
    expect(gratis).toContain('R$ 37,90/mês');
    expect(pro).not.toContain('bg-ink');
    expect(pro).not.toContain('R$');
  });
  it('o botão verde forte volta, só no celular: ali as ofertas ficam fora da primeira tela', () => {
    const c = ler('components/edital/CartaoAssessoria.tsx');
    const botao = c.slice(c.indexOf('export function BotaoAssessoria'), c.indexOf('/** Oferta da assessoria'));
    expect(botao).toContain('bg-mata ');
    expect(botao).toContain('lg:hidden');
  });
});
