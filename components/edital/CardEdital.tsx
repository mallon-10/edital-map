import Link from 'next/link';
import { useId } from 'react';
import { PilulaRelevancia } from '@/components/inicio/Relevancia';
import { TituloDestacado } from '@/components/inicio/TituloDestacado';
import { BotaoSalvar } from '@/components/oportunidades/BotaoSalvar';
import { MenuCardRadar } from '@/components/oportunidades/MenuCardRadar';
import { diaMes, diasAte, hora, moedaCurta, prazo, semDataFinal } from '@/lib/formato';
import { modalidadeCurta } from '@/lib/participacao';
import { rotuloSituacao } from '@/lib/situacao';
import { nomeProprio } from '@/lib/texto';
import type { EditalResumo } from '@/lib/tipos';
import { tituloSimples } from '@/lib/titulo';

type Props = {
  edital: EditalResumo;
  agora: Date;
  /** Meu Radar: ao lado do salvar, o menu com "Descartar". */
  acoes?: 'salvar' | 'radar';
  /** Mouse sobre o card: acende o ponto dele no mapa. */
  aoSelecionar?: () => void;
  /** Título do card como `h3` (padrão) ou `h2`, conforme a página. */
  nivel?: 'h2' | 'h3';
};

type Status = { texto: string; ponto: string; cor: string };

/** Situação do edital no card: suspensa (dado oficial), nova (publicada nos últimos 3 dias) ou aberta. */
export function statusDoCard(e: Pick<EditalResumo, 'situacao_id' | 'publicada_em'>, agora: Date): Status {
  const oficial = rotuloSituacao(e.situacao_id);
  if (oficial) return { texto: oficial, ponto: 'bg-pin', cor: 'text-pin-strong' };
  if (e.publicada_em && diasAte(e.publicada_em, agora) >= -2) return { texto: 'Nova', ponto: 'bg-rio', cor: 'text-rio' };
  return { texto: 'Aberta', ponto: 'bg-mata', cor: 'text-mata' };
}

const COR_PRAZO = { urgente: 'text-pin-strong', proximo: 'text-ouro-strong', longe: 'text-ink', encerrado: 'text-ink-muted' } as const;

/**
 * Card de edital, um só para o site inteiro (início, radar, páginas de licitações, parecidos). Responde em segundos: o que
 * compram, quem, onde, quanto e até quando. O link cobre o card (::after); salvar, descartar e relevância ficam por cima.
 * Estreito, valor e prazo vão embaixo; largo (vista de lista), viram uma coluna à direita (container query). Sem prefetch.
 */
export function CardEdital({ edital: e, agora, acoes = 'salvar', aoSelecionar, nivel: Titulo = 'h3' }: Props) {
  const idDados = useId();
  const status = statusDoCard(e, agora);
  const p = prazo(e.encerramento_em, agora);
  const valor = moedaCurta(e.valor_estimado);
  const { titulo, tipo } = tituloSimples(e.objeto);
  const forma = [modalidadeCurta(e.modalidade_nome), tipo].filter(Boolean).join(' · ');
  const lugar = e.municipio_nome ? `${nomeProprio(e.municipio_nome)}/${e.uf}` : e.uf;
  const comData = p.tom !== 'encerrado' && !semDataFinal(e.encerramento_em);
  return (
    <article
      onMouseEnter={aoSelecionar}
      className="@container relative shrink-0 rounded-lg border border-line bg-raised transition-[border-color,box-shadow] duration-150 focus-within:z-10 hover:border-line-strong/60 hover:shadow-cartao"
    >
      <div className="flex flex-col gap-3 p-4 @3xl:flex-row @3xl:gap-8 @3xl:p-5">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <div className="flex min-h-7 items-center gap-2 pr-10 text-[13px] text-ink-muted">
            <span className={`inline-flex shrink-0 items-center gap-1.5 font-semibold ${status.cor}`}>
              <span aria-hidden="true" className={`size-1.5 rounded-full ${status.ponto}`} />
              {status.texto}
            </span>
            {forma ? (
              <>
                <span aria-hidden="true" className="h-3 w-px shrink-0 bg-line" />
                <span className="truncate">{forma}</span>
              </>
            ) : null}
          </div>
          <Titulo className="text-[17px] font-semibold leading-[1.3] tracking-[-0.005em] text-ink">
            <Link
              href={`/edital/${e.slug}`}
              prefetch={false}
              aria-describedby={idDados}
              // link-esticado (globals.css): o contorno do foco vai no ::after, que cobre o card inteiro.
              className="link-esticado line-clamp-2 after:absolute after:inset-0 after:rounded-lg"
            >
              <TituloDestacado texto={titulo} termos={e.destaques} />
            </Link>
          </Titulo>
          <p className="flex min-w-0 gap-1.5 text-sm text-ink-muted">
            <span className="truncate">{nomeProprio(e.orgao_nome)}</span>
            <span aria-hidden="true">·</span>
            <span className="shrink-0">{lugar}</span>
          </p>
          {e.relevancia || e.onde === 'itens' ? (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[13px]">
              {e.relevancia ? (
                <span className="relative z-10 inline-flex">
                  <PilulaRelevancia relevancia={e.relevancia} />
                </span>
              ) : null}
              {e.onde === 'itens' ? <span className="text-ink-muted">Encontrado na lista de itens</span> : null}
            </div>
          ) : null}
        </div>
        <dl
          id={idDados}
          className="flex shrink-0 items-end justify-between gap-4 border-t border-line pt-3 @3xl:w-44 @3xl:flex-col @3xl:items-start @3xl:justify-center @3xl:gap-3 @3xl:border-l @3xl:border-t-0 @3xl:pl-6 @3xl:pt-0"
        >
          <div>
            <dt className="text-xs text-ink-muted">Valor estimado</dt>
            <dd className={valor ? 'text-[17px] font-semibold tabular-nums' : 'text-sm text-ink-muted'}>{valor ?? 'Valor não informado'}</dd>
          </div>
          <div className="text-right @3xl:text-left">
            <dt className="sr-only">Prazo</dt>
            <dd className={`text-[15px] font-semibold tabular-nums ${COR_PRAZO[p.tom]}`}>{p.tom === 'urgente' ? p.texto.replace(/ às .*$/, '') : p.texto}</dd>
            {comData ? (
              <dd className="text-xs tabular-nums text-ink-muted">
                até {diaMes(e.encerramento_em)}, {hora(e.encerramento_em)}
              </dd>
            ) : null}
          </div>
        </dl>
      </div>
      {/* Por cima do link que cobre o card. Com foco ou aviso aberto, sobe para passar por cima do card seguinte. */}
      <span className="absolute right-1.5 top-1.5 z-10 flex focus-within:z-20">
        <BotaoSalvar id={e.id} />
        {acoes === 'radar' ? <MenuCardRadar id={e.id} /> : null}
      </span>
    </article>
  );
}
