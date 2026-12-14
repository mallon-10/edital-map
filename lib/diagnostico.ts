import { diasAte } from './formato';
import type { EditalResumo } from './tipos';

/** Quantos editais o diagnóstico lê (os mais relevantes); o total é o da busca inteira. */
export const AMOSTRA_DIAGNOSTICO = 1000;
const TOPO = 4;

export type Contado = { nome: string; qtd: number };
export type Diagnostico = {
  /** Editais abertos compatíveis com as categorias escolhidas (o mesmo total da busca). */
  total: number;
  /** Quantos entraram nas contas abaixo: menor que o total quando a busca passa do teto. */
  lidos: number;
  /** Soma dos valores que os órgãos informaram; null se nenhum informou. */
  valor: number | null;
  novasEmSete: number;
  encerramEmSete: number;
  orgaos: Contado[];
  municipios: Contado[];
};

function maiores(nomes: readonly string[]): Contado[] {
  const contagem = new Map<string, number>();
  for (const n of nomes) contagem.set(n, (contagem.get(n) ?? 0) + 1);
  return [...contagem].map(([nome, qtd]) => ({ nome, qtd })).sort((a, b) => b.qtd - a.qtd || a.nome.localeCompare(b.nome, 'pt-BR')).slice(0, TOPO);
}

type Linha = Pick<EditalResumo, 'orgao_nome' | 'municipio_nome' | 'uf' | 'valor_estimado' | 'publicada_em' | 'encerramento_em'>;

/** Números do diagnóstico da empresa, só do que veio do banco. */
export function montarDiagnostico(editais: readonly Linha[], total: number, agora: Date): Diagnostico {
  const valor = editais.reduce((soma, e) => soma + (e.valor_estimado && e.valor_estimado > 0 ? e.valor_estimado : 0), 0);
  return {
    total,
    lidos: editais.length,
    valor: valor > 0 ? valor : null,
    novasEmSete: editais.filter((e) => e.publicada_em && diasAte(e.publicada_em, agora) >= -7).length,
    encerramEmSete: editais.filter((e) => diasAte(e.encerramento_em, agora) <= 7).length,
    orgaos: maiores(editais.map((e) => e.orgao_nome)),
    municipios: maiores(editais.flatMap((e) => (e.municipio_nome ? [`${e.municipio_nome}/${e.uf}`] : []))),
  };
}
