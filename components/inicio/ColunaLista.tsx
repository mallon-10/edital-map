'use client';

import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import { CardEdital } from '@/components/edital/CardEdital';
import { BOTAO_NEUTRO } from '@/components/ui/estilos';
import { FONTE_COBERTURA } from '@/lib/cobertura';
import { posicaoNoMeio } from '@/lib/inicio';
import { segmentoDaBusca } from '@/lib/rastreio';
import type { EditalResumo, FiltrosTela, ResultadoBusca } from '@/lib/tipos';
import { urlDaBusca } from '@/lib/urlBusca';
import { BloqueioBusca } from './BloqueioBusca';
import { EstadoVazio } from './EstadoVazio';

type Props = {
  resultado: ResultadoBusca;
  agora: Date;
  /** Filtros aplicados (o estado vazio propõe outras buscas a partir deles). */
  filtros: FiltrosTela;
  carregandoLista: boolean;
  erro: string | null;
  /** Erro ou aviso do Exportar (o botão fica no cabeçalho dos resultados; o aviso, aqui). */
  erroExportar: string | null;
  /** Próxima página sendo pedida (lista que carrega ao rolar) e o erro dela. */
  carregandoMais: boolean;
  erroMais: string | null;
  /** Mouse sobre um card: acende o ponto dele no mapa. */
  aoSelecionar: (e: EditalResumo) => void;
  /** Pede a próxima página (o fim da lista apareceu na tela, ou o botão "Carregar mais"). */
  aoCarregarMais: () => void;
  /** Link antigo com uma página além do fim: volta ao começo da busca. */
  aoRecomecar: () => void;
  /** Sugestão do estado vazio: outra busca. */
  aoAplicar: (f: FiltrosTela) => void;
  /** Cartão no meio da lista, depois do 5º edital. */
  noMeio?: ReactNode;
  /** Oferta do Pro da busca, antes dos editais. Fica montada durante a busca: quem decide se aparece é ela. */
  oferta?: ReactNode;
};

/** Cartões cinza que pulsam no lugar da lista enquanto a busca responde, com a mesma altura dos de verdade. */
function Esqueleto() {
  return (
    <>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} data-esqueleto aria-hidden="true" className="flex animate-pulse flex-col gap-3 rounded-lg border border-line bg-raised p-4 motion-reduce:animate-none">
          <span className="block h-3.5 w-40 rounded-xs bg-sunken" />
          <span className="block h-5 w-4/5 rounded-xs bg-sunken" />
          <span className="block h-4 w-1/2 rounded-xs bg-sunken" />
          <span className="mt-1 flex justify-between border-t border-line pt-3">
            <span className="block h-8 w-24 rounded-xs bg-sunken" />
            <span className="block h-8 w-24 rounded-xs bg-sunken" />
          </span>
        </div>
      ))}
    </>
  );
}

/**
 * Fim da lista: quando chega perto da tela (800 px antes), pede a próxima página. O botão "Carregar mais" faz o mesmo
 * (teclado, leitor de tela, ou se o observador não existir) e "Tentar de novo" aparece se o pedido falhar.
 */
function FimDaLista({ total, mostrados, carregando, erro, aoCarregarMais }: {
  total: number; mostrados: number; carregando: boolean; erro: string | null; aoCarregarMais: () => void;
}) {
  const alvo = useRef<HTMLDivElement>(null);
  const tem = mostrados < total;
  useEffect(() => {
    const el = alvo.current;
    if (!el || !tem || erro || typeof IntersectionObserver === 'undefined') return;
    const observador = new IntersectionObserver((itens) => {
      if (itens.some((i) => i.isIntersecting)) aoCarregarMais();
    }, { rootMargin: '800px 0px' });
    observador.observe(el);
    return () => observador.disconnect();
  }, [tem, erro, aoCarregarMais, mostrados]);
  if (!tem) {
    return mostrados > 0 ? (
      <p className="py-3 text-center text-[13px] text-ink-muted">{mostrados === 1 ? 'Esse é o único edital.' : `Esses são todos os ${mostrados.toLocaleString('pt-BR')} editais.`}</p>
    ) : null;
  }
  return (
    <div ref={alvo} className="flex flex-col items-center gap-2 py-3">
      {erro ? <p role="alert" className="text-sm text-pin-strong">{erro}</p> : null}
      <button type="button" onClick={aoCarregarMais} aria-busy={carregando} className={BOTAO_NEUTRO}>
        {carregando ? 'Carregando mais editais…' : erro ? 'Tentar de novo' : `Carregar mais (${(total - mostrados).toLocaleString('pt-BR')} restantes)`}
      </button>
    </div>
  );
}

const AVISO = 'rounded-md bg-pin-soft px-4 py-3 text-sm text-pin-strong';

/** Os cards, que vão chegando ao rolar (quem rola é a página), com o cadeado da pesquisa grátis e o estado vazio. */
export function ColunaLista(p: Props) {
  const { editais, total, bloqueados = 0 } = p.resultado;
  const buscando = p.carregandoLista;
  const vazia = editais.length === 0 && !buscando && !p.erro;
  return (
    <div className="flex flex-col gap-3">
      {p.oferta ? <div className={buscando ? 'hidden' : 'contents'}>{p.oferta}</div> : null}
      {p.erro ? <p role="alert" className={AVISO}>{p.erro}</p> : null}
      {p.erroExportar ? <p role="alert" className={AVISO}>{p.erroExportar}</p> : null}
      <div aria-busy={buscando} className="flex flex-col gap-3">
        {vazia && total > 0 ? (
          <div className="flex flex-col items-start gap-3 rounded-lg border border-line bg-raised p-5">
            <p className="text-ink-muted">Esta página não tem editais.</p>
            <button type="button" onClick={p.aoRecomecar} className={BOTAO_NEUTRO}>
              Ver do começo
            </button>
          </div>
        ) : null}
        {vazia && total === 0 ? <EstadoVazio filtros={p.filtros} aoAplicar={p.aoAplicar} /> : null}
        {buscando ? (
          <Esqueleto />
        ) : (
          editais.map((e, i) => (
            <Fragment key={e.id}>
              <CardEdital edital={e} agora={p.agora} aoSelecionar={() => p.aoSelecionar(e)} />
              {!bloqueados && i === posicaoNoMeio(editais.length) ? p.noMeio : null}
            </Fragment>
          ))
        )}
        {vazia ? p.noMeio : null}
        {bloqueados > 0 && !buscando ? <BloqueioBusca bloqueados={bloqueados} termo={segmentoDaBusca(p.filtros.q)} voltar={urlDaBusca(p.filtros)} /> : null}
        {bloqueados > 0 && !buscando ? p.noMeio : null}
        {vazia || buscando || bloqueados > 0 ? null : (
          <FimDaLista total={total} mostrados={editais.length} carregando={p.carregandoMais} erro={p.erroMais} aoCarregarMais={p.aoCarregarMais} />
        )}
        <p className="px-1 pb-2 pt-1 text-center text-xs text-ink-muted">{FONTE_COBERTURA}</p>
      </div>
    </div>
  );
}
