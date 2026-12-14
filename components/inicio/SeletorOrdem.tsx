'use client';

import { ORDENS } from '@/lib/filtros';
import type { Ordem } from '@/lib/tipos';
import { Seta } from './Icones';

type Props = { ordem: Ordem; temTermo: boolean; aoMudar: (o: Ordem) => void };

/** Ordenação da lista ("Maior relevância" só aparece com termo de busca). Trocar não conta como busca. */
export function SeletorOrdem({ ordem, temTermo, aoMudar }: Props) {
  return (
    <label className="relative flex shrink-0 items-center">
      <span className="sr-only">Ordenar por</span>
      <select
        value={ordem}
        onChange={(e) => aoMudar(e.target.value as Ordem)}
        className="h-11 appearance-none rounded-sm border border-line-strong/50 bg-raised pl-3 pr-9 text-sm font-medium transition-colors hover:border-line-strong lg:h-9 [&>option]:bg-raised [&>option]:text-ink"
      >
        {ORDENS.filter((o) => temTermo || o.id !== 'relevancia').map((o) => (
          <option key={o.id} value={o.id}>
            {o.rotulo}
          </option>
        ))}
      </select>
      <Seta className="pointer-events-none absolute right-3 size-4 text-ink-muted" />
    </label>
  );
}
