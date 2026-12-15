import type { Etapa } from '@/lib/linhaTempo';

const PONTO = {
  feita: 'bg-ink',
  atual: 'bg-pin ring-4 ring-pin/20',
  futura: 'bg-raised ring-2 ring-inset ring-line-strong/40',
} as const;
/** O traço depois da etapa: cheio até a etapa de agora, claro depois dela. */
const TRACO = { feita: 'bg-ink/70', atual: 'bg-line', futura: 'bg-line' } as const;

/**
 * Linha do tempo do edital (etapasDoEdital): pontos ligados por um traço, na horizontal no computador e na vertical no celular;
 * a etapa de agora em laranja, com o prazo que falta.
 */
export function LinhaTempo({ etapas }: { etapas: Etapa[] }) {
  if (etapas.length < 2) return null;
  return (
    <section aria-labelledby="linha-tempo" className="rounded-lg bg-raised p-5 ring-1 ring-line lg:px-6">
      <h2 id="linha-tempo" className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-muted">
        Linha do tempo
      </h2>
      <ol className="mt-4 grid sm:grid-flow-col sm:auto-cols-fr">
        {etapas.map((e, i) => (
          <li key={e.nome} aria-current={e.estado === 'atual' ? 'step' : undefined} className="relative pb-5 pl-8 last:pb-0 sm:pb-0 sm:pl-0 sm:pr-4 sm:pt-8">
            {i < etapas.length - 1 ? (
              <span
                aria-hidden="true"
                className={`absolute left-[6px] top-4 h-full w-0.5 sm:left-4 sm:right-0 sm:top-[6px] sm:h-0.5 sm:w-auto ${TRACO[e.estado]}`}
              />
            ) : null}
            <span aria-hidden="true" className={`absolute left-0 top-1 size-3.5 rounded-full sm:top-0 ${PONTO[e.estado]}`} />
            <span className={`block text-[13px] ${e.estado === 'atual' ? 'font-semibold text-pin-strong' : 'font-medium text-ink-muted'}`}>
              {e.nome}
              {e.estado === 'atual' ? ' · agora' : ''}
            </span>
            <span className={`mt-0.5 block text-[16px] tabular-nums ${e.estado === 'futura' ? 'text-ink-muted' : 'font-semibold text-ink'}`}>{e.quando}</span>
            {e.detalhe ? (
              <span className="mt-1.5 inline-block rounded-full bg-pin-soft px-2.5 py-0.5 text-[13px] font-semibold text-pin-strong">{e.detalhe}</span>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
