/** Peças comuns do site (spec 2026-12-14): uma forma para cada função, para as páginas não inventarem botões e cartões. */

const BOTAO =
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55 aria-busy:opacity-70';
const MEDIO = 'h-11 px-4 text-[15px]';
const PEQUENO = 'h-9 px-3 text-sm';

/** Ação principal da tela (uma por bloco). */
export const BOTAO_PRINCIPAL = `${BOTAO} ${MEDIO} bg-pin text-on-pin hover:bg-[#f04d12]`;
export const BOTAO_ESCURO = `${BOTAO} ${MEDIO} bg-ink text-surface hover:bg-[#14335a]`;
export const BOTAO_NEUTRO = `${BOTAO} ${MEDIO} border border-line-strong/60 bg-raised text-ink hover:bg-sunken`;
export const BOTAO_PRINCIPAL_PEQUENO = `${BOTAO} ${PEQUENO} bg-pin text-on-pin hover:bg-[#f04d12]`;
export const BOTAO_ESCURO_PEQUENO = `${BOTAO} ${PEQUENO} bg-ink text-surface hover:bg-[#14335a]`;
export const BOTAO_NEUTRO_PEQUENO = `${BOTAO} ${PEQUENO} border border-line-strong/60 bg-raised text-ink hover:bg-sunken`;
/** Só o ícone: 40 px no computador, 44 px de toque no celular. */
export const BOTAO_ICONE = `${BOTAO} size-11 border border-line-strong/60 bg-raised text-ink hover:bg-sunken lg:size-10`;

export const CARTAO = 'rounded-lg border border-line bg-raised';
export const CAMPO = 'h-11 w-full rounded-sm border border-line-strong/60 bg-raised px-3 text-[16px] placeholder:text-ink-muted lg:text-[15px]';
export const ROTULO = 'text-[13px] text-ink-muted';
export const LINK = 'font-semibold text-ink underline decoration-line-strong/50 underline-offset-4 hover:decoration-ink';
/** Largura das páginas de conteúdo e da tela de lista com mapa. */
export const LARGURA = 'mx-auto w-full max-w-[1200px] px-4 lg:px-6';
export const LARGURA_AMPLA = 'mx-auto w-full max-w-[1560px] px-4 lg:px-6';
