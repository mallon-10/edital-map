'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { rastrear } from '@/lib/cliente/rastrear';
import { useAoVer } from '@/lib/cliente/aoVer';
import { CHAVE_OFERTA_FECHADA, ofertaFechada } from '@/lib/inicio';
import { OFERTA } from '@/lib/planos';
import { IconeFechar } from './inicio/Icones';
import { LARGURA_AMPLA, LINK } from './ui/estilos';

/**
 * Faixa da oferta do Pro (receber as licitações certas por e-mail), para quem não é Pro: uma linha discreta embaixo do
 * cabeçalho. O X esconde a faixa por uns dias (lib/inicio.ts), só neste navegador. Quem decide se aparece é `mostrarOferta`
 * (lib/planos.ts).
 */
export function FaixaOferta() {
  const [fechada, setFechada] = useState(false);
  // Aparece em muitas páginas: conta só no GA4, sem uma linha no banco por página vista.
  const cartao = useAoVer<HTMLElement>(() => rastrear('pro_offer_viewed', { origem: 'faixa' }, { soGa: true }));
  useEffect(() => {
    try {
      if (ofertaFechada(localStorage.getItem(CHAVE_OFERTA_FECHADA), new Date())) setFechada(true);
    } catch {
      // sem armazenamento (janela privada, bloqueio): o cartão continua
    }
  }, []);
  if (fechada) return null;

  function fechar() {
    setFechada(true);
    try {
      localStorage.setItem(CHAVE_OFERTA_FECHADA, String(Date.now()));
    } catch {
      // fecha só agora
    }
  }

  return (
    <aside ref={cartao} aria-label="Alertas por e-mail" className="border-b border-line bg-raised">
      <div className={`${LARGURA_AMPLA} flex items-center gap-3 py-2 text-sm`}>
        <p className="min-w-0 flex-1 leading-snug">
          <span className="font-semibold">{OFERTA.texto}</span> <span className="text-ink-muted max-lg:hidden">{OFERTA.apoio}</span>
        </p>
        <Link
          href={OFERTA.href}
          prefetch={false}
          onClick={() => rastrear('pro_cta_clicked', { origem: 'faixa' }, { soGa: true })}
          className={`${LINK} inline-flex min-h-10 shrink-0 items-center`}
        >
          {OFERTA.cta}
        </Link>
        <button type="button" onClick={fechar} aria-label="Fechar a oferta" className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-sm text-ink-muted hover:bg-sunken hover:text-ink">
          <IconeFechar className="size-4" />
        </button>
      </div>
    </aside>
  );
}
