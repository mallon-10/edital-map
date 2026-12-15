'use client';

import type { ReactNode } from 'react';
import { IconeChevron } from '@/components/inicio/Icones';
import { dataHora, moeda } from '@/lib/formato';
import { esferaNome, modalidadeCurta } from '@/lib/participacao';
import type { DetalhesCompra } from '@/lib/pncp/compra';
import type { Edital } from '@/lib/tipos';
import type { ChaveCompra } from '@/worker/mapear';
import { useCompra } from './DoPncp';

type Props = {
  edital: Edital;
  compra: ChaveCompra;
  atualizadoEm: string | null;
  /** Nomes já limpos no servidor (nomeProprio). */
  orgao: string;
  unidade: string | null;
  /** Links da ficha para as páginas /licitacoes (modalidade na UF e órgão), só com o edital aberto. */
  links: { modalidade: string | null; orgao: string | null };
  /** Página oficial do edital no PNCP. */
  paginaPncp: string;
};

const NAO = <span className="text-ink-muted">Não informado pelo órgão</span>;
const LINK = 'underline decoration-line-strong/50 underline-offset-4 hover:decoration-ink';

function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5 py-2.5 sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-[13px] text-ink-muted sm:text-sm">{rotulo}</dt>
      <dd className="min-w-0 break-words text-[15px]">{children}</dd>
    </div>
  );
}

function Grupo({ titulo, aberto = false, texto = false, children }: { titulo: string; aberto?: boolean; texto?: boolean; children: ReactNode }) {
  return (
    <details open={aberto} className="group border-b border-line">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 text-[16px] font-semibold [&::-webkit-details-marker]:hidden">
        {titulo}
        <IconeChevron className="size-4 shrink-0 text-ink-muted transition-transform group-open:rotate-90" />
      </summary>
      {texto ? <div className="pb-4">{children}</div> : <dl className="divide-y divide-line pb-3">{children}</dl>}
    </details>
  );
}

/** Campo que vem do PNCP pelo navegador: carregando, indisponível ou o valor (null = não informado). */
function DoPncp({ d, valor }: { d: DetalhesCompra | null | undefined; valor: (d: DetalhesCompra) => ReactNode }) {
  if (d === undefined) return <span className="text-ink-muted">Carregando do PNCP…</span>;
  if (d === null) return <span className="text-ink-muted">Indisponível agora (o PNCP não respondeu)</span>;
  return <>{valor(d) ?? NAO}</>;
}

const cnpjFormatado = (c: string) => (/^\d{14}$/.test(c) ? c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : c);
const quando = (iso: string | null) => (iso ? dataHora(iso) : null);

/**
 * Aba "Informações completas": tudo o que é oficial, em grupos que abrem e fecham. O que está no banco vem no HTML; processo,
 * fundamentação legal e outros dados administrativos vêm do PNCP pelo navegador. Nada aqui é resumo nem interpretação.
 */
