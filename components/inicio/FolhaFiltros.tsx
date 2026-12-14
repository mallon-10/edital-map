'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { filtrosAtivos, limparFiltros, normalizarTela, paraParametros } from '@/lib/filtros';
import { numero } from '@/lib/formato';
import type { FiltrosTela, PontoMapa } from '@/lib/tipos';
import { BOTAO_NEUTRO, BOTAO_PRINCIPAL } from '@/components/ui/estilos';
import { categoriaDaBusca } from '@/lib/categorias';
import { IconeFechar, Seta } from './Icones';
import { PainelCategoria, PainelLocal, PainelModalidade, PainelPrazo, PainelPublicacao, PainelValor, rotuloDoLocal, rotuloDoValor } from './PaineisFiltro';
import { PainelOrgao } from './PainelOrgao';

type Props = {
  aberta: boolean;
  filtros: FiltrosTela;
  pontos: PontoMapa[];
  aoAplicar: (f: FiltrosTela) => void;
  aoFechar: () => void;
};

/**
 * Celular: folha que sobe de baixo com os mesmos filtros do computador, cada um recolhido com a escolha de agora à vista.
 * As escolhas ficam num rascunho e só valem no "Ver N editais" (uma busca só). N vem de /api/contagem,
 * que não grava o evento de busca. Fechada, a folha não existe: cada abertura começa um rascunho novo dos filtros que valem.
 */
export function FolhaFiltros({ aberta, ...resto }: Props) {
  return aberta ? <ConteudoFolha {...resto} /> : null;
}

function Secao({ titulo, escolha, aberta = false, children }: { titulo: string; escolha: string | null; aberta?: boolean; children: ReactNode }) {
  return (
    <details open={aberta} className="group border-b border-line last:border-b-0">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 px-4 text-[16px] font-semibold [&::-webkit-details-marker]:hidden">
        {titulo}
        <span className="ml-auto min-w-0 truncate text-sm font-normal text-ink-muted">{escolha}</span>
        <Seta className="size-4 shrink-0 text-ink-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  );
}

function ConteudoFolha({ filtros, pontos, aoAplicar, aoFechar }: Omit<Props, 'aberta'>) {
  const [rascunho, setRascunho] = useState<FiltrosTela>(filtros);
  const [total, setTotal] = useState<number | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const parametros = paraParametros(rascunho).toString();

  // Aberta, a página de baixo não rola; ao fechar, o foco volta para quem abriu (o botão "Filtros").
  // Vem antes do efeito que leva o foco ao título, para guardar o foco de antes de abrir.
  useEffect(() => {
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const raiz = document.documentElement;
    const overflow = raiz.style.overflow;
    raiz.style.overflow = 'hidden';
    return () => {
      raiz.style.overflow = overflow;
      antes?.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => {
    titulo.current?.focus();
  }, []);

  // A folha é só do celular: se a tela passa a ter a largura do computador, ela fecha (e a página volta a rolar).
  useEffect(() => {
    const computador = window.matchMedia('(min-width: 1024px)');
    if (computador.matches) {
      aoFechar();
      return;
    }
    const mudou = (e: MediaQueryListEvent) => {
      if (e.matches) aoFechar();
    };
    computador.addEventListener('change', mudou);
    return () => computador.removeEventListener('change', mudou);
  }, [aoFechar]);

  // Quantos editais o rascunho traria (espera o toque parar por 300 ms).
  useEffect(() => {
    setTotal(null);
    const controle = new AbortController();
    const espera = setTimeout(() => {
      fetch(`/api/contagem?${parametros}`, { signal: controle.signal })
        .then((r) => (r.ok ? (r.json() as Promise<{ total?: unknown }>) : null))
        .then((c) => setTotal(typeof c?.total === 'number' ? c.total : null))
        .catch(() => undefined);
    }, 300);
    return () => {
      clearTimeout(espera);
      controle.abort();
    };
  }, [parametros]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) aoFechar();
    };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [aoFechar]);

  const mudar = (f: FiltrosTela) => setRascunho(normalizarTela(f));
  const n = rascunho.modalidades.length;
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end lg:hidden">
      <div aria-hidden="true" onClick={aoFechar} className="absolute inset-0 bg-ink/40 motion-safe:animate-aparecer" />
      <div role="dialog" aria-modal="true" aria-labelledby="folha-filtros-titulo" className="relative flex max-h-[88dvh] flex-col rounded-t-lg bg-raised motion-safe:animate-subir">
        <div className="flex shrink-0 items-center justify-between border-b border-line py-1.5 pl-4 pr-1.5">
          <h2 id="folha-filtros-titulo" ref={titulo} tabIndex={-1} className="text-[17px] font-semibold outline-none">
            Filtros
          </h2>
          <button type="button" onClick={aoFechar} aria-label="Fechar filtros" className="flex size-11 items-center justify-center rounded-sm text-ink-muted">
            <IconeFechar className="size-5" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <Secao titulo="Local" escolha={rotuloDoLocal(rascunho) ?? 'Todo o Brasil'} aberta={filtrosAtivos(filtros) === 0}>
            <PainelLocal filtros={rascunho} pontos={pontos} aoMudar={mudar} />
          </Secao>
          <Secao titulo="Categoria" escolha={categoriaDaBusca(rascunho.q)?.nome ?? null}>
            <PainelCategoria filtros={rascunho} aoMudar={mudar} />
          </Secao>
          <Secao titulo="Valor estimado" escolha={rotuloDoValor(rascunho)}>
            <PainelValor filtros={rascunho} aoMudar={mudar} />
          </Secao>
          <Secao titulo="Prazo de encerramento" escolha={rascunho.dias ? `Até ${rascunho.dias} dias` : null}>
            <PainelPrazo filtros={rascunho} aoMudar={mudar} />
          </Secao>
          <Secao titulo="Publicação" escolha={rascunho.publicadaHa ? `Últimos ${rascunho.publicadaHa} dias` : null}>
            <PainelPublicacao filtros={rascunho} aoMudar={mudar} />
          </Secao>
          <Secao titulo="Modalidade" escolha={n ? `${n} ${n === 1 ? 'escolhida' : 'escolhidas'}` : null}>
            <PainelModalidade filtros={rascunho} aoMudar={mudar} />
          </Secao>
          <Secao titulo="Órgão comprador" escolha={rascunho.orgao?.nome ?? null}>
            <PainelOrgao orgao={rascunho.orgao} aoEscolher={(orgao) => mudar({ ...rascunho, orgao })} />
          </Secao>
          <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 text-[16px] font-semibold">
            <span className="flex-1">
              Exclusivo para ME/EPP
              <span className="block text-[13px] font-normal text-ink-muted">Itens só para micro e pequenas empresas</span>
            </span>
            <input type="checkbox" checked={rascunho.soMeEpp} onChange={() => mudar({ ...rascunho, soMeEpp: !rascunho.soMeEpp })} className="size-5 accent-ink" />
          </label>
        </div>
        <div className="flex shrink-0 gap-2 border-t border-line px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3">
          <button type="button" onClick={() => setRascunho(limparFiltros(rascunho))} disabled={filtrosAtivos(rascunho) === 0} className={BOTAO_NEUTRO}>
            Limpar filtros
          </button>
          <button
            type="button"
            onClick={() => {
              aoAplicar(rascunho);
              aoFechar();
            }}
            className={`${BOTAO_PRINCIPAL} flex-1`}
          >
            {total === null ? 'Ver editais' : `Ver ${numero(total)} ${total === 1 ? 'edital' : 'editais'}`}
          </button>
        </div>
      </div>
    </div>
  );
}
