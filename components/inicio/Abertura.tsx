import type { ReactNode } from 'react';
import { EXEMPLOS_DE_BUSCA } from '@/lib/categorias';
import { numero } from '@/lib/formato';

export type Indicador = { valor: string; rotulo: string };

/** Números da abertura, só com o que o banco respondeu: sem dado (ou zero), o indicador não aparece. */
export function indicadoresDaAbertura(d: { abertas: number; novasEmSete: number | null; valor: string | null }): Indicador[] {
  const lista: Indicador[] = [];
  if (d.abertas > 0) lista.push({ valor: numero(d.abertas), rotulo: 'licitações abertas agora' });
  if (d.valor) lista.push({ valor: d.valor, rotulo: 'em valores estimados pelos órgãos' });
  if (d.novasEmSete) lista.push({ valor: numero(d.novasEmSete), rotulo: 'publicadas nos últimos 7 dias' });
  return lista;
}

/**
 * Abertura da página inicial, só sem busca: o que o site faz, o campo (children), exemplos e três números reais numa linha. Baixa
 * de propósito: os editais começam na mesma tela.
 */
export function Abertura({ indicadores, aoBuscar, children }: { indicadores: Indicador[]; aoBuscar: (q: string) => void; children: ReactNode }) {
  return (
    <section aria-labelledby="titulo-inicio" className="flex flex-col items-center gap-5 pb-7 pt-7 text-center lg:gap-6 lg:pb-9 lg:pt-12">
      <div className="flex flex-col gap-2 lg:gap-3">
        <h1 id="titulo-inicio" className="text-balance text-[28px] font-bold leading-[1.12] tracking-[-0.02em] lg:text-[42px]">
          Descubra o que o governo está comprando.
        </h1>
        <p className="mx-auto max-w-[34rem] text-pretty text-[16px] leading-snug text-ink-muted lg:text-[18px]">
          Encontre licitações e oportunidades de negócio para sua empresa em todo o Brasil.
        </p>
      </div>
      <div className="w-full max-w-[720px]">{children}</div>
      <div className="flex max-w-full flex-wrap items-center justify-center gap-x-1 gap-y-1 text-sm max-lg:-mt-1">
        <span className="text-ink-muted">Experimente:</span>
        {EXEMPLOS_DE_BUSCA.map((e, i) => (
          <button
            key={e}
            type="button"
            onClick={() => aoBuscar(e)}
            className={`min-h-9 rounded-xs px-2 font-medium text-ink underline decoration-line-strong/40 underline-offset-4 hover:bg-sunken hover:decoration-ink ${i > 2 ? 'max-sm:hidden' : ''}`}
          >
            {e}
          </button>
        ))}
      </div>
      {indicadores.length > 0 ? (
        <dl className="flex w-full max-w-[860px] flex-wrap justify-center gap-x-8 gap-y-2 text-sm lg:gap-x-12">
          {indicadores.map((i) => (
            <div key={i.rotulo} className="flex items-baseline gap-1.5">
              <dt className="order-2 text-ink-muted">{i.rotulo}</dt>
              <dd className="order-1 text-[16px] font-semibold tabular-nums lg:text-[18px]">{i.valor}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}
