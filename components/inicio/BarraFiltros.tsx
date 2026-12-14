'use client';

import type { Dispatch } from 'react';
import { categoriaDaBusca } from '@/lib/categorias';
import { filtrosAtivos, limparFiltros } from '@/lib/filtros';
import type { FiltrosTela, PontoMapa } from '@/lib/tipos';
import type { Vista } from '@/lib/urlBusca';
import { chip } from './estilos';
import { IconeColunas, IconeFiltro, IconeLista, IconeMapa } from './Icones';
import { PainelCategoria, PainelLocal, PainelModalidade, PainelPrazo, PainelPublicacao, PainelValor, rotuloDoLocal, rotuloDoValor } from './PaineisFiltro';
import { PainelOrgao } from './PainelOrgao';
import { Popover } from './Popover';

type Props = { filtros: FiltrosTela; pontos: PontoMapa[]; aoMudar: (f: FiltrosTela) => void };

/** Computador: um botão por filtro; o escolhido aparece no próprio botão. ME/EPP liga e desliga direto. */
export function BarraFiltros({ filtros, pontos, aoMudar }: Props) {
  const local = rotuloDoLocal(filtros);
  const categoria = categoriaDaBusca(filtros.q);
  const valor = rotuloDoValor(filtros);
  const n = filtros.modalidades.length;
  return (
    <div role="group" aria-label="Filtros" className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
      <Popover nome="Local" ativo={Boolean(local)} rotulo={<span className="max-w-[13rem] truncate">{local ?? 'Local'}</span>} largo>
        <PainelLocal filtros={filtros} pontos={pontos} aoMudar={aoMudar} />
      </Popover>
      <Popover nome="Categoria" ativo={Boolean(categoria)} rotulo={<span className="max-w-[12rem] truncate">{categoria?.nome ?? 'Categoria'}</span>} largo>
        {(fechar) => (
          <PainelCategoria
            filtros={filtros}
            aoMudar={(f) => {
              aoMudar(f);
              fechar();
            }}
          />
        )}
      </Popover>
      <Popover nome="Valor estimado" ativo={Boolean(valor)} rotulo={valor ?? 'Valor'} largo>
        <PainelValor filtros={filtros} aoMudar={aoMudar} />
      </Popover>
      <Popover nome="Modalidade" ativo={n > 0} rotulo={n ? `Modalidade (${n})` : 'Modalidade'}>
        <PainelModalidade filtros={filtros} aoMudar={aoMudar} />
      </Popover>
      <Popover nome="Prazo de encerramento" ativo={Boolean(filtros.dias)} rotulo={filtros.dias ? `Encerra em ${filtros.dias} dias` : 'Prazo'}>
        {(fechar) => (
          <PainelPrazo
            filtros={filtros}
            aoMudar={(f) => {
              aoMudar(f);
              fechar();
            }}
          />
        )}
      </Popover>
      <Popover nome="Data de publicação" ativo={Boolean(filtros.publicadaHa)} rotulo={filtros.publicadaHa ? `Últimos ${filtros.publicadaHa} dias` : 'Publicação'}>
        {(fechar) => (
          <PainelPublicacao
            filtros={filtros}
            aoMudar={(f) => {
              aoMudar(f);
              fechar();
            }}
          />
        )}
      </Popover>
      <Popover nome="Órgão comprador" ativo={Boolean(filtros.orgao)} rotulo={<span className="max-w-[12rem] truncate">{filtros.orgao?.nome ?? 'Órgão'}</span>} largo>
        {(fechar) => (
          <PainelOrgao
            orgao={filtros.orgao}
            aoEscolher={(orgao) => {
              aoMudar({ ...filtros, orgao });
              fechar();
            }}
          />
        )}
      </Popover>
      <button
        type="button"
        aria-pressed={filtros.soMeEpp}
        title="Só editais com itens exclusivos para microempresa e empresa de pequeno porte"
        onClick={() => aoMudar({ ...filtros, soMeEpp: !filtros.soMeEpp })}
        className={chip(filtros.soMeEpp)}
      >
        Exclusivo ME/EPP
      </button>
      {filtrosAtivos(filtros) > 0 ? (
        <button type="button" onClick={() => aoMudar(limparFiltros(filtros))} className="h-9 rounded-sm px-2.5 text-sm font-medium text-ink-muted underline-offset-4 hover:text-ink hover:underline">
          Limpar
        </button>
      ) : null}
    </div>
  );
}

const VISTAS: ReadonlyArray<{ id: Vista; rotulo: string; Icone: typeof IconeLista }> = [
  { id: 'lista', rotulo: 'Lista', Icone: IconeLista },
  { id: 'combinada', rotulo: 'Lista e mapa', Icone: IconeColunas },
  { id: 'mapa', rotulo: 'Mapa', Icone: IconeMapa },
];

/** Computador: lista, lista com mapa ou só o mapa. */
export function SeletorVista({ vista, aoMudar }: { vista: Vista; aoMudar: Dispatch<Vista> }) {
  return (
    <div role="group" aria-label="Como ver os resultados" className="flex shrink-0 rounded-sm border border-line-strong/50 bg-raised p-0.5">
      {VISTAS.map(({ id, rotulo, Icone }) => (
        <button
          key={id}
          type="button"
          aria-pressed={vista === id}
          aria-label={rotulo}
          title={rotulo}
          onClick={() => aoMudar(id)}
          className={`flex h-[30px] w-9 items-center justify-center rounded-xs transition-colors ${vista === id ? 'bg-ink text-surface' : 'text-ink-muted hover:bg-sunken hover:text-ink'}`}
        >
          <Icone className="size-4" />
        </button>
      ))}
    </div>
  );
}

/** Celular: "Filtros (n)", que abre a folha, e os três atalhos que se ligam com um toque. A fila rola para o lado. */
export function FiltrosRapidos({ filtros, aoMudar, aoAbrir }: { filtros: FiltrosTela; aoMudar: (f: FiltrosTela) => void; aoAbrir: () => void }) {
  const n = filtrosAtivos(filtros);
  return (
    <div role="group" aria-label="Filtros" className="sem-barra flex min-w-0 flex-1 items-center gap-2 overflow-x-auto">
      <button type="button" onClick={aoAbrir} aria-haspopup="dialog" className={chip(n > 0, true)}>
        <IconeFiltro className="size-4" />
        {n > 0 ? `Filtros (${n})` : 'Filtros'}
      </button>
      <button type="button" aria-pressed={filtros.dias === 7} onClick={() => aoMudar({ ...filtros, dias: filtros.dias === 7 ? null : 7 })} className={chip(filtros.dias === 7, true)}>
        Encerra em 7 dias
      </button>
      <button
        type="button"
        aria-pressed={filtros.publicadaHa === 3}
        onClick={() => aoMudar({ ...filtros, publicadaHa: filtros.publicadaHa === 3 ? null : 3 })}
        className={chip(filtros.publicadaHa === 3, true)}
      >
        Novas
      </button>
      <button type="button" aria-pressed={filtros.soMeEpp} onClick={() => aoMudar({ ...filtros, soMeEpp: !filtros.soMeEpp })} className={chip(filtros.soMeEpp, true)}>
        ME/EPP
      </button>
    </div>
  );
}
