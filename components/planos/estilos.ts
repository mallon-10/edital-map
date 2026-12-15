import type { TomBeneficio } from '@/lib/paginaPlanos';

/** Botões grandes da página de planos e das vitrines do Pro: a forma dos botões do site (cantos de 8 px), em tamanho de chamada. */
const PILULA =
  'inline-flex h-12 items-center justify-center gap-2 rounded-sm px-6 text-[16px] font-semibold transition-colors lg:h-[52px] lg:px-8 lg:text-[17px]';

export const PILULA_PIN = `${PILULA} bg-pin text-on-pin hover:bg-[#f04d12]`;
export const PILULA_LINHA = `${PILULA} border border-line-strong/60 bg-raised text-ink hover:bg-sunken`;

/** Sobretítulo das seções (o nome ficou de quando era em fonte mono). */
export const MONO = 'text-[12px] font-bold uppercase tracking-[0.08em] text-pin-strong lg:text-[13px]';
export const H2 = 'text-balance text-[26px] font-bold leading-tight tracking-[-0.02em] text-ink md:text-[34px]';

export const QUADRADO = 'flex size-12 shrink-0 items-center justify-center rounded-[15px]';
export const TOM: Record<TomBeneficio | 'creme', string> = {
  creme: 'bg-surface text-pin-strong',
  pin: 'bg-pin-soft text-pin-strong',
  mata: 'bg-mata-soft text-mata',
  rio: 'bg-rio-soft text-rio',
  ouro: 'bg-ouro-soft text-ouro-strong',
};
