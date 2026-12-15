'use client';

import { useState } from 'react';
import { normalizarCnpj } from '@/lib/cnpj';
import { NOMES_UF } from '@/lib/estados';
import { UFS_ORDENADAS } from '@/lib/filtros';
import { RECORTES, type Recorte } from '@/lib/inicio';
import { IconeGiro, Lupa, PinoMini, Seta } from './Icones';

export type PedidoTopo = { q: string; uf: string; recorte: Recorte };

type Props = {
  carregando: boolean;
  aoBuscar: (p: PedidoTopo) => void;
  /** O texto digitado é um CNPJ válido: consulta a empresa em vez de buscar o texto. */
  aoCnpj: (cnpj: string) => void;
};

/**
 * Busca do topo da página inicial (só sem busca): abas de recorte (filtros reais de publicação e prazo), o campo (produto,
 * serviço ou CNPJ), o estado e o botão. No computador numa barra só; no celular empilhados, com o botão na largura toda.
 */
export function BuscaTopo({ carregando, aoBuscar, aoCnpj }: Props) {
  const [texto, setTexto] = useState('');
  const [uf, setUf] = useState('');
  const [recorte, setRecorte] = useState<Recorte>('todos');

  return (
    <div className="flex w-full flex-col items-center gap-4 lg:gap-5">
      <div role="group" aria-label="Quais editais" className="inline-flex max-w-full rounded-md bg-raised/80 p-1 shadow-cartao ring-1 ring-line-strong/20 backdrop-blur">
        {RECORTES.map((r) => (
          <button
            key={r.id}
            type="button"
            aria-pressed={recorte === r.id}
            onClick={() => setRecorte(r.id)}
            className={`min-h-10 whitespace-nowrap rounded-sm px-3.5 text-[15px] font-semibold transition-colors sm:px-5 ${
              recorte === r.id ? 'bg-ink text-surface' : 'text-ink-muted hover:bg-sunken hover:text-ink'
            }`}
          >
            <span className="sm:hidden">{r.curto}</span>
            <span className="max-sm:hidden">{r.rotulo}</span>
          </button>
        ))}
      </div>

      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const cnpj = normalizarCnpj(texto);
          if (cnpj) aoCnpj(cnpj);
          else aoBuscar({ q: texto, uf, recorte });
        }}
        className="flex w-full flex-col rounded-lg bg-raised p-2 text-left shadow-[0_2px_4px_rgba(12,35,64,0.06),0_22px_48px_-12px_rgba(12,35,64,0.28)] ring-1 ring-line-strong/25 sm:flex-row sm:items-center"
      >
        <div className="flex min-w-0 flex-1 items-center gap-3 rounded-md px-3 focus-within:bg-sunken/60 max-sm:border-b max-sm:border-line">
          <Lupa className="size-5 shrink-0 text-ink-muted" />
          <label htmlFor="q" className="sr-only">
            Produto, serviço ou CNPJ da sua empresa
          </label>
          <input
            id="q"
            type="search"
            enterKeyHint="search"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Produto, serviço ou CNPJ"
            autoComplete="off"
            maxLength={100}
            className="h-14 min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-ink-muted lg:h-16 lg:text-[18px]"
          />
        </div>
        <span aria-hidden className="hidden h-9 w-px bg-line sm:block" />
        <div className="relative flex items-center gap-3 rounded-md px-3 focus-within:bg-sunken/60 sm:w-[230px]">
          <PinoMini className="pointer-events-none size-5 shrink-0 text-ink-muted" />
          <label htmlFor="uf-topo" className="sr-only">
            Estado
          </label>
          <select
            id="uf-topo"
            value={uf}
            onChange={(e) => setUf(e.target.value)}
            className="h-14 min-w-0 flex-1 cursor-pointer appearance-none bg-transparent pr-7 text-[17px] outline-none lg:h-16"
          >
            <option value="">Todo o Brasil</option>
            {UFS_ORDENADAS.map((u) => (
              <option key={u} value={u}>
                {NOMES_UF[u] ?? u}
              </option>
            ))}
          </select>
          <Seta className="pointer-events-none absolute right-3 size-4 text-ink-muted" />
        </div>
        <button
          type="submit"
          disabled={carregando}
          className="mt-2 inline-flex h-13 shrink-0 items-center justify-center gap-2 rounded-md bg-pin px-7 text-[17px] font-semibold text-on-pin transition-colors hover:bg-[#f04d12] disabled:opacity-60 sm:mt-0 sm:h-14 lg:h-[60px] lg:px-8"
        >
          {carregando ? <IconeGiro className="size-5 animate-spin motion-reduce:animate-none" /> : <Lupa className="size-5" />}
          {carregando ? 'Buscando…' : 'Buscar editais'}
        </button>
      </form>
    </div>
  );
}
