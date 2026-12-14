'use client';

import { useId, useState } from 'react';
import { AVISO_RELEVANCIA, type NivelRelevancia, type Relevancia } from '@/lib/relevancia/pontuacao';

const ESTILO_NIVEL: Record<NivelRelevancia, string> = {
  Alta: 'bg-mata-soft text-mata',
  Média: 'bg-ouro-soft text-ouro-strong',
  Baixa: 'bg-sunken text-ink-muted',
};
const rotulo = (r: Relevancia) => `Relevância ${r.nivel.toLocaleLowerCase('pt-BR')}`;

/**
 * Só o nível (card compacto e resumo escuro); tocar ou usar o teclado abre o aviso (title só funciona com o mouse).
 * `classeAviso`: cor do aviso (no resumo escuro o cinza padrão some no fundo).
 */
export function PilulaRelevancia({ relevancia, classeAviso = 'text-ink-muted' }: { relevancia: Relevancia; classeAviso?: string }) {
  const [aberto, setAberto] = useState(false);
  const id = useId();
  return (
    <span className="inline-flex flex-col gap-1">
      <button
        type="button"
        aria-expanded={aberto}
        aria-controls={id}
        title={AVISO_RELEVANCIA}
        onClick={() => setAberto((v) => !v)}
        className={`relative inline-flex w-fit items-center rounded-xs px-2 py-0.5 text-xs font-semibold after:absolute after:-inset-3 ${ESTILO_NIVEL[relevancia.nivel]}`}
      >
        {rotulo(relevancia)}
      </button>
      {aberto ? (
        <span id={id} className={`text-xs ${classeAviso}`}>
          {AVISO_RELEVANCIA}
        </span>
      ) : null}
    </span>
  );
}
