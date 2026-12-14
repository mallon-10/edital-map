'use client';

import Link from 'next/link';
import { useEffect, useId, useMemo, useState } from 'react';
import { ChamadaPro } from '@/components/ChamadaPro';
import { chip } from '@/components/inicio/estilos';
import { IconeCheck, IconeFechar, IconePredio, IconeSomar } from '@/components/inicio/Icones';
import { BOTAO_NEUTRO, BOTAO_PRINCIPAL, CAMPO } from '@/components/ui/estilos';
import { hrefAlertaDaBusca } from '@/lib/alertaDaBusca';
import type { RespostaCnpj } from '@/lib/cliente/cnpj';
import { buscaDosProdutos } from '@/lib/cnpj';
import type { Contado, Diagnostico } from '@/lib/diagnostico';
import { NOMES_UF } from '@/lib/estados';
import { FILTROS_VAZIOS } from '@/lib/filtros';
import { moedaCurta, numero } from '@/lib/formato';
import { ASSUNTOS } from '@/lib/seo/assuntos';
import { urlDaBusca } from '@/lib/urlBusca';

type Props = {
  r: RespostaCnpj;
  /** Página inicial: aplica a busca ali mesmo. Sem isto (página /cnpj), o botão é um link para a busca. */
  aoVer?: (q: string, uf: string) => void;
};

type Estado = { tipo: 'nada' } | { tipo: 'carregando' } | { tipo: 'pronto'; d: Diagnostico } | { tipo: 'erro' };

const maiuscula = (t: string) => t.replace(/^./, (c) => c.toLocaleUpperCase('pt-BR'));

