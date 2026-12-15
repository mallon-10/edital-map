import { OPEN_GRAPH_BASE } from '@/lib/seo/site';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { BotaoEditalOficial } from '@/components/BotaoEditalOficial';
import { Cabecalho } from '@/components/Cabecalho';
import { BotaoCompartilhar } from '@/components/edital/BotaoCompartilhar';
import { BotaoCurso, CartaoCurso } from '@/components/CartaoCurso';
import { AbasEdital } from '@/components/edital/AbasEdital';
import { statusDoCard } from '@/components/edital/CardEdital';
import { CartaoMonitorar } from '@/components/edital/CartaoMonitorar';
import { DocumentosDoPncp, DocumentosPrincipais } from '@/components/edital/DocumentosEdital';
import { InformacoesCompletas } from '@/components/edital/InformacoesCompletas';
import { ItensDoEdital } from '@/components/edital/ItensDoEdital';
import { LinhaTempo } from '@/components/edital/LinhaTempo';
import { Relacionados } from '@/components/edital/Relacionados';
import { ResumoOportunidade } from '@/components/edital/ResumoOportunidade';
import { TextoRecolhivel } from '@/components/edital/TextoRecolhivel';
import { EtiquetaSituacao } from '@/components/EtiquetaSituacao';
import { TEXTO_PRAZO } from '@/components/estilosPrazo';
import { BotaoDescartar } from '@/components/oportunidades/BotaoDescartar';
import { BotaoSalvar } from '@/components/oportunidades/BotaoSalvar';
import { RegistrarAbertura } from '@/components/RegistrarAbertura';
import { LINK } from '@/components/ui/estilos';
import { VitrineEmBreve } from '@/components/VitrineEmBreve';
import { hrefMonitorarEdital, segmentoDoEdital } from '@/lib/alertaDaBusca';
import { mostrarAssessoria } from '@/lib/assessoria';
import { NOMES_UF } from '@/lib/estados';
import { SLUG_EDITAL } from '@/lib/eventos';
import { linksDoEdital } from '@/lib/seo/linksEdital';
import { descricaoDoEdital, editalAberto, jsonLdMigalhas, tituloDoEdital } from '@/lib/seo/textos';
import { dataHora, haQuanto, linkOficial, moeda, numero, prazo } from '@/lib/formato';
import { etapasDoEdital } from '@/lib/linhaTempo';
import { criterioTexto, esferaNome, modalidadeCurta, oQueCompram, sistemaDaDisputa, textoMeEpp } from '@/lib/participacao';
import { PRECO_PRO_MENSAL } from '@/lib/planos';
import { resumoOportunidade } from '@/lib/resumoEdital';
import { atualizadoEm, edital, relacionados, resumoItens } from '@/lib/servidor/consultas';
import { cidadesComPagina, orgaosComPagina } from '@/lib/servidor/licitacoes';
import { contextoDaPagina } from '@/lib/servidor/registro';
import { planoDaPagina } from '@/lib/servidor/plano';
import { avisoSituacao, rotuloSituacao } from '@/lib/situacao';
import { lotesDaInfo, nomeProprio, paragrafos } from '@/lib/texto';
import { tituloSimples } from '@/lib/titulo';
import type { Edital, EditalRelacionado, ResumoItens } from '@/lib/tipos';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ itens?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!SLUG_EDITAL.test(slug)) return { title: 'Edital' };
  const e = await edital(slug);
  if (!e) return { title: 'Edital não encontrado' };
  const titulo = tituloDoEdital(e);
  const descricao = descricaoDoEdital(e);
  return {
    title: titulo,
    description: descricao,
    alternates: { canonical: `/edital/${e.slug}` },
    openGraph: { ...OPEN_GRAPH_BASE, title: titulo, description: descricao, url: `/edital/${e.slug}` },
    // Encerrado, revogado ou anulado sai do índice; apagado pela retenção já é 404.
    robots: editalAberto(e, new Date()) ? undefined : { index: false, follow: true },
  };
}

