import type { TomBeneficio } from '@/lib/paginaPlanos';

/** Botões grandes da página de planos e das vitrines do Pro: a forma dos botões do site (cantos de 8 px), em tamanho de chamada. */
const PILULA =
  'inline-flex h-12 items-center justify-center gap-2 rounded-sm px-6 text-[16px] font-semibold transition-colors lg:h-[52px] lg:px-8 lg:text-[17px]';

export const PILULA_PIN = `${PILULA} bg-pin text-on-pin hover:bg-[#f04d12]`;
export const PILULA_LINHA = `${PILULA} border border-line-strong/60 bg-raised text-ink hover:bg-sunken`;

export const MONO = 'font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-ink-muted lg:text-xs';
export const H2 = 'text-[24px] font-bold leading-tight tracking-[-0.015em] md:text-[30px]';

export const QUADRADO = 'flex size-12 shrink-0 items-center justify-center rounded-[15px]';
export const TOM: Record<TomBeneficio | 'creme', string> = {
  creme: 'bg-surface text-pin-strong',
  pin: 'bg-pin-soft text-pin-strong',
  mata: 'bg-mata-soft text-mata',
  rio: 'bg-rio-soft text-rio',
  ouro: 'bg-ouro-soft text-ouro-strong',
};
