/** Resumo da oportunidade em linguagem simples (frases de resumoOportunidade), montado só com dados do PNCP. */
export function ResumoOportunidade({ frases }: { frases: string[] }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="max-w-[70ch] text-[15px] leading-relaxed lg:text-[16px]">{frases.join(' ')}</p>
      <p className="text-[13px] text-ink-muted">Montado com os dados publicados pelo órgão no PNCP. As regras valem conforme o edital oficial.</p>
    </div>
  );
}