export function InformacoesCompletas({ edital: e, compra, atualizadoEm, orgao, unidade, links, paginaPncp }: Props) {
  const d = useCompra(compra);
  const local = e.municipio_nome ? `${e.municipio_nome}/${e.uf}` : e.uf;
  return (
    <div className="flex flex-col border-t border-line">
      <Grupo titulo="Objeto como publicado" aberto texto>
        <p className="whitespace-pre-line break-words text-[15px] leading-relaxed">{e.objeto}</p>
        <p className="mt-2 text-[13px] text-ink-muted">O título no topo da página é um resumo deste texto, feito por regras automáticas, sem mudar o sentido.</p>
      </Grupo>
      <Grupo titulo="Identificação">
        <Linha rotulo="Nº de controle no PNCP">
          <span className="tabular-nums">{e.id}</span>
        </Linha>
        <Linha rotulo="Nº da compra">
          <DoPncp d={d} valor={(x) => x.numeroCompra} />
        </Linha>
        <Linha rotulo="Nº do processo">
          <DoPncp d={d} valor={(x) => x.processo} />
        </Linha>
        <Linha rotulo="Ano e sequencial">
          <span className="tabular-nums">
            {e.ano} · {e.sequencial}
          </span>
        </Linha>
      </Grupo>
      <Grupo titulo="Órgão e unidade compradora">
        <Linha rotulo="Órgão">
          {links.orgao ? (
            <a href={links.orgao} className={LINK}>
              {orgao}
            </a>
          ) : (
            orgao
          )}
        </Linha>
        <Linha rotulo="CNPJ do órgão">
          <span className="tabular-nums">{cnpjFormatado(e.cnpj)}</span>
        </Linha>
        <Linha rotulo="Unidade compradora">
          {unidade ?? NAO}
          {d?.unidadeCodigo ? <span className="text-ink-muted"> · código {d.unidadeCodigo}</span> : null}
        </Linha>
        <Linha rotulo="Esfera">{esferaNome(e.esfera) ?? NAO}</Linha>
        <Linha rotulo="Poder">
          <DoPncp d={d} valor={(x) => x.poder} />
        </Linha>
        <Linha rotulo="Município/UF">
          {local}
          {e.codigo_ibge ? <span className="text-ink-muted"> · IBGE {e.codigo_ibge}</span> : null}
        </Linha>
      </Grupo>
      <Grupo titulo="Fundamentação legal">
        <Linha rotulo="Amparo legal">
          <DoPncp
            d={d}
            valor={(x) =>
              x.amparoLegal ? (
                <>
                  {x.amparoLegal.nome}
                  {x.amparoLegal.descricao ? <span className="block text-sm text-ink-muted">{x.amparoLegal.descricao}</span> : null}
                </>
              ) : null
            }
          />
        </Linha>
      </Grupo>
      <Grupo titulo="Dados da contratação">
        <Linha rotulo="Modalidade">
          {links.modalidade && e.modalidade_nome ? (
            <a href={links.modalidade} className={LINK}>
              {modalidadeCurta(e.modalidade_nome)}
            </a>
          ) : (
            (modalidadeCurta(e.modalidade_nome) ?? NAO)
          )}
        </Linha>
        <Linha rotulo="Modo de disputa">
          <DoPncp d={d} valor={(x) => x.modoDisputa} />
        </Linha>
        <Linha rotulo="Instrumento convocatório">
          <DoPncp d={d} valor={(x) => x.instrumento} />
        </Linha>
        <Linha rotulo="Registro de preços">{e.srp ? 'Sim' : 'Não'}</Linha>
        <Linha rotulo="Valor total estimado">{moeda(e.valor_estimado) ?? NAO}</Linha>
        <Linha rotulo="Orçamento">
          <DoPncp d={d} valor={(x) => x.orcamento} />
        </Linha>
        <Linha rotulo="Fontes orçamentárias">
          <DoPncp d={d} valor={(x) => (x.fontes.length ? x.fontes.join(' · ') : null)} />
        </Linha>
        <Linha rotulo="Situação oficial">{e.situacao_nome ?? NAO}</Linha>
        <Linha rotulo="Sistema de origem">
          {e.link_origem && /^https?:\/\//i.test(e.link_origem) ? (
            <a href={e.link_origem} target="_blank" rel="noopener noreferrer" className={`${LINK} break-all`}>
              {e.link_origem}
            </a>
          ) : (
            NAO
          )}
        </Linha>
        <Linha rotulo="Processo eletrônico">
          <DoPncp
            d={d}
            valor={(x) =>
              x.linkProcesso ? (
                <a href={x.linkProcesso} target="_blank" rel="noopener noreferrer" className={`${LINK} break-all`}>
                  {x.linkProcesso}
                </a>
              ) : null
            }
          />
        </Linha>
        <Linha rotulo="Publicado no PNCP por">
          <DoPncp d={d} valor={(x) => x.sistemaPublicador} />
        </Linha>
      </Grupo>
      <Grupo titulo="Datas">
        <Linha rotulo="Publicação no PNCP">{quando(e.publicada_em) ?? NAO}</Linha>
        <Linha rotulo="Abertura das propostas">{quando(e.abertura_em) ?? NAO}</Linha>
        <Linha rotulo="Encerramento das propostas">{quando(e.encerramento_em) ?? NAO}</Linha>
        <Linha rotulo="Inclusão no PNCP">
          <DoPncp d={d} valor={(x) => x.incluidaEm} />
        </Linha>
        <Linha rotulo="Última alteração no PNCP">{quando(e.atualizada_pncp_em) ?? NAO}</Linha>
        <Linha rotulo="Dados do Edital Map até">{quando(atualizadoEm) ?? <span className="text-ink-muted">Sem registro da última atualização</span>}</Linha>
      </Grupo>
      <Grupo titulo="Fonte">
        <Linha rotulo="Origem dos dados">
          PNCP, o Portal Nacional de Contratações Públicas.{' '}
          <a href={paginaPncp} target="_blank" rel="noopener noreferrer" className={LINK}>
            Ver no PNCP
          </a>
        </Linha>
      </Grupo>
    </div>
  );
}
