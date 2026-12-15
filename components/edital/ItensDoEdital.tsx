'use client';

import { useMemo, useRef, useState } from 'react';
import { BOTAO_NEUTRO_PEQUENO, CAMPO } from '@/components/ui/estilos';
import { numero } from '@/lib/formato';
import { filtrarItens } from '@/lib/itensBusca';
import type { ItemEdital } from '@/lib/tipos';
import type { ChaveCompra } from '@/worker/mapear';
import { Lupa } from '@/components/inicio/Icones';
import { useItens } from './DoPncp';
import { ItemOrganizado } from './ItemOrganizado';

const PRIMEIROS = 50;
const TODOS = 2000;
const AVISO = 'text-[15px] text-ink-muted';

type Props = { compra: ChaveCompra; /** Link antigo ?itens=todos: já começa com todos. */ todos: boolean; totalResumo: number };

/**
 * Itens e lotes, lidos do PNCP no navegador: tabela com número, descrição (especificação recolhida), quantidade, unidade,
 * valores, e uma pesquisa. Começa com os 50 primeiros; "Carregar todos" traz o resto sem sair da página.
 */
export function ItensDoEdital({ compra, todos, totalResumo }: Props) {
  const [limite, setLimite] = useState(todos ? TODOS : PRIMEIROS);
  const [termo, setTermo] = useState('');
  const chegou = useItens(compra, limite);
  // Enquanto o resto carrega, a tabela continua com o que já estava na tela.
  const ultimos = useRef<ItemEdital[] | null>(null);
  if (chegou) ultimos.current = chegou;
  const itens = chegou ?? (chegou === undefined ? ultimos.current : null);
  const carregandoMais = chegou === undefined && ultimos.current !== null;
  const filtrados = useMemo(() => (itens ? filtrarItens(itens, termo) : []), [itens, termo]);

  if (itens === undefined || (itens === null && chegou === undefined)) return <p role="status" className={AVISO}>Carregando os itens do PNCP…</p>;
  if (itens === null) return <p className={AVISO}>Itens indisponíveis agora. O PNCP não respondeu: veja no edital oficial ou tente de novo em alguns minutos.</p>;
  if (itens.length === 0) return <p className={AVISO}>O PNCP ainda não trouxe os itens deste edital. Veja no edital oficial.</p>;

  // O total vem do resumo gravado pelo worker; sem resumo ainda, do que o PNCP devolveu agora.
  const total = Math.max(totalResumo, itens.length);
  const faltam = total > itens.length && limite < TODOS;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="relative w-full max-w-sm">
          <Lupa className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
          <label htmlFor="busca-itens" className="sr-only">
            Pesquisar nos itens
          </label>
          <input id="busca-itens" type="search" value={termo} onChange={(e) => setTermo(e.target.value)} placeholder="Pesquisar nos itens" className={`${CAMPO} pl-9`} />
        </div>
        <p aria-live="polite" className="text-sm text-ink-muted">
          {termo.trim()
            ? `${numero(filtrados.length)} de ${numero(itens.length)} ${itens.length === 1 ? 'item' : 'itens'}${faltam ? ' carregados' : ''}`
            : `${numero(itens.length)} de ${numero(total)} ${total === 1 ? 'item' : 'itens'}`}
        </p>
      </div>
      <div className="hidden grid-cols-[2.5rem_minmax(0,1fr)_5.5rem_5rem_8rem_8rem] gap-x-3 border-b border-line pb-2 text-xs font-medium text-ink-muted xl:grid" aria-hidden="true">
        <span>Nº</span>
        <span>Descrição</span>
        <span className="text-right">Qtd.</span>
        <span>Unidade</span>
        <span className="text-right">Valor unitário</span>
        <span className="text-right">Valor total</span>
      </div>
      {filtrados.length ? (
        <ol className="-mt-3 flex flex-col">
          {filtrados.map((i) => (
            <ItemOrganizado key={i.numero} item={i} />
          ))}
        </ol>
      ) : (
        <p className={AVISO}>Nenhum item com “{termo.trim()}”{faltam ? ' entre os carregados' : ''}.</p>
      )}
      {faltam ? (
        <button type="button" onClick={() => setLimite(TODOS)} aria-busy={carregandoMais} className={`${BOTAO_NEUTRO_PEQUENO} self-start`}>
          {carregandoMais ? 'Carregando os itens…' : `Carregar todos os ${numero(total)} itens`}
        </button>
      ) : null}
      {limite >= TODOS && total > itens.length ? (
        <p className="text-sm text-ink-muted">
          Mostrando os {numero(itens.length)} primeiros de {numero(total)} itens. Os demais estão no edital oficial.
        </p>
      ) : null}
    </div>
  );
}
