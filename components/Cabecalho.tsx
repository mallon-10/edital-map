'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { planoConhecido, publicarPlano, usePlano } from '@/lib/cliente/plano';
import { mostrarOferta, type PlanoDaPagina } from '@/lib/planos';
import { BOTAO_NEUTRO_PEQUENO, BOTAO_PRINCIPAL_PEQUENO, LARGURA_AMPLA } from './ui/estilos';
import { Logo } from './Logo';
import { FaixaOferta } from './FaixaOferta';
import { MenuConta } from './conta/MenuConta';

const ABA = 'relative flex h-full items-center px-3 text-sm font-medium transition-colors';

type Props = {
  /** Plano do visitante calculado no servidor (inicial, edital, licitações, planos, radar). Sem ele, pergunta a /api/plano uma vez. */
  plano?: PlanoDaPagina | null;
  /** A página convida ao Pro em outro lugar (a inicial, junto da pesquisa; o edital, no cartão de monitorar). */
  semOferta?: boolean;
};

/** Abas do computador. Guias acende também no glossário (a mesma área de conteúdo); Oportunidades, na página do edital. */
const ABAS: ReadonlyArray<{ href: string; nome: string; tambem?: string }> = [
  { href: '/', nome: 'Oportunidades', tambem: '/edital' },
  { href: '/radar', nome: 'Meu Radar' },
  { href: '/oportunidades', nome: 'Salvas' },
  { href: '/alertas', nome: 'Alertas' },
  { href: '/planos', nome: 'Planos' },
  { href: '/guias', nome: 'Guias', tambem: '/glossario' },
];

/**
 * Computador: logo, abas, conta e "Assinar Pro". Celular: logo, conta e "Assinar" (a navegação fica na barra de baixo). Embaixo,
 * a faixa da oferta (alertas por e-mail) para quem não é Pro nem o dono, menos onde a página já faz o convite.
 */
export function Cabecalho({ plano, semOferta = false }: Props) {
  const caminho = usePathname() ?? '/';
  const daLoja = usePlano();
  useEffect(() => {
    if (plano) {
      publicarPlano(plano);
      return;
    }
    if (planoConhecido()) return;
    let cancelado = false;
    fetch('/api/plano', { cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<PlanoDaPagina>) : null))
      .then((p) => {
        if (p && !cancelado) publicarPlano(p);
      })
      .catch(() => undefined);
    return () => {
      cancelado = true;
    };
  }, [plano]);
  // Plano pago (não o dono): "Minha assinatura" no lugar de "Assinar Pro". O do servidor vale primeiro.
  const p = plano ?? daLoja;
  const pago = Boolean(p && !p.dono && (p.plano === 'basic' || p.plano === 'pro'));
  const em = (href: string) => caminho === href || (href !== '/' && caminho.startsWith(href + '/'));
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className={`${LARGURA_AMPLA} flex h-14 items-center gap-2 lg:h-16 lg:gap-6`}>
          <Link href="/" prefetch={false} aria-label="Edital Map, página inicial" className="shrink-0">
            <Logo />
          </Link>
          <nav aria-label="Principal" className="hidden h-full items-center lg:flex">
            {ABAS.map((a) => {
              const ativa = em(a.href) || Boolean(a.tambem && em(a.tambem));
              return (
                <Link
                  key={a.href}
                  href={a.href}
                  prefetch={false}
                  aria-current={ativa ? 'page' : undefined}
                  className={`${ABA} ${ativa ? 'text-ink after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:bg-pin' : 'text-ink-muted hover:text-ink'}`}
                >
                  {a.nome}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto flex min-w-0 items-center gap-2">
            <MenuConta />
            {pago ? (
              <Link href="/assinatura" prefetch={false} className={`${BOTAO_NEUTRO_PEQUENO} max-lg:hidden`}>
                Minha assinatura
              </Link>
            ) : (
              <Link href="/planos" prefetch={false} className={BOTAO_PRINCIPAL_PEQUENO}>
                <span className="lg:hidden">Assinar</span>
                <span className="hidden lg:inline">Assinar Pro</span>
              </Link>
            )}
          </div>
        </div>
      </header>
      {!semOferta && mostrarOferta(p, caminho) ? (
        <FaixaOferta />
      ) : null}
    </>
  );
}
