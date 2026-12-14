import Link from 'next/link';

export const HREF_CURSO = '/cursolicitacao';

/** Botão verde no cartão do topo do edital, só no celular: ali as ofertas ficam fora da primeira tela. */
export function BotaoCurso() {
  return (
    <Link href={HREF_CURSO} prefetch={false} className="inline-flex min-h-12 items-center rounded-sm bg-mata px-5 py-2.5 text-[15px] font-semibold leading-snug text-raised hover:brightness-110 lg:hidden">
      Aprenda a participar de licitações
    </Link>
  );
}

/** O curso, numa linha: leva para a página de vendas em vídeo (/cursolicitacao), sem preço. */
export function CartaoCurso({ id, className = 'flex' }: { id: string; className?: string }) {
  return (
    <section aria-labelledby={id} className={`flex-wrap items-center gap-x-4 gap-y-3 rounded-lg border border-mata/20 bg-mata-soft/60 p-4 ${className}`}>
      <div className="min-w-0 flex-1 basis-60">
        <h2 id={id} className="text-[15px] font-semibold leading-snug">Aprenda a participar de qualquer licitação</h2>
        <p className="mt-0.5 text-pretty text-sm leading-snug text-ink-muted">Do edital à proposta: exigências, documentos e disputa, em vídeo.</p>
      </div>
      <Link href={HREF_CURSO} prefetch={false} className="inline-flex h-11 shrink-0 items-center justify-center rounded-sm bg-mata px-4 text-sm font-semibold text-raised hover:brightness-110 lg:h-9">
        Quero aprender
      </Link>
    </section>
  );
}
