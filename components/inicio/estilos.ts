import type { TomEtiqueta } from '@/lib/formato';

const BASE_CHIP = 'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-sm border px-3 text-sm font-medium transition-colors';

/** Botão de filtro; com valor escolhido, contorno e fundo escuros suaves. `grande`: 44 px de altura (toque no celular). */
export function chip(ativo: boolean, grande = false): string {
  return `${BASE_CHIP} ${grande ? 'h-11' : 'h-9'} ${ativo ? 'border-ink bg-ink/[0.06] text-ink' : 'border-line-strong/50 bg-raised text-ink hover:border-line-strong hover:bg-sunken/60'}`;
}

export const ESTILO_ETIQUETA: Record<TomEtiqueta, string> = {
  urgente: 'bg-pin-soft text-pin-strong',
  proximo: 'bg-ouro-soft text-ouro-strong',
  novo: 'bg-rio-soft text-rio',
  aberto: 'bg-mata-soft text-mata',
};

export const PONTO_ETIQUETA: Record<TomEtiqueta, string> = {
  urgente: 'bg-pin',
  proximo: 'bg-ouro',
  novo: 'bg-rio',
  aberto: 'bg-mata',
};
