'use client';

import { IconeBaixar, IconeDocumento, IconeLinkExterno, Planilha } from '@/components/inicio/Icones';
import { registrar } from '@/lib/cliente/registrar';
import type { ArquivoEdital } from '@/lib/tipos';
import type { ChaveCompra } from '@/worker/mapear';
import { useArquivos } from './DoPncp';

const AVISO = 'text-[15px] text-ink-muted';
const ACAO = 'inline-flex size-10 items-center justify-center rounded-sm text-ink-muted hover:bg-sunken hover:text-ink';

/** Planilha pelo nome ou pelo tipo do documento; o resto, ícone de documento. */
const ehPlanilha = (a: ArquivoEdital) => /\.(xlsx?|ods|csv)\s*$/i.test(a.titulo) || /planilha/i.test(`${a.tipo} ${a.titulo}`);

/** Lista dos arquivos do edital no PNCP (edital e termo de referência primeiro): ícone, nome, tipo e data; abrir ou baixar. */
export function ListaDocumentos({ arquivos, slug }: { arquivos: ArquivoEdital[] | null; slug: string }) {
  if (arquivos === null) return <p className={AVISO}>Documentos indisponíveis agora. O PNCP não respondeu: veja no edital oficial ou tente de novo em alguns minutos.</p>;
  if (arquivos.length === 0) return <p className={AVISO}>O órgão ainda não publicou documentos deste edital no PNCP.</p>;
  return (
    <ul className="flex flex-col divide-y divide-line border-y border-line">
      {arquivos.map((a) => {
        const marcar = () => registrar('usou_recurso', { recurso: 'baixou_documento', edital: slug, documento: a.tipo });
        const Icone = ehPlanilha(a) ? Planilha : IconeDocumento;
        return (
          <li key={a.url} className="flex items-center gap-3 py-3">
            <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-sunken text-ink-muted">
              <Icone className="size-[18px]" />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <a
                href={a.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={marcar}
                className="break-words text-[15px] font-medium hover:underline hover:underline-offset-4"
              >
                {a.titulo}
              </a>
              <span className="text-[13px] text-ink-muted">
                {a.tipo}
                {a.publicado ? ` · publicado em ${a.publicado}` : ''}
              </span>
            </span>
            <a href={a.url} target="_blank" rel="noopener noreferrer" onClick={marcar} aria-label={`Abrir ${a.titulo}`} title="Abrir" className={`${ACAO} max-sm:hidden`}>
              <IconeLinkExterno className="size-[18px]" />
            </a>
            <a href={a.url} download rel="noopener noreferrer" onClick={marcar} aria-label={`Baixar ${a.titulo}`} title="Baixar" className={ACAO}>
              <IconeBaixar className="size-[18px]" />
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** Documentos lidos do PNCP no navegador, depois que a página abre. */
export function DocumentosDoPncp({ compra, slug }: { compra: ChaveCompra; slug: string }) {
  const arquivos = useArquivos(compra);
  if (arquivos === undefined) return <p role="status" className={AVISO}>Carregando os documentos do PNCP…</p>;
  return <ListaDocumentos arquivos={arquivos} slug={slug} />;
}

/** Atalhos da aba Requisitos: o edital e o termo de referência, onde ficam habilitação, prazos e garantias. */
export function DocumentosPrincipais({ compra, slug, oficial }: { compra: ChaveCompra; slug: string; oficial: string }) {
  const arquivos = useArquivos(compra);
  const principais = (arquivos ?? []).filter((a) => /^(edital|termo de refer)/i.test(a.tipo)).slice(0, 3);
  if (arquivos === undefined) return <p role="status" className="text-sm text-ink-muted">Procurando o edital e o termo de referência no PNCP…</p>;
  if (principais.length === 0) {
    return (
      <a href={oficial} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[15px] font-semibold underline decoration-line-strong/50 underline-offset-4 hover:decoration-ink">
        Ler no edital oficial
        <IconeLinkExterno className="size-4" />
      </a>
    );
  }
  return <ListaDocumentos arquivos={principais} slug={slug} />;
}
