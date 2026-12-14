'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { ehCheckout } from '@/lib/checkout';
import { usePlano } from '@/lib/cliente/plano';
import { lerUltimaBusca } from '@/lib/cliente/volta';
import { ehPaginaVsl } from '@/lib/cursoLicitacao';
import { IconeCartao, IconeRadar, IconeSalvar, IconeSino, Lupa } from './inicio/Icones';

export type ItemBarra = 'buscar' | 'radar' | 'salvas' | 'alertas' | 'planos';

const ITEM = 'flex h-[60px] min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium';
const ICONE = 'size-[22px]';

/** Item aceso pelo endereço (a página do edital conta como busca: foi de lá que a pessoa veio). */
export function itemDaBarra(caminho: string): ItemBarra | null {
  if (caminho === '/' || caminho.startsWith('/edital/')) return 'buscar';
  if (caminho.startsWith('/radar')) return 'radar';
  if (caminho.startsWith('/oportunidades')) return 'salvas';
  if (caminho.startsWith('/alertas')) return 'alertas';
  if (caminho.startsWith('/planos') || caminho.startsWith('/assinatura')) return 'planos';
  return null;
}

/** Barra fixa do celular (abaixo de lg): Buscar · Radar · Salvas · Alertas · Planos, com toque de 60 px e a área segura do iPhone. */
export function BarraCelular({ ativo, naInicial = false, assinante = false }: { ativo: ItemBarra | null; naInicial?: boolean; assinante?: boolean }) {
  // Fora da página inicial, Buscar volta para a última busca feita (guardada por ela). Nela, leva ao campo, no topo.
  const [busca, setBusca] = useState('/');
  useEffect(() => setBusca(lerUltimaBusca()), []);
  const estilo = (i: ItemBarra) => `${ITEM} ${ativo === i ? 'text-ink' : 'text-ink-muted'}`;
  const atual = (i: ItemBarra) => (ativo === i ? 'page' : undefined);
  const link = (i: ItemBarra, href: string, icone: ReactNode, rotulo: ReactNode) => (
    // Sem pré-carregamento: as páginas consultam o banco e a sessão na hora.
    <Link href={href} prefetch={false} aria-current={atual(i)} className={estilo(i)}>
      {icone}
      {rotulo}
    </Link>
  );

  return (
    <nav aria-label="Navegação" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-raised pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] lg:hidden">
      {naInicial ? (
        <button
          type="button"
          aria-current={atual('buscar')}
          onClick={() => {
            window.scrollTo({ top: 0 });
            document.getElementById('q')?.focus({ preventScroll: true });
          }}
          className={estilo('buscar')}
        >
          <Lupa className={ICONE} />
          <span>Buscar</span>
        </button>
      ) : (
        link('buscar', busca, <Lupa className={ICONE} />, <span>Buscar</span>)
      )}
      {link('radar', '/radar', <IconeRadar className={ICONE} />, <span>Radar</span>)}
      {link('salvas', '/oportunidades', <IconeSalvar className={ICONE} />, <span>Salvas</span>)}
      {link('alertas', '/alertas', <IconeSino className={ICONE} />, <span>Alertas</span>)}
      {assinante
        ? link('planos', '/assinatura', <IconeCartao className={ICONE} />, <span>Assinatura</span>)
        : link('planos', '/planos', <IconeCartao className={ICONE} />, <span>Planos</span>)}
    </nav>
  );
}

/** Barra de todas as páginas, menos o checkout e a página do curso. */
export function BarraCelularGlobal() {
  const caminho = usePathname() ?? '/';
  const p = usePlano();
  if (ehCheckout(caminho) || ehPaginaVsl(caminho)) return null;
  const assinante = Boolean(p && !p.dono && (p.plano === 'basic' || p.plano === 'pro'));
  return <BarraCelular ativo={itemDaBarra(caminho)} naInicial={caminho === '/'} assinante={assinante} />;
}
