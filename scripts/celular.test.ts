import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { itemDaBarra } from '../components/BarraCelular';
import { ALTURA_GAVETA_RECOLHIDA } from '../components/GavetaCelular';

const ler = (caminho: string) => readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8');

/** Aberturas de `<Link ...>` até o `>` que fecha a tag fora de chaves (o `>` de `() => x` dentro de `{}` não fecha). */
function aberturasDeLink(texto: string): string[] {
  const achadas: string[] = [];
  const inicio = /<Link[\s>]/g;
  for (let m = inicio.exec(texto); m; m = inicio.exec(texto)) {
    let profundidade = 0;
    let fim = m.index + 5;
    for (; fim < texto.length; fim++) {
      const c = texto[fim];
      if (c === '{') profundidade++;
      else if (c === '}') profundidade--;
      else if (c === '>' && profundidade === 0) break;
    }
    achadas.push(texto.slice(m.index, fim + 1));
  }
  return achadas;
}

describe('celular', () => {
  it('a gaveta saiu, mas a constante que o Mapa importa continua (e não reserva espaço)', () => {
    expect(ALTURA_GAVETA_RECOLHIDA).toBe(0);
    expect(ler('components/GavetaCelular.tsx')).not.toContain('export function GavetaCelular');
    expect(ler('components/Explorador.tsx')).not.toContain('GavetaCelular');
    // O Mapa é redesenhado em outra sessão: se ainda usar a constante, ela vem daqui.
    const mapa = ler('components/Mapa.tsx');
    if (mapa.includes('ALTURA_GAVETA_RECOLHIDA')) expect(mapa).toContain("from './GavetaCelular'");
  });

  it('barra de baixo: 60 px + área segura do iPhone, só abaixo de lg', () => {
    const css = ler('app/globals.css');
    expect(css).toContain('--altura-barra: calc(60px + env(safe-area-inset-bottom));');
    expect(css).toContain('@media (min-width: 1024px)');
    expect(css).toContain('--altura-barra: 0px;');
    expect(css).toContain('padding-bottom: var(--altura-barra);');
    const layout = ler('app/layout.tsx');
    expect(layout).toContain("viewportFit: 'cover'");
    expect(layout).toContain('<BarraCelularGlobal />');
  });

  it('barra com Buscar · Radar · Salvas · Alertas · Planos, nessa ordem, e área de toque de 60 px', () => {
    const barra = ler('components/BarraCelular.tsx');
    const posicoes = ['>Buscar<', '>Radar<', '>Salvas<', '>Alertas<', '>Planos<'].map((t) => barra.lastIndexOf(t));
    expect(posicoes.every((p) => p > -1)).toBe(true);
    expect([...posicoes].sort((a, b) => a - b)).toEqual(posicoes);
    expect(barra).toContain('h-[60px]');
    expect(barra).toContain('lg:hidden');
  });
  it('o item aceso acompanha a página; quem assina vê Assinatura no lugar de Planos', () => {
    expect(itemDaBarra('/')).toBe('buscar');
    expect(itemDaBarra('/edital/x-2026-1')).toBe('buscar');
    expect(itemDaBarra('/radar/editar')).toBe('radar');
    expect(itemDaBarra('/oportunidades')).toBe('salvas');
    expect(itemDaBarra('/alertas/novo')).toBe('alertas');
    expect(itemDaBarra('/planos')).toBe('planos');
    expect(itemDaBarra('/guias')).toBeNull();
    expect(ler('components/BarraCelular.tsx')).toContain("link('planos', '/assinatura'");
  });

  it('links da barra não pré-carregam (o pré-carregamento contaria a busca)', () => {
    const links = aberturasDeLink(ler('components/BarraCelular.tsx'));
    expect(links.length).toBeGreaterThan(0);
    for (const a of links) expect(a).toContain('prefetch={false}');
  });

  it('página inicial: quem rola é a página; a lista vem primeiro no celular e o mapa é uma tela à parte', () => {
    const pagina = ler('app/page.tsx');
    expect(pagina).not.toMatch(/h-dvh/);
    const explorador = ler('components/Explorador.tsx');
    // Lado a lado, o mapa só existe no computador e fica preso enquanto a lista rola.
    expect(explorador).toMatch(/'sticky top-\[68px\] hidden [^']*\blg:block'/);
    // O mapa (biblioteca e fundo) só é baixado onde aparece.
    expect(explorador).toContain("const mostrarMapa = celular !== null && (soMapa || (vista === 'combinada' && !celular));");
    expect(explorador).toContain('{mostrarMapa ? (');
    const lista = explorador.match(/<section\s+aria-label="Lista de editais"[^>]*>/)?.[0] ?? '';
    expect(lista).not.toBe('');
    expect(lista).not.toMatch(/\b(fixed|absolute)\b/);
    expect(ler('components/inicio/ColunaLista.tsx')).not.toContain('overflow-y-auto');
  });
  it('celular: um botão troca entre lista e mapa, acima da barra de navegação', () => {
    const explorador = ler('components/Explorador.tsx');
    expect(explorador).toContain("onClick={() => mudarVista(soMapa ? 'combinada' : 'mapa')}");
    expect(explorador).toMatch(/fixed bottom-\[calc\(var\(--altura-barra\)\+14px\)\][^"]*\bh-11\b[^"]*\blg:hidden\b/);
  });

  it('celular: campo, "Filtros (n)" e os outros filtros numa folha que sobe de baixo', () => {
    const barra = ler('components/inicio/BarraFiltros.tsx');
    expect(barra).toContain('Filtros (${n})');
    expect(ler('components/Explorador.tsx')).toMatch(/lg:hidden">\s*<FiltrosRapidos/);
    expect(ler('components/Explorador.tsx')).toMatch(/hidden min-w-0 flex-1 lg:flex">\s*<BarraFiltros/);
    const folha = ler('components/inicio/FolhaFiltros.tsx');
    expect(folha).toContain('Limpar filtros');
    expect(folha).toContain('/api/contagem?');
  });

  it('fora da inicial, Buscar volta para a última busca', () => {
    const barra = ler('components/BarraCelular.tsx');
    expect(barra).toContain('setBusca(lerUltimaBusca())');
    expect(barra).toContain("link('buscar', busca");
  });

  it('toque de 44 px nos filtros do celular (o computador fica compacto)', () => {
    expect(ler('components/inicio/estilos.ts')).toMatch(/grande \? 'h-11' : 'h-9'/);
    const barra = ler('components/inicio/BarraFiltros.tsx');
    const rapidos = barra.slice(barra.indexOf('export function FiltrosRapidos'));
    expect(rapidos.match(/className=\{chip\(/g)?.length).toBe(4);
    expect(rapidos.match(/className=\{chip\([^}]*, true\)\}/g)?.length).toBe(4);
  });

  it('página do edital no celular: "Abrir edital oficial" fixo acima da barra de navegação', () => {
    const pagina = ler('app/edital/[slug]/page.tsx');
    expect(pagina).toContain('bottom-[var(--altura-barra)]');
    expect(pagina).toContain('variante="barra"');
  });
  it('card: clicar, tocar ou Enter abre o edital em todas as larguras; o mouse por cima acende o ponto no mapa', () => {
    const card = ler('components/edital/CardEdital.tsx');
    expect(card).toContain('href={`/edital/${e.slug}`}');
    expect(card).toContain('onMouseEnter={aoSelecionar}');
    expect(card).not.toContain('preventDefault');
  });

  it('margens seguras laterais (iPhone deitado): corpo e barras fixas respeitam esquerda e direita', () => {
    const css = ler('app/globals.css');
    expect(css).toContain('padding-left: env(safe-area-inset-left);');
    expect(css).toContain('padding-right: env(safe-area-inset-right);');
    expect(ler('components/BarraCelular.tsx')).toContain('pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]');
    expect(ler('app/edital/[slug]/page.tsx')).toContain('pl-[calc(16px+env(safe-area-inset-left))] pr-[calc(16px+env(safe-area-inset-right))]');
  });

  it('cabeçalho dos resultados quebra linha em vez de cortar os botões (coluna estreita, zoom alto)', () => {
    expect(ler('components/inicio/CabecalhoResultados.tsx')).toContain('flex flex-wrap items-end justify-between');
  });

  it('vista, página e ordem só entram no endereço por trocarEndereco', () => {
    for (const f of ['components/Explorador.tsx', 'components/inicio/ColunaLista.tsx', 'components/inicio/CabecalhoResultados.tsx', 'components/inicio/Paginacao.tsx']) {
      expect(ler(f)).not.toContain('history.replaceState');
      expect(ler(f)).not.toContain('history.pushState');
    }
    expect(ler('components/Explorador.tsx')).toContain('trocarEndereco(urlDaBusca(f, estadoAtual.current))');
  });

  it('abrir o mapa pede de novo os pontos que falharam; trocar a vista não busca a lista', () => {
    const explorador = ler('components/Explorador.tsx');
    const mudar = explorador.slice(explorador.indexOf('function mudarVista('), explorador.indexOf('function aplicar('));
    expect(mudar).toContain("if (v !== 'lista' && erroMapa !== null) void carregarMapa(filtrosDoMapa.current);");
    expect(mudar).not.toMatch(/carregarLista|registrar/);
  });
});
