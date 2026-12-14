'use client';

import Link from 'next/link';
import { BOTAO_NEUTRO_PEQUENO } from '@/components/ui/estilos';
import { dataHora, haQuanto, numero } from '@/lib/formato';
import type { Ordem } from '@/lib/tipos';
import { BotaoExportar } from './BotaoExportar';
import { IconeGiro, IconeSino } from './Icones';
import { SeletorOrdem } from './SeletorOrdem';

type Props = {
  /** O que se busca e onde (tituloDaBusca, lib/inicio.ts). */
  titulo: string;
  /** Com busca, o título da página é este (h1); sem busca, o h1 é o da abertura. */
  principal: boolean;
  total: number;
  carregando: boolean;
  /** Soma dos valores informados pelos órgãos ("R$ 12,40 mi"), ou null enquanto os pontos do mapa não chegam. */
  valor: string | null;
  /** Última vez que o espelho do PNCP foi atualizado de verdade (banco). */
  atualizadoEm: string | null;
  agora: Date;
  ordem: Ordem;
  temTermo: boolean;
  aoMudarOrdem: (o: Ordem) => void;
  /** Parâmetros da busca atual (os de /api/busca), para o Exportar. */
  parametrosBusca: string;
  aoErroExportar: (mensagem: string | null) => void;
  /** Grátis pesquisando um assunto: a planilha só traz os editais liberados. */
  exportarLimitado: boolean;
  /** Criar alerta com os filtros da busca atual (hrefAlertaDaBusca). */
  hrefAlerta: string;
};

/** Quantos editais, quanto somam e de quando são os dados; à direita, a ordem e as ações da busca. A contagem é anunciada (aria-live). */
export function CabecalhoResultados(p: Props) {
  const Titulo = p.principal ? 'h1' : 'h2';
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0 flex-1 basis-[26rem]">
        <Titulo className="text-balance text-[20px] font-semibold leading-tight tracking-[-0.01em] lg:text-[24px]">{p.titulo}</Titulo>
        <p aria-live="polite" className="mt-1 flex min-h-5 flex-wrap items-center gap-x-1.5 text-sm text-ink-muted">
          {p.carregando ? (
            <>
              <IconeGiro className="size-4 animate-spin motion-reduce:animate-none" />
              Buscando editais…
            </>
          ) : (
            <span key={`${p.titulo}${p.total}`} className="motion-safe:animate-entrar">
              <strong className="font-semibold tabular-nums text-ink">{numero(p.total)}</strong> {p.total === 1 ? 'edital aberto' : 'editais abertos'}
              {p.valor && p.total > 0 ? (
                <span title="Soma dos valores estimados que os órgãos informaram"> · {p.valor} <span className="whitespace-nowrap">em valores estimados</span></span>
              ) : null}
            </span>
          )}
        </p>
        {p.atualizadoEm ? (
          <p className="mt-0.5 text-xs text-ink-muted">
            Dados do PNCP atualizados{' '}
            <time dateTime={p.atualizadoEm} title={dataHora(p.atualizadoEm)}>
              {haQuanto(p.atualizadoEm, p.agora)}
            </time>
          </p>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center gap-2 max-lg:w-full">
        <span className="max-lg:mr-auto">
          <SeletorOrdem ordem={p.ordem} temTermo={p.temTermo} aoMudar={p.aoMudarOrdem} />
        </span>
        <BotaoExportar parametros={p.parametrosBusca} total={p.total} aoErro={p.aoErroExportar} limitado={p.exportarLimitado} />
        <Link
          href={p.hrefAlerta}
          prefetch={false}
          aria-label="Criar alerta por e-mail desta busca"
          title="Receber por e-mail os novos editais desta busca"
          className={`${BOTAO_NEUTRO_PEQUENO} max-lg:h-11`}
        >
          <IconeSino className="size-4" />
          Criar alerta
        </Link>
      </div>
    </div>
  );
}
