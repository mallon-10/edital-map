import type { Etapa } from '@/lib/linhaTempo';

const BARRA = { feita: 'border-ink/70', atual: 'border-pin', futura: 'border-line-strong/40' } as const;

/** Linha do tempo do edital (etapasDoEdital): na horizontal no computador, na vertical no celular; a etapa de agora em laranja. */
export function LinhaTempo({ etapas }: { etapas: Etapa[] }) {
  if (etapas.length < 2) return null;
  return (
    <section aria-labelledby="linha-tempo">
      <h2 id="linha-tempo" className="sr-only">
        Linha do tempo
      </h2>
      <ol className="grid gap-3 sm:grid-flow-col sm:auto-cols-fr sm:gap-4">
        {etapas.map((e) => (
          <li
            key={e.nome}
            aria-current={e.estado === 'atual' ? 'step' : undefined}
            className={`flex flex-col gap-0.5 border-l-[3px] pl-3 sm:border-l-0 sm:border-t-[3px] sm:pl-0 sm:pt-2.5 ${BARRA[e.estado]}`}
          >
            <span className={`text-[13px] ${e.estado === 'atual' ? 'font-semibold text-pin-strong' : 'text-ink-muted'}`}>
              {e.nome}
              {e.estado === 'atual' ? ' · agora' : ''}
            </span>
            <span className={`text-[15px] tabular-nums ${e.estado === 'futura' ? 'text-ink-muted' : 'font-medium'}`}>{e.quando}</span>
            {e.detalhe ? <span className="text-[13px] text-ink-muted">{e.detalhe}</span> : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
