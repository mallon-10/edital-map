'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { CATEGORIAS, categoriaDaBusca } from '@/lib/categorias';
import { MODALIDADES, PRAZOS_DIAS, PUBLICADOS_DIAS, RAIOS_KM, UFS_ORDENADAS, ufIgnoradaPeloRaio, VALORES } from '@/lib/filtros';
import { NOMES_UF } from '@/lib/estados';
import { moedaCurta, numero } from '@/lib/formato';
import type { Cidade, FiltrosTela, PontoMapa } from '@/lib/tipos';
import { IconeCheck, Lupa, Seta } from './Icones';

/**
 * Controles de cada filtro, sem a moldura: no computador abrem em painéis (BarraFiltros); no celular ficam abertos na folha
 * (FolhaFiltros). Os dois usam os mesmos, para nunca divergirem.
 */
export type PropsPainel = { filtros: FiltrosTela; aoMudar: (f: FiltrosTela) => void };

const MAX_MUNICIPIOS = 40;
const CAMPO = 'h-11 w-full rounded-sm border border-line-strong/50 bg-raised text-[16px] lg:h-10 lg:text-sm';
const OPCAO = 'flex min-h-11 w-full items-center justify-between gap-2 rounded-xs px-2.5 py-1.5 text-left text-[15px] hover:bg-sunken lg:min-h-9 lg:text-sm';

/** Valor redondo curto: "R$ 1 mi" (moedaCurta escreveria "R$ 1,00 mi"). */
export const valorCurto = (v: number) => (moedaCurta(v) ?? '').replace(/,00(?=\s)/, '');

/** Minúsculas e sem acento, para procurar por nome. */
const normalizar = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function rotuloDoValor(f: Pick<FiltrosTela, 'valorMin' | 'valorMax'>): string | null {
  if (f.valorMin && f.valorMax) return `${valorCurto(f.valorMin)} a ${valorCurto(f.valorMax)}`;
  if (f.valorMin) return `Acima de ${valorCurto(f.valorMin)}`;
  if (f.valorMax) return `Até ${valorCurto(f.valorMax)}`;
  return null;
}

export function rotuloDoLocal(f: FiltrosTela): string | null {
  if (f.cidade) return `${f.cidade.nome}/${f.cidade.uf}${f.raio ? ` + ${f.raio} km` : ''}`;
  return f.uf ? (NOMES_UF[f.uf] ?? f.uf) : null;
}

/** Select com a seta do sistema visual (a lista de opções é a do navegador). */
function Select({ rotulo, valor, aoMudar, desabilitado = false, children }: {
  rotulo: string; valor: string; aoMudar: (v: string) => void; desabilitado?: boolean; children: ReactNode;
}) {
  return (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-[13px] font-medium text-ink-muted">
      {rotulo}
      <span className="relative">
        <select
          value={valor}
          disabled={desabilitado}
          onChange={(e) => aoMudar(e.target.value)}
          className={`${CAMPO} appearance-none truncate pl-3 pr-9 font-medium text-ink disabled:cursor-not-allowed disabled:bg-sunken disabled:text-ink-muted`}
        >
          {children}
        </select>
        <Seta className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
      </span>
    </label>
  );
}

/** Uma escolha entre poucas, em botões lado a lado (prazo, publicação). */
function Opcoes({ rotulo, opcoes, valor, aoMudar }: { rotulo: string; opcoes: ReadonlyArray<{ valor: number | null; texto: string }>; valor: number | null; aoMudar: (v: number | null) => void }) {
  return (
    <div role="group" aria-label={rotulo} className="flex flex-col gap-0.5">
      {opcoes.map((o) => (
        <button key={o.texto} type="button" aria-pressed={valor === o.valor} onClick={() => aoMudar(o.valor)} className={`${OPCAO} ${valor === o.valor ? 'font-semibold' : ''}`}>
          {o.texto}
          {valor === o.valor ? <IconeCheck className="size-4 shrink-0 text-mata" /> : null}
        </button>
      ))}
    </div>
  );
}

