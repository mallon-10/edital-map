'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { trocarEndereco } from '@/lib/cliente/endereco';

export type Aba = { id: string; rotulo: string; contagem?: string | null; conteudo: ReactNode };

/**
 * Abas da página do edital. Todo o conteúdo vem no HTML (o Google lê as cinco); só a aba escolhida aparece. A aba vai no
 * endereço como âncora (#itens), para compartilhar e voltar nela. Setas, Home e End trocam de aba pelo teclado.
 */
export function AbasEdital({ abas }: { abas: Aba[] }) {
  const [ativa, setAtiva] = useState(abas[0]?.id ?? '');
  const base = useId();
  const lista = useRef<HTMLDivElement>(null);
  const botoes = useRef<Record<string, HTMLButtonElement | null>>({});
  const ids = abas.map((a) => a.id).join(',');

  // Aba ativa sempre à vista na faixa (celular): rola só a faixa, nunca a página.
  useEffect(() => {
    const botao = botoes.current[ativa];
    const faixa = botao?.parentElement;
    if (!botao || !faixa) return;
    const esquerda = botao.offsetLeft - faixa.offsetLeft;
    if (esquerda < faixa.scrollLeft || esquerda + botao.offsetWidth > faixa.scrollLeft + faixa.clientWidth) {
      faixa.scrollLeft = Math.max(0, esquerda - 16);
    }
  }, [ativa]);

  useEffect(() => {
    const pedida = window.location.hash.slice(1);
    if (ids.split(',').includes(pedida)) setAtiva(pedida);
  }, [ids]);

  function escolher(id: string, focar = false) {
    setAtiva(id);
    trocarEndereco(`${window.location.pathname}${window.location.search}#${id}`);
    if (focar) botoes.current[id]?.focus();
    // Quem estava lá embaixo na aba anterior começa a nova do topo.
    const topo = lista.current?.getBoundingClientRect().top ?? 0;
    if (topo < 0) lista.current?.scrollIntoView({ block: 'start' });
  }

  function teclado(e: KeyboardEvent<HTMLDivElement>) {
    const i = abas.findIndex((a) => a.id === ativa);
    const destino = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: abas.length - 1 }[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    escolher(abas[(destino + abas.length) % abas.length].id, true);
  }

  return (
    <div className="flex flex-col">
      <div ref={lista} className="sticky top-0 z-20 -mx-4 scroll-mt-0 border-b-2 border-line bg-surface/95 px-4 backdrop-blur lg:mx-0 lg:px-0">
        <div role="tablist" aria-label="Seções do edital" onKeyDown={teclado} className="sem-barra flex gap-6 overflow-x-auto">
          {abas.map((a) => {
            const escolhida = a.id === ativa;
            return (
              <button
                key={a.id}
                ref={(el) => {
                  botoes.current[a.id] = el;
                }}
                type="button"
                role="tab"
                id={`${base}-aba-${a.id}`}
                aria-selected={escolhida}
                aria-controls={`${base}-painel-${a.id}`}
                tabIndex={escolhida ? 0 : -1}
                onClick={() => escolher(a.id)}
                className={`-mb-px inline-flex h-13 shrink-0 items-center gap-2 border-b-[3px] text-[16px] transition-colors ${
                  escolhida ? 'border-pin font-bold text-ink' : 'border-transparent font-medium text-ink-muted hover:border-line-strong/40 hover:text-ink'
                }`}
              >
                {a.rotulo}
                {a.contagem ? <span className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${escolhida ? 'bg-ink text-surface' : 'bg-ink/10 text-ink'}`}>{a.contagem}</span> : null}
              </button>
            );
          })}
        </div>
      </div>
      {abas.map((a) => (
        <div
          key={a.id}
          role="tabpanel"
          id={`${base}-painel-${a.id}`}
          aria-labelledby={`${base}-aba-${a.id}`}
          hidden={a.id !== ativa}
          tabIndex={0}
          className="pt-5 outline-none"
        >
          {a.conteudo}
        </div>
      ))}
    </div>
  );
}