function Ranking({ titulo, itens }: { titulo: string; itens: Contado[] }) {
  if (itens.length === 0) return null;
  return (
    <div className="min-w-0 flex-1">
      <h4 className="mb-1 text-[13px] font-medium text-ink-muted">{titulo}</h4>
      <ul className="flex flex-col gap-1 text-sm">
        {itens.map((i) => (
          <li key={i.nome} className="flex justify-between gap-3">
            <span className="truncate">{i.nome}</span>
            <span className="shrink-0 font-medium tabular-nums">{numero(i.qtd)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Resultado do diagnóstico: o que há aberto hoje para o que a empresa vende. Só números do banco. */
function Numeros({ d }: { d: Diagnostico }) {
  const valor = moedaCurta(d.valor);
  const cartoes = [
    { rotulo: d.total === 1 ? 'edital aberto' : 'editais abertos', valor: numero(d.total) },
    ...(valor ? [{ rotulo: 'em valores estimados', valor }] : []),
    ...(d.novasEmSete ? [{ rotulo: 'publicados em 7 dias', valor: numero(d.novasEmSete) }] : []),
    ...(d.encerramEmSete ? [{ rotulo: 'encerram em 7 dias', valor: numero(d.encerramEmSete) }] : []),
  ];
  return (
    <div className="flex flex-col gap-4 motion-safe:animate-entrar">
      <dl className="flex flex-wrap gap-x-8 gap-y-3">
        {cartoes.map((c) => (
          <div key={c.rotulo} className="flex flex-col">
            <dt className="order-2 text-[13px] text-ink-muted">{c.rotulo}</dt>
            <dd className="order-1 text-[22px] font-semibold leading-tight tabular-nums">{c.valor}</dd>
          </div>
        ))}
      </dl>
      {d.orgaos.length > 1 ? (
        <div className="flex flex-col gap-4 sm:flex-row sm:gap-8">
          <Ranking titulo="Quem mais compra agora" itens={d.orgaos} />
          <Ranking titulo="Onde" itens={d.municipios} />
        </div>
      ) : null}
      {d.lidos < d.total ? <p className="text-xs text-ink-muted">Valores, órgãos e cidades calculados com os {numero(d.lidos)} editais mais relevantes.</p> : null}
    </div>
  );
}

/**
 * Diagnóstico da empresa pelo CNPJ: a atividade (CNAE) sugere as categorias, a pessoa confirma ou acrescenta o que vende, e o
 * painel mostra o que está aberto hoje para isso. Daqui vai à busca ou ao alerta (Pro). Compatível não é habilitada: o texto diz.
 */
export function PainelCnpj({ r, aoVer }: Props) {
  const campo = useId();
  const [marcados, setMarcados] = useState<Set<string>>(() => new Set(r.assuntos.filter((a) => a.principal).map((a) => a.slug)));
  const [proprios, setProprios] = useState<string[]>([]);
  const [texto, setTexto] = useState('');
  const [todas, setTodas] = useState(r.assuntos.length === 0);
  const [noBrasil, setNoBrasil] = useState(false);
  const [estado, setEstado] = useState<Estado>({ tipo: 'nada' });
  const opcoes = todas ? ASSUNTOS.map((a) => ({ slug: a.slug, nome: a.nome })) : r.assuntos;
  const termos = useMemo(() => [...proprios, ...ASSUNTOS.filter((a) => marcados.has(a.slug)).map((a) => a.termo)], [proprios, marcados]);
  const { q, fora } = buscaDosProdutos(termos);
  const uf = noBrasil ? '' : (r.empresa.uf ?? '');
  const local = r.empresa.municipio && r.empresa.uf ? `${r.empresa.municipio}/${r.empresa.uf}` : r.empresa.uf;
  const filtros = { ...FILTROS_VAZIOS, q, uf };

  // Os números acompanham as escolhas (espera os toques pararem por 400 ms); a resposta velha é descartada.
  useEffect(() => {
    if (!q) {
      setEstado({ tipo: 'nada' });
      return;
    }
    const ctl = new AbortController();
    setEstado({ tipo: 'carregando' });
    const espera = setTimeout(() => {
      fetch(`/api/diagnostico?${new URLSearchParams({ q, uf })}`, { signal: ctl.signal })
        .then((x) => (x.ok ? (x.json() as Promise<Diagnostico>) : Promise.reject(new Error(String(x.status)))))
        .then((d) => setEstado({ tipo: 'pronto', d }))
        .catch(() => {
          if (!ctl.signal.aborted) setEstado({ tipo: 'erro' });
        });
    }, 400);
    return () => {
      clearTimeout(espera);
      ctl.abort();
    };
  }, [q, uf]);

  function alternar(slug: string) {
    const n = new Set(marcados);
    if (!n.delete(slug)) n.add(slug);
    setMarcados(n);
  }

  function acrescentar() {
    const t = texto.replace(/[,;]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (t && !proprios.some((p) => p.toLowerCase() === t.toLowerCase())) setProprios([...proprios, t]);
    setTexto('');
  }

  return (
    <section aria-label="Diagnóstico da empresa" className="flex flex-col gap-5 rounded-lg border border-line bg-raised p-4 text-left lg:p-5">
      <div className="flex gap-3 pr-10">
        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-sm bg-sunken text-ink">
          <IconePredio className="size-5" />
        </span>
        <div className="min-w-0">
          <h3 className="text-[17px] font-semibold leading-snug">{r.empresa.fantasia ?? r.empresa.razao}</h3>
          <p className="text-sm text-ink-muted">
            {[r.empresa.atividade, local, r.empresa.ativa ? null : 'situação diferente de ativa na Receita'].filter(Boolean).join(' · ')}
          </p>
        </div>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-[15px] font-semibold">
          O que sua empresa vende?
          <span className="block text-[13px] font-normal text-ink-muted">
            {r.assuntos.length ? 'Sugerimos pelo CNAE. Marque, desmarque ou acrescente.' : 'O CNAE da empresa não indica uma categoria. Marque ou escreva o que ela vende.'}
          </span>
        </legend>
        <div className="flex flex-wrap gap-1.5">
          {proprios.map((p) => (
            <button key={p} type="button" onClick={() => setProprios(proprios.filter((x) => x !== p))} aria-label={`Tirar ${p}`} className={chip(true)}>
              {p}
              <IconeFechar className="size-3.5" />
            </button>
          ))}
          {opcoes.map((a) => {
            const marcado = marcados.has(a.slug);
            return (
              <button key={a.slug} type="button" aria-pressed={marcado} onClick={() => alternar(a.slug)} className={chip(marcado)}>
                {marcado ? <IconeCheck className="size-3.5" /> : null}
                {maiuscula(a.nome)}
              </button>
            );
          })}
          {todas ? null : (
            <button type="button" onClick={() => setTodas(true)} className="h-9 px-2 text-sm font-medium text-ink-muted underline-offset-4 hover:text-ink hover:underline">
              Ver todas as categorias
            </button>
          )}
        </div>
        <div className="flex max-w-md gap-2 pt-1">
          <label htmlFor={campo} className="sr-only">
            Outro produto ou serviço
          </label>
          <input
            id={campo}
            value={texto}
            maxLength={40}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              // O painel pode estar dentro de uma página com formulário: Enter só acrescenta o produto.
              e.preventDefault();
              acrescentar();
            }}
            placeholder="Outro produto ou serviço"
            className={CAMPO}
          />
          <button type="button" onClick={acrescentar} aria-label="Acrescentar" className={`${BOTAO_NEUTRO} px-3`}>
            <IconeSomar className="size-4" />
          </button>
        </div>
        {fora.length > 0 ? <p className="text-[13px] text-pin-strong">A busca aceita até 100 letras: ficou de fora {fora.join(', ')}.</p> : null}
      </fieldset>

      {r.empresa.uf ? (
        <div role="group" aria-label="Onde procurar" className="flex w-fit rounded-sm border border-line-strong/50 p-0.5 text-sm font-medium">
          {[false, true].map((brasil) => (
            <button
              key={String(brasil)}
              type="button"
              aria-pressed={noBrasil === brasil}
              onClick={() => setNoBrasil(brasil)}
              className={`h-9 rounded-xs px-3 ${noBrasil === brasil ? 'bg-ink text-surface' : 'text-ink-muted hover:text-ink'}`}
            >
              {brasil ? 'Todo o Brasil' : (NOMES_UF[r.empresa.uf ?? ''] ?? r.empresa.uf)}
            </button>
          ))}
        </div>
      ) : null}

      <div aria-live="polite" className="border-t border-line pt-4">
        {estado.tipo === 'nada' ? <p className="text-sm text-ink-muted">Marque ao menos uma categoria para ver as oportunidades.</p> : null}
        {estado.tipo === 'carregando' ? <p className="text-sm text-ink-muted">Calculando as oportunidades…</p> : null}
        {estado.tipo === 'erro' ? <p className="text-sm text-ink-muted">Os números não carregaram agora, mas você pode ver os editais.</p> : null}
        {estado.tipo === 'pronto' && estado.d.total > 0 ? <Numeros d={estado.d} /> : null}
        {estado.tipo === 'pronto' && estado.d.total === 0 ? (
          <p className="text-sm text-ink-muted">Nenhum edital aberto agora para essas categorias{uf ? ` em ${NOMES_UF[uf] ?? uf}. Veja em todo o Brasil` : ''}.</p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {aoVer ? (
          <button type="button" disabled={!q} onClick={() => aoVer(q, uf)} className={BOTAO_PRINCIPAL}>
            Ver editais
          </button>
        ) : (
          <Link href={urlDaBusca(filtros)} prefetch={false} aria-disabled={!q} tabIndex={q ? undefined : -1} className={`${BOTAO_PRINCIPAL} ${q ? '' : 'pointer-events-none opacity-55'}`}>
            Ver editais
          </Link>
        )}
        {q ? (
          <ChamadaPro href={hrefAlertaDaBusca(filtros)} origem="cnpj" segmento={q} resultados={estado.tipo === 'pronto' ? estado.d.total : null} className={BOTAO_NEUTRO}>
            Monitorar novas oportunidades para minha empresa
          </ChamadaPro>
        ) : null}
      </div>
      <p className="text-xs text-ink-muted">Compatível quer dizer que o edital fala do que a empresa vende. Se ela pode participar, quem diz é o edital oficial.</p>
    </section>
  );
}