const TITULO = 'text-[17px] font-semibold';
const ROTULO = 'text-[13px] text-ink-muted';
const NAO_INFORMADO = <span className="text-ink-muted">Não informado pelo órgão</span>;
const maiuscula = (t: string) => t.replace(/^./, (c) => c.toLocaleUpperCase('pt-BR'));

/** Um dado do resumo executivo. */
function Dado({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 bg-raised p-4">
      <dt className={ROTULO}>{rotulo}</dt>
      <dd className="min-w-0 break-words text-[15px] font-medium leading-snug">{children}</dd>
    </div>
  );
}

/** Linha de uma lista de informações (rótulo à esquerda no computador, em cima no celular). */
function Info({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5 py-2.5 sm:grid-cols-[12rem_minmax(0,1fr)] sm:gap-4">
      <dt className="text-[13px] text-ink-muted sm:text-sm">{rotulo}</dt>
      <dd className="min-w-0 break-words text-[15px]">{children}</dd>
    </div>
  );
}

/** Guias usados nas abas (conteudo/guias). */
const GUIA = {
  documentos: '/guias/documentos-para-licitacao',
  atestado: '/guias/atestado-de-capacidade-tecnica',
  sicaf: '/guias/sicaf',
  meEpp: '/guias/me-epp-e-mei',
  ata: '/guias/ata-de-registro-de-precos',
  impugnacao: '/guias/impugnacao-e-recurso',
} as const;

/** Resumo de reserva: se a consulta do resumo falhar, a página do edital continua de pé. */
const RESUMO_VAZIO: ResumoItens = { total: 0, materiais: 0, servicos: 0, comBeneficio: 0, exclusivos: 0, cota: 0, criterios: [] };

/** Links da ficha para as páginas /licitacoes (modalidade na UF e órgão), só com o edital aberto; falha = sem link. */
async function linksDaFicha(e: Edital): Promise<{ modalidade: string | null; orgao: string | null }> {
  if (!editalAberto(e, new Date())) return { modalidade: null, orgao: null };
  const [orgaos, cidades] = await Promise.all([orgaosComPagina(), cidadesComPagina()]);
  return linksDoEdital(e, orgaos, cidades);
}

/** Resumo dos itens, parecidos e links da ficha, do nosso banco (grátis e sem limite para todos). */
async function detalhesDoEdital(e: Edital) {
  const [resumo, parecidos, links] = await Promise.all([
    resumoItens(e.id).catch(() => RESUMO_VAZIO),
    // Falha nos parecidos não derruba a página: o bloco só não aparece.
    relacionados(e.id).catch((erro: unknown): EditalRelacionado[] => {
      console.error(`relacionados ${e.id}:`, erro);
      return [];
    }),
    linksDaFicha(e),
  ]);
  return { resumo, parecidos, links };
}

