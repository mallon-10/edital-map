'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { IconeCheck, IconeEmail } from '@/components/inicio/Icones';
import { registrar } from '@/lib/cliente/registrar';
import { rastrear } from '@/lib/cliente/rastrear';
import { ITENS_GRATIS, ITENS_PRO, jaEPro, precoNaPagina, PUBLICO_PLANOS, type EstadoPlanos } from '@/lib/paginaPlanos';
import { AVISO_PLANOS, PLANOS } from '@/lib/planos';
import { AlternadorPeriodo } from './AlternadorPeriodo';
import { BotaoAssinar } from './BotaoAssinar';
import { H2, MONO, PILULA_LINHA, QUADRADO, TOM } from './estilos';
import { usePeriodo } from './Periodo';

const [GRATIS, PRO] = PLANOS;
const LISTA = 'm-0 flex list-none flex-col gap-[11px] border-t p-0 pt-[18px] text-[15px]';
const ITEM = 'grid grid-cols-[20px_1fr] items-start gap-2.5';

/** Preço do cartão; `escuro` no cartão azul-escuro do Pro (textos claros). */
function Preco({ plano, escuro = false }: { plano: typeof GRATIS; escuro?: boolean }) {
  const { periodo } = usePeriodo();
  const p = precoNaPagina(plano, periodo);
  const apagado = escuro ? 'text-surface/70' : 'text-ink-muted';
  return (
    <div aria-live={plano.id === 'pro' ? 'polite' : undefined}>
      <p className="flex flex-wrap items-baseline gap-1.5">
        <span className="text-[44px] font-bold leading-none tracking-[-0.03em] tabular-nums lg:text-[52px]">{p.valor}</span>
        <span className={`text-[16px] font-medium ${apagado}`}>{p.sufixo}</span>
      </p>
      {p.equivale ? <p className={`mt-2 text-[17px] font-semibold ${escuro ? 'text-[#7fdcb6]' : 'text-mata'}`}>{p.equivale}</p> : null}
      <p className={`mt-1 text-[13.5px] ${apagado}`}>{p.nota}</p>
    </div>
  );
}

/**
 * Preços (#precos): alternador Mensal | Anual e os dois cartões. Grátis discreto (contorno); Pro com contorno
 * azul-marinho e "Recomendado" (âncora #pro). A seção avisa a medição uma vez quando entra na tela (viu_precos).
 */
export function SecaoPrecos({ pagamento, atual }: EstadoPlanos) {
  const secao = useRef<HTMLElement>(null);
  const pro = jaEPro(atual);

  useEffect(() => {
    const el = secao.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      (entradas) => {
        if (!entradas.some((e) => e.isIntersecting)) return;
        registrar('usou_recurso', { recurso: 'viu_precos' });
        rastrear('pro_offer_viewed', { origem: 'planos' }, { soGa: true });
        obs.disconnect();
      },
      { threshold: 0.3 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <section id="precos" ref={secao} aria-labelledby="titulo-precos" className="scroll-mt-4">
      <div className="mb-[18px] flex flex-col items-center gap-2 text-center">
        <p className={MONO}>Preços</p>
        <h2 id="titulo-precos" className={H2}>
          Pesquise de graça. Assine para receber.
        </h2>
        <p className="max-w-[60ch] text-[16px] text-ink-muted">A busca continua grátis, com 5 editais por pesquisa. O Pro libera todos e cuida do monitoramento.</p>
        <div className="mt-2">
          <AlternadorPeriodo />
        </div>
      </div>

      <div className="mx-auto mt-2 grid w-full max-w-[920px] items-stretch gap-4 sm:grid-cols-[1fr_1.12fr] lg:gap-5">
        <article aria-labelledby="plano-gratis" className="flex flex-col gap-5 rounded-lg bg-raised px-6 py-7 ring-1 ring-line-strong/30 lg:px-8 lg:py-8">
          <div>
            <h3 id="plano-gratis" className="text-[22px] font-bold">
              {GRATIS.nome}
            </h3>
            <p className="text-[14.5px] text-ink-muted">{PUBLICO_PLANOS.gratis}</p>
          </div>
          <Preco plano={GRATIS} />
          {pro ? null : (
            <Link href="/" prefetch={false} className={`${PILULA_LINHA} w-full`}>
              Continuar grátis
            </Link>
          )}
          <ul className={`${LISTA} border-line`}>
            {ITENS_GRATIS.map((i) => (
              <li key={i} className={ITEM}>
                <IconeCheck className="mt-px size-5 text-mata" />
                <span>{i}</span>
              </li>
            ))}
          </ul>
        </article>

        <article
          id="pro"
          aria-labelledby="plano-pro"
          className="flex scroll-mt-4 flex-col gap-5 rounded-lg bg-ink max-sm:order-first px-6 py-7 text-surface shadow-[0_2px_4px_rgba(12,35,64,0.1),0_28px_60px_-16px_rgba(12,35,64,0.55)] lg:px-8 lg:py-8"
        >
          <div className="flex items-center gap-3.5">
            <span aria-hidden="true" className={`${QUADRADO} ${TOM.pin}`}>
              <IconeEmail className="size-[22px]" />
            </span>
            <div>
              <h3 id="plano-pro" className="flex flex-wrap items-center gap-2.5 text-[22px] font-bold text-surface">
                {PRO.nome}
                <span className="rounded-full bg-pin px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-on-pin">
                  Recomendado
                </span>
              </h3>
              <p className="text-[14.5px] text-surface/75">{PUBLICO_PLANOS.pro}</p>
            </div>
          </div>
          <Preco plano={PRO} escuro />
          {pro ? (
            <p className="flex h-[54px] items-center justify-center rounded-full bg-mata-soft text-[15px] font-semibold text-mata lg:h-[60px]">
              Seu plano hoje
            </p>
          ) : (
            <BotaoAssinar origem="precos" pagamento={pagamento} atual={atual} extra="w-full" />
          )}
          <p className="-mt-2 text-center text-[12.5px] text-surface/65">
            {pro
              ? 'Gerencie em Minha assinatura.'
              : pagamento
                ? 'Pix Automático ou cartão, processado pela Cakto.'
                : 'O pagamento abre em breve. Deixe seu e-mail e avisamos.'}
          </p>
          <ul className={`${LISTA} border-surface/15`}>
            <li className="text-[12px] font-bold uppercase tracking-[0.08em] text-surface/60">Tudo do Grátis, mais</li>
            {ITENS_PRO.map((i) => (
              <li key={i} className={ITEM}>
                <IconeCheck className="mt-px size-5 text-pin" />
                <span>{i}</span>
              </li>
            ))}
          </ul>
        </article>
      </div>

      {pro ? null : pagamento ? (
        <p className="mt-5 text-center text-[14px] text-ink-muted">
          Já assinou?{' '}
          <Link href="/entrar?voltar=/assinatura" prefetch={false} className="font-semibold text-pin-strong hover:underline">
            Entre com o e-mail da compra
          </Link>{' '}
          e o Pro vale em qualquer aparelho.
        </p>
      ) : (
        <p className="mx-auto mt-4 max-w-[920px] rounded-lg bg-raised p-4 text-center text-[13px] text-ink-muted ring-1 ring-line">{AVISO_PLANOS}</p>
      )}
    </section>
  );
}
