'use client';

import { useEffect, useState } from 'react';
import { normalizarCnpj } from '@/lib/cnpj';
import { IconeGiro, Lupa } from './Icones';

type Props = {
  q: string;
  carregando: boolean;
  aoBuscar: (q: string) => void;
  /** O texto digitado é um CNPJ válido: consulta a empresa em vez de buscar o texto. */
  aoCnpj: (cnpj: string) => void;
  /** Abertura da página (sem busca): campo maior, com a ajuda do CNPJ embaixo. */
  destaque?: boolean;
};

/**
 * Campo de busca: produto, serviço, palavra-chave ou o CNPJ da empresa (CNPJ válido abre o diagnóstico: aoCnpj). O lugar e os
 * outros filtros ficam na barra logo abaixo. A lupa vira um giro enquanto a busca responde; Enter também envia.
 */
export function BuscaPrincipal({ q, carregando, aoBuscar, aoCnpj, destaque = false }: Props) {
  const [texto, setTexto] = useState(q);
  // A busca pode mudar fora do campo (categoria, voltar do edital): o campo acompanha.
  useEffect(() => setTexto(q), [q]);
  const altura = destaque ? 'h-14 text-[16px] lg:h-[60px] lg:text-[18px]' : 'h-12 text-[16px]';

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        const cnpj = normalizarCnpj(texto);
        if (cnpj) aoCnpj(cnpj);
        else aoBuscar(texto);
      }}
      className={`group flex w-full items-center gap-1.5 rounded-md border border-line-strong/60 bg-raised pl-4 pr-1.5 transition-[border-color,box-shadow] focus-within:border-ink focus-within:shadow-[0_0_0_3px_rgba(12,35,64,0.1)] ${destaque ? 'shadow-cartao' : ''}`}
    >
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
        className={`min-w-0 flex-1 bg-transparent px-1.5 outline-none placeholder:text-ink-muted ${altura}`}
      />
      <button
        type="submit"
        aria-label="Buscar"
        disabled={carregando}
        className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-sm bg-pin font-semibold text-on-pin transition-colors hover:bg-[#f04d12] disabled:opacity-60 ${destaque ? 'h-11 w-12 text-[16px] sm:w-auto sm:px-6 lg:h-12' : 'h-9 w-11 text-[15px] sm:w-auto sm:px-4'}`}
      >
        {carregando ? <IconeGiro className="size-5 animate-spin motion-reduce:animate-none" /> : <Lupa className="size-5 sm:hidden" />}
        <span className="hidden sm:inline">{carregando ? 'Buscando…' : 'Buscar'}</span>
      </button>
    </form>
  );
}