export default async function PaginaEdital({ params, searchParams }: Props) {
  await connection();
  const { slug } = await params;
  const { itens: modoItens } = await searchParams;
  if (!SLUG_EDITAL.test(slug)) notFound();
  const e = await edital(slug);
  if (!e) notFound();

  const ctx = await contextoDaPagina();
  // Link antigo "?itens=todos": a tabela já começa com todos os itens.
  const todos = modoItens === 'todos';
  // Só a chave da compra vai ao navegador (o PNCP é lido de lá).
  const compra = { id: e.id, cnpj: e.cnpj, ano: e.ano, sequencial: e.sequencial };
  const [atualizado, detalhes, plano] = await Promise.all([atualizadoEm(), detalhesDoEdital(e), planoDaPagina(ctx)]);
  const agora = new Date();
  const p = prazo(e.encerramento_em, agora);
  const titulo = tituloSimples(e.objeto);
  const local = `${e.municipio_nome ?? '—'}/${e.uf}`;
  const nomeUf = NOMES_UF[e.uf] ?? e.uf;
  const orgao = nomeProprio(e.orgao_nome);
  const unidade = e.unidade_nome ? nomeProprio(e.unidade_nome) : null;
  const oficial = linkOficial(e);
  const resumo = detalhes.resumo;
  const lotes = e.info_complementar ? lotesDaInfo(e.info_complementar) : null;
  const textoInfo = e.info_complementar && !lotes ? paragrafos(e.info_complementar) : [];
  const aviso = avisoSituacao(e.situacao_id);
  // Revogada ou anulada (link direto): só o rótulo da situação, sem "Aberta" nem contagem de prazo.
  const rotuloSit = rotuloSituacao(e.situacao_id);
  const encerradaPorSituacao = rotuloSit === 'Revogada' || rotuloSit === 'Anulada';
  const status = statusDoCard(e, agora);
  const valorEstimado = moeda(e.valor_estimado);
  const criterio = criterioTexto(resumo.criterios);
  const meEpp = textoMeEpp(resumo);
  const modalidade = modalidadeCurta(e.modalidade_nome);
  const esfera = esferaNome(e.esfera);
  // Botão verde do curso no topo (celular) só em edital aberto (não revogado, anulado nem vencido).
  const aberta = mostrarAssessoria(e, agora);
  // Monitorar parecidos: para quem é Pro, vai direto ao formulário preenchido, sem falar em preço.
  const monitorar = {
    href: hrefMonitorarEdital(e.objeto, e.uf),
    segmento: segmentoDoEdital(e.objeto)?.termo ?? null,
    preco: plano.plano === 'gratis' && !plano.dono ? PRECO_PRO_MENSAL : null,
  };
  const paginaPncp = `https://pncp.gov.br/app/editais/${e.cnpj}/${e.ano}/${e.sequencial}`;

  const visaoGeral = (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="o-que" className="flex flex-col gap-2">
        <h2 id="o-que" className={TITULO}>O que será contratado</h2>
        <ResumoOportunidade frases={resumoOportunidade(e)} />
      </section>
      <section aria-labelledby="comerciais">
        <h2 id="comerciais" className={TITULO}>Informações comerciais</h2>
        <dl className="mt-1 divide-y divide-line">
          <Info rotulo="Itens">{oQueCompram(resumo)}</Info>
          <Info rotulo="Valor estimado">{valorEstimado ?? 'Valor não informado'}</Info>
          <Info rotulo="Registro de preços">
            {e.srp ? (
              <>
                Sim: o órgão registra os preços e compra conforme precisar.{' '}
                <Link href={GUIA.ata} prefetch={false} className={LINK}>Como funciona a ata</Link>
              </>
            ) : (
              'Não'
            )}
          </Info>
          <Info rotulo="Critério de julgamento">{criterio ? maiuscula(criterio) : NAO_INFORMADO}</Info>
          <Info rotulo="ME/EPP">{meEpp ?? NAO_INFORMADO}</Info>
          <Info rotulo="Onde a disputa acontece">{sistemaDaDisputa(e.link_origem)}</Info>
        </dl>
      </section>
      <section aria-labelledby="local">
        <h2 id="local" className={TITULO}>Local</h2>
        <dl className="mt-1 divide-y divide-line">
          <Info rotulo="Sede do órgão comprador">{local}</Info>
          <Info rotulo="Órgão">
            {orgao}
            {esfera ? <span className="text-ink-muted"> · esfera {esfera.toLocaleLowerCase('pt-BR')}</span> : null}
          </Info>
        </dl>
        <p className="mt-2 text-[13px] text-ink-muted">O local de entrega ou de execução pode ser outro: confira no edital.</p>
      </section>
      <section aria-labelledby="complementares">
        <h2 id="complementares" className={`${TITULO} mb-2`}>Informações complementares do órgão</h2>
        {lotes ? (
          <ol className="flex flex-col gap-1.5 text-[15px]">
            {lotes.map((l) => (
              <li key={l.numero} className="break-words">
                <span className="font-semibold">Lote {l.numero}</span> · {l.texto}
              </li>
            ))}
          </ol>
        ) : textoInfo.length > 0 ? (
          <TextoRecolhivel paragrafos={textoInfo} />
        ) : (
          <p className="text-[15px] text-ink-muted">Não informado pelo órgão.</p>
        )}
      </section>
    </div>
  );

  const requisitos = (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="condicoes">
        <h2 id="condicoes" className={TITULO}>Condições informadas no PNCP</h2>
        <dl className="mt-1 divide-y divide-line">
          <Info rotulo="Participação de ME/EPP">
            {meEpp ?? NAO_INFORMADO}{' '}
            <Link href={GUIA.meEpp} prefetch={false} className={LINK}>O que é</Link>
          </Info>
          <Info rotulo="Modalidade">{modalidade ?? NAO_INFORMADO}</Info>
          <Info rotulo="Critério de julgamento">{criterio ? maiuscula(criterio) : NAO_INFORMADO}</Info>
          <Info rotulo="Registro de preços">{e.srp ? 'Sim' : 'Não'}</Info>
          <Info rotulo="Prazo para propostas">{e.encerramento_em ? dataHora(e.encerramento_em) : NAO_INFORMADO}</Info>
        </dl>
      </section>
      <section aria-labelledby="habilitacao" className="flex flex-col gap-3">
        <h2 id="habilitacao" className={TITULO}>Habilitação, documentos e prazos de entrega</h2>
        <p className="max-w-[68ch] text-[15px] leading-relaxed">
          Os documentos de habilitação, os requisitos técnicos, as certificações, os prazos de entrega e as garantias deste edital
          estão no edital e no termo de referência. Leia os dois antes de decidir participar.
        </p>
        <DocumentosPrincipais compra={compra} slug={e.slug} oficial={oficial} />
      </section>
      <section aria-labelledby="lei" className="flex flex-col gap-3">
        <h2 id="lei" className={TITULO}>O que a lei permite pedir</h2>
        <p className="max-w-[68ch] text-[15px] leading-relaxed text-ink-muted">
          A Lei 14.133/2021 (arts. 62 a 70) divide a habilitação em quatro grupos. É o padrão da lei, não a lista deste edital: quem
          diz o que vale aqui é o edital.
        </p>
        <ul className="grid gap-3 sm:grid-cols-2">
          {[
            ['Jurídica', 'Prova de que a empresa existe e pode atuar: contrato social ou registro de empresário.'],
            ['Fiscal, social e trabalhista', 'CNPJ, regularidade com as Fazendas, a Seguridade Social, o FGTS e a Justiça do Trabalho.'],
            ['Econômico-financeira', 'Balanço patrimonial e certidão negativa de falência, quando o edital pedir.'],
            ['Técnica', 'Atestados de capacidade técnica e registro profissional, quando o edital pedir.'],
          ].map(([nome, texto]) => (
            <li key={nome} className="rounded-md border border-line p-4">
              <p className="text-[15px] font-semibold">{nome}</p>
              <p className="mt-1 text-sm leading-snug text-ink-muted">{texto}</p>
            </li>
          ))}
        </ul>
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <Link href={GUIA.documentos} prefetch={false} className={LINK}>Documentos e certidões</Link>
          <Link href={GUIA.atestado} prefetch={false} className={LINK}>Atestado de capacidade técnica</Link>
          <Link href={GUIA.sicaf} prefetch={false} className={LINK}>SICAF</Link>
          <Link href={GUIA.impugnacao} prefetch={false} className={LINK}>Impugnação e recurso</Link>
        </p>
        <p className="text-[13px] text-ink-muted">Ainda não lemos o texto dos documentos: o resumo automático dos requisitos de cada edital está em preparação.</p>
      </section>
    </div>
  );

  return (
    <>
      {/* A oferta do Pro aqui é o cartão de monitorar, com o assunto do edital: sem a faixa genérica. */}
      <Cabecalho plano={plano} semOferta />
      <RegistrarAbertura slug={e.slug} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(
            jsonLdMigalhas([
              { nome: 'Início', caminho: '/' },
              { nome: 'Licitações', caminho: '/licitacoes' },
              { nome: nomeUf, caminho: `/licitacoes/${e.uf.toLowerCase()}` },
              { nome: titulo.titulo, caminho: `/edital/${e.slug}` },
            ]),
          ).replace(/</g, '\\u003c'),
        }}
      />
      {/* Celular: espaço no fim para a barra fixa do "Abrir edital oficial" (a de navegação já tem o dela). */}
      <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-6 px-4 pb-28 pt-4 lg:gap-7 lg:px-6 lg:pb-12 lg:pt-6">
        <nav aria-label="Caminho" className="flex flex-wrap gap-x-2 text-[13px] text-ink-muted">
          <Link href="/" className="hover:text-ink hover:underline">Início</Link>
          <span aria-hidden="true">/</span>
          <Link href="/licitacoes" prefetch={false} className="hover:text-ink hover:underline">Licitações</Link>
          <span aria-hidden="true">/</span>
          <Link href={`/licitacoes/${e.uf.toLowerCase()}`} prefetch={false} className="hover:text-ink hover:underline">{nomeUf}</Link>
          <span aria-hidden="true">/</span>
          <span>{local}</span>
        </nav>

        {/* Cabeçalho: situação, título curto, quem compra e as ações. */}
        <header className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between lg:gap-10">
          <div className="flex min-w-0 flex-col gap-2">
            <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
              {encerradaPorSituacao ? null : (
                <span className={`inline-flex items-center gap-1.5 font-semibold ${p.tom === 'encerrado' ? 'text-ink-muted' : status.cor}`}>
                  <span aria-hidden="true" className={`size-1.5 rounded-full ${p.tom === 'encerrado' ? 'bg-ink-muted' : status.ponto}`} />
                  {p.tom === 'encerrado' ? 'Encerrada' : status.texto}
                </span>
              )}
              <EtiquetaSituacao situacaoId={e.situacao_id} />
              {titulo.tipo ? <span className="text-ink-muted">{titulo.tipo}</span> : null}
              {modalidade ? <span className="text-ink-muted">{modalidade}</span> : null}
            </p>
            <h1 id="titulo-edital" className="text-balance break-words text-[26px] font-semibold leading-[1.15] tracking-[-0.015em] lg:text-[34px]">
              {titulo.titulo}
            </h1>
            <p className="text-[15px] text-ink-muted lg:text-[16px]">{[orgao, unidade, local].filter(Boolean).join(' · ')}</p>
            {aviso ? (
              <p role="note" className="mt-1 rounded-md bg-pin-soft px-4 py-3 text-sm text-pin-strong">
                {aviso}
              </p>
            ) : null}
          </div>
          {/* Salvar e Descartar para todos (a rota decide o plano); Compartilhar copia ou abre a folha do sistema. */}
          <div className="flex shrink-0 flex-wrap gap-2">
            <BotaoSalvar id={e.id} variante="botao" />
            <BotaoCompartilhar titulo={titulo.titulo} slug={e.slug} />
            <BotaoDescartar id={e.id} />
          </div>
        </header>

        {/* Resumo executivo: o que decide se vale a pena abrir o edital, e o caminho para ele. */}
        <section aria-label="Resumo do edital" className="overflow-hidden rounded-lg border border-line">
          <div className="flex flex-col lg:flex-row">
            <dl className="grid flex-1 grid-cols-2 gap-px bg-line sm:grid-cols-3 xl:grid-cols-5 [&>*:last-child]:col-span-2 xl:[&>*:last-child]:col-span-1">
              <Dado rotulo="Valor estimado">
                {valorEstimado ? <span className="text-[17px] font-semibold tabular-nums">{valorEstimado}</span> : <span className="font-normal text-ink-muted">Valor não informado</span>}
              </Dado>
              <Dado rotulo="Propostas até">
                {e.encerramento_em && !encerradaPorSituacao ? (
                  <>
                    <span className="tabular-nums">{p.texto === 'Sem data final' ? 'Sem data final' : dataHora(e.encerramento_em)}</span>
                    {p.texto !== 'Sem data final' ? <span className={`block text-[13px] ${TEXTO_PRAZO[p.tom]}`}>{p.texto}</span> : null}
                  </>
                ) : e.encerramento_em ? (
                  <span className="tabular-nums">{dataHora(e.encerramento_em)}</span>
                ) : (
                  NAO_INFORMADO
                )}
              </Dado>
              <Dado rotulo="Modalidade">
                {modalidade ?? NAO_INFORMADO}
                {e.srp ? <span className="block text-[13px] font-normal text-ink-muted">Registro de preços</span> : null}
              </Dado>
              <Dado rotulo="Critério de julgamento">{criterio ? maiuscula(criterio) : NAO_INFORMADO}</Dado>
              <Dado rotulo="ME/EPP">{meEpp ?? NAO_INFORMADO}</Dado>
            </dl>
            <div className="flex flex-col justify-center gap-2 border-line bg-raised p-4 max-lg:border-t lg:w-64 lg:border-l">
              {/* "Abrir edital oficial" aqui no computador; no celular, fixo embaixo. */}
              <BotaoEditalOficial href={linkOficial(e)} slug={e.slug} />
              {aberta ? <BotaoCurso /> : null}
              <p className="text-xs text-ink-muted">
                Fonte: PNCP{atualizado ? ` · dados de ${haQuanto(atualizado, agora)}` : ''}
              </p>
            </div>
          </div>
        </section>

        <LinhaTempo etapas={etapasDoEdital(e, agora)} />

        {/* Celular: "Abrir edital oficial" fixo acima da barra de navegação. */}
        <div className="fixed inset-x-0 bottom-[var(--altura-barra)] z-30 border-t border-line bg-raised py-3 pl-[calc(16px+env(safe-area-inset-left))] pr-[calc(16px+env(safe-area-inset-right))] lg:hidden">
          <BotaoEditalOficial href={linkOficial(e)} slug={e.slug} variante="barra" />
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-10">
          <AbasEdital
            abas={[
              { id: 'visao-geral', rotulo: 'Visão geral', conteudo: visaoGeral },
              {
                id: 'itens',
                rotulo: 'Itens e lotes',
                contagem: resumo.total > 0 ? numero(resumo.total) : null,
                conteudo: <ItensDoEdital compra={compra} todos={todos} totalResumo={resumo.total} />,
              },
              { id: 'requisitos', rotulo: 'Requisitos', conteudo: requisitos },
              {
                id: 'documentos',
                rotulo: 'Documentos',
                conteudo: (
                  <section aria-labelledby="documentos" className="flex flex-col gap-3">
                    <h2 id="documentos" className={TITULO}>Documentos publicados no PNCP</h2>
                    {/* Documentos e itens vêm do PNCP no navegador, depois que a página abre (components/edital/DoPncp.tsx). */}
                    <DocumentosDoPncp compra={compra} slug={e.slug} />
                  </section>
                ),
              },
              {
                id: 'completo',
                rotulo: 'Informações completas',
                conteudo: (
                  <InformacoesCompletas edital={e} compra={compra} atualizadoEm={atualizado} orgao={orgao} unidade={unidade} links={detalhes.links} paginaPncp={paginaPncp} />
                ),
              },
            ]}
          />
          <aside className="flex min-w-0 flex-col gap-4 lg:sticky lg:top-6 lg:self-start">
            <CartaoCurso id="curso" />
            <CartaoMonitorar {...monitorar} />
            <VitrineEmBreve slug={e.slug} />
            <p className="text-[13px] leading-snug text-ink-muted">
              O Edital Map ajuda a encontrar editais. Não participa da licitação: as regras valem conforme o edital oficial.
            </p>
          </aside>
        </div>

        <Relacionados editais={detalhes.parecidos} origem={e.slug} agora={agora} />
      </main>
    </>
  );
}
