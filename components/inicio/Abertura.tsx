import type { ReactNode } from 'react';
import { LARGURA_AMPLA } from '@/components/ui/estilos';
import { EXEMPLOS_DE_BUSCA } from '@/lib/categorias';
import type { Indicador } from '@/lib/inicio';

/**
 * Topo da página inicial, só sem busca: título grande sobre um degradê azul-claro, a busca (children), exemplos e três números
 * reais do banco. Ao fundo, o mapa das UFs inclinado (public/geo/brasil-topo.svg, scripts/gerar-mapa-topo.mjs): só desenho,
 * nenhum número. Ocupa a largura toda da tela; o conteúdo fica na LARGURA_AMPLA.
 */
export function Abertura({ indicadores, aoBuscar, children }: { indicadores: Indicador[]; aoBuscar: (q: string) => void; children: ReactNode }) {
  return (
    <section
      aria-labelledby="titulo-inicio"
      className="relative isolate overflow-hidden border-b border-line bg-[linear-gradient(180deg,#d9e3f0_0%,#e6ecf4_38%,#eef1f3_70%,#f8f7f3_100%)]"
    >
      {/* Mapa das UFs num plano inclinado, sumindo no degradê. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[230px] [mask-image:linear-gradient(to_bottom,transparent_0%,#000_28%,#000_62%,transparent_100%)] [perspective:900px] sm:h-[300px] lg:h-[360px]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- desenho estático, decorativo */}
        <img
          src="/geo/brasil-topo.svg"
          alt=""
          width={1600}
          height={1000}
          decoding="async"
          fetchPriority="low"
          className="absolute left-1/2 top-0 w-[900px] max-w-none -translate-x-1/2 origin-top [transform:rotateX(56deg)] sm:w-[1250px] lg:w-[1650px]"
        />
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[420px] bg-[radial-gradient(60%_70%_at_50%_0%,rgba(255,255,255,0.75),transparent)]" />

      <div className={`${LARGURA_AMPLA} flex flex-col items-center gap-6 pb-8 pt-9 text-center sm:pt-14 lg:gap-7 lg:pb-12 lg:pt-16`}>
        <div className="flex flex-col gap-4 lg:gap-5">
          <h1
            id="titulo-inicio"
            className="mx-auto max-w-[15ch] text-balance text-[40px] font-bold leading-[1.02] tracking-[-0.035em] text-ink sm:text-[56px] lg:max-w-[19ch] lg:text-[76px]"
          >
            Descubra o que o governo está comprando.
          </h1>
          <p className="mx-auto max-w-[36rem] text-pretty text-[17px] leading-relaxed text-[#2c3f5c] lg:text-[20px]">
            Encontre licitações e oportunidades de negócio para sua empresa em todo o Brasil.
          </p>
        </div>

        <div className="w-full max-w-[900px]">{children}</div>

        <div className="-mx-4 flex w-[calc(100%+2rem)] items-center gap-2 overflow-x-auto px-4 pb-1 text-sm [scrollbar-width:none] sm:mx-0 sm:w-auto sm:flex-wrap sm:justify-center sm:overflow-visible sm:px-0">
          <span className="shrink-0 font-medium text-ink-muted">Experimente:</span>
          {EXEMPLOS_DE_BUSCA.map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => aoBuscar(e)}
              className="min-h-9 shrink-0 rounded-sm bg-raised/75 px-3 font-medium text-ink ring-1 ring-line-strong/25 backdrop-blur transition-colors hover:bg-raised hover:ring-ink/40"
            >
              {e}
            </button>
          ))}
        </div>

        {indicadores.length > 0 ? (
          <dl className="grid w-full max-w-[880px] grid-cols-1 gap-2 sm:auto-cols-fr sm:grid-flow-col sm:gap-3">
            {indicadores.map((i) => (
              <div
                key={i.rotulo}
                className="flex items-baseline justify-center gap-2 rounded-md bg-raised/70 px-4 py-2.5 ring-1 ring-line-strong/15 backdrop-blur sm:flex-col sm:items-center sm:gap-0.5 sm:py-3"
              >
                <dt className="order-2 text-[14px] text-ink-muted">{i.rotulo}</dt>
                <dd className="order-1 text-[20px] font-bold tabular-nums tracking-[-0.01em] text-ink lg:text-[26px]">{i.valor}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
    </section>
  );
}