function CampoBusca({ valor, aoMudar, rotulo }: { valor: string; aoMudar: (v: string) => void; rotulo: string }) {
  return (
    <span className="relative block">
      <Lupa className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" />
      <input type="search" value={valor} onChange={(e) => aoMudar(e.target.value)} placeholder={rotulo} aria-label={rotulo} autoComplete="off" className={`${CAMPO} pl-9 pr-2`} />
    </span>
  );
}

/** Estado, município (os que têm editais nesta busca, mais editais primeiro) e o raio em volta dele. */
export function PainelLocal({ filtros, pontos, aoMudar }: PropsPainel & { pontos: PontoMapa[] }) {
  const [busca, setBusca] = useState('');
  const ordenados = useMemo(
    () => [...pontos].sort((a, b) => b.qtd - a.qtd || a.nome.localeCompare(b.nome, 'pt-BR')).map((p) => ({ p, chave: normalizar(p.nome) })),
    [pontos],
  );
  const { cidade } = filtros;
  const termo = normalizar(busca.trim());
  const achados = ordenados.filter((o) => (!termo || o.chave.includes(termo)) && (!filtros.uf || filtros.raio || o.p.uf === filtros.uf));
  const escolher = (c: Cidade | null) => aoMudar({ ...filtros, cidade: c });
  return (
    <div className="flex flex-col gap-3">
      <Select rotulo="Estado" valor={filtros.uf} aoMudar={(uf) => aoMudar({ ...filtros, uf, cidade: null })}>
        <option value="">Todo o Brasil</option>
        {UFS_ORDENADAS.map((u) => (
          <option key={u} value={u}>
            {NOMES_UF[u] ?? u}
          </option>
        ))}
      </Select>
      <Select
        rotulo={cidade ? `Distância de ${cidade.nome}` : 'Distância (escolha um município)'}
        valor={cidade && filtros.raio ? String(filtros.raio) : ''}
        desabilitado={!cidade}
        aoMudar={(v) => aoMudar({ ...filtros, raio: v ? Number(v) : null })}
      >
        <option value="">Só o município</option>
        {RAIOS_KM.map((km) => (
          <option key={km} value={km}>
            Até {km} km
          </option>
        ))}
      </Select>
      {ufIgnoradaPeloRaio(filtros) ? <p className="text-xs text-ink-muted">Com distância, a busca atravessa a divisa do estado.</p> : null}
      <div className="flex flex-col gap-1.5">
        <p className="text-[13px] font-medium text-ink-muted">Município</p>
        <CampoBusca valor={busca} aoMudar={setBusca} rotulo="Buscar município" />
        <div className="flex max-h-56 flex-col gap-0.5 overflow-y-auto overscroll-contain">
          <button type="button" onClick={() => escolher(null)} aria-current={cidade ? undefined : 'true'} className={`${OPCAO} ${cidade ? '' : 'font-semibold'}`}>
            Todos os municípios
          </button>
          {achados.slice(0, MAX_MUNICIPIOS).map(({ p }) => (
            <button
              key={p.codigo_ibge}
              type="button"
              onClick={() => escolher({ ibge: p.codigo_ibge, nome: p.nome, uf: p.uf })}
              aria-current={cidade?.ibge === p.codigo_ibge ? 'true' : undefined}
              className={`${OPCAO} ${cidade?.ibge === p.codigo_ibge ? 'bg-sunken font-semibold' : ''}`}
            >
              <span className="truncate">
                {p.nome}/{p.uf}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-ink-muted">{numero(p.qtd)}</span>
            </button>
          ))}
          {achados.length === 0 ? <p className="px-2 py-2 text-sm text-ink-muted">Nenhum município com editais abertos e esse nome.</p> : null}
          {achados.length > MAX_MUNICIPIOS ? (
            <p className="px-2 py-1.5 text-xs text-ink-muted">
              Mostrando {MAX_MUNICIPIOS} de {numero(achados.length)}. Digite para encontrar.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Categoria = assunto do site: escolher uma troca o termo da busca. */
export function PainelCategoria({ filtros, aoMudar }: PropsPainel) {
  const [busca, setBusca] = useState('');
  const atual = categoriaDaBusca(filtros.q);
  const termo = normalizar(busca.trim());
  const lista = CATEGORIAS.filter((c) => !termo || normalizar(c.nome).includes(termo) || normalizar(c.termo).includes(termo));
  return (
    <div className="flex flex-col gap-2">
      <CampoBusca valor={busca} aoMudar={setBusca} rotulo="Buscar categoria" />
      <div className="flex max-h-72 flex-col gap-0.5 overflow-y-auto overscroll-contain">
        {atual ? (
          <button type="button" onClick={() => aoMudar({ ...filtros, q: '' })} className={OPCAO}>
            Todas as categorias
          </button>
        ) : null}
        {lista.map((c) => (
          <button key={c.slug} type="button" onClick={() => aoMudar({ ...filtros, q: c.termo })} aria-pressed={atual?.slug === c.slug} className={`${OPCAO} ${atual?.slug === c.slug ? 'bg-sunken font-semibold' : ''}`}>
            {c.nome}
            {atual?.slug === c.slug ? <IconeCheck className="size-4 shrink-0 text-mata" /> : null}
          </button>
        ))}
        {lista.length === 0 ? <p className="px-2 py-2 text-sm text-ink-muted">Nenhuma categoria com esse nome. Use o campo de busca no topo.</p> : null}
      </div>
    </div>
  );
}

export function PainelValor({ filtros, aoMudar }: PropsPainel) {
  const { valorMin, valorMax } = filtros;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <Select rotulo="De" valor={valorMin ? String(valorMin) : ''} aoMudar={(v) => aoMudar({ ...filtros, valorMin: v ? Number(v) : null })}>
          <option value="">Sem mínimo</option>
          {VALORES.filter((v) => !valorMax || v < valorMax).map((v) => (
            <option key={v} value={v}>
              {valorCurto(v)}
            </option>
          ))}
        </Select>
        <Select rotulo="Até" valor={valorMax ? String(valorMax) : ''} aoMudar={(v) => aoMudar({ ...filtros, valorMax: v ? Number(v) : null })}>
          <option value="">Sem máximo</option>
          {VALORES.filter((v) => !valorMin || v > valorMin).map((v) => (
            <option key={v} value={v}>
              {valorCurto(v)}
            </option>
          ))}
        </Select>
      </div>
      <p className="text-xs text-ink-muted">Com faixa de valor, saem da lista os editais em que o órgão não informou o valor.</p>
    </div>
  );
}

export function PainelModalidade({ filtros, aoMudar }: PropsPainel) {
  return (
    <fieldset className="flex flex-col gap-0.5">
      <legend className="sr-only">Modalidade</legend>
      {MODALIDADES.map((m) => {
        const marcada = filtros.modalidades.includes(m.id);
        return (
          <label key={m.id} className={`${OPCAO} cursor-pointer justify-start gap-2.5`}>
            <input
              type="checkbox"
              checked={marcada}
              onChange={() => aoMudar({ ...filtros, modalidades: marcada ? filtros.modalidades.filter((id) => id !== m.id) : [...filtros.modalidades, m.id] })}
              className="size-4 accent-ink"
            />
            {m.nome}
          </label>
        );
      })}
    </fieldset>
  );
}

export function PainelPrazo({ filtros, aoMudar }: PropsPainel) {
  return (
    <Opcoes
      rotulo="Prazo de encerramento"
      valor={filtros.dias}
      opcoes={[{ valor: null, texto: 'Qualquer prazo' }, ...PRAZOS_DIAS.map((d) => ({ valor: d, texto: `Encerra em até ${d} dias` }))]}
      aoMudar={(dias) => aoMudar({ ...filtros, dias })}
    />
  );
}

export function PainelPublicacao({ filtros, aoMudar }: PropsPainel) {
  return (
    <Opcoes
      rotulo="Data de publicação"
      valor={filtros.publicadaHa}
      opcoes={[{ valor: null, texto: 'Qualquer data' }, ...PUBLICADOS_DIAS.map((d) => ({ valor: d, texto: `Últimos ${d} dias` }))]}
      aoMudar={(publicadaHa) => aoMudar({ ...filtros, publicadaHa })}
    />
  );
}
