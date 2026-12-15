import { NOMES_UF } from './estados';
import { moedaCurta, numero } from './formato';
import { separarNegativos } from './relevancia/termos';
import { naUf } from './seo/assuntos';
import { POR_PAGINA } from './filtros';
import type { EditalResumo, FiltrosTela, ResultadoBusca } from './tipos';

/** Onde se busca, em texto corrido ("em Santa Catarina", "a 50 km de Joinville/SC"); sem lugar, vazio. */
export function localDaBusca(f: Pick<FiltrosTela, 'uf' | 'cidade' | 'raio'>): string {
  if (f.cidade) {
    const lugar = `${f.cidade.nome}/${f.cidade.uf}`;
    return f.raio ? `a ${f.raio} km de ${lugar}` : `em ${lugar}`;
  }
  return f.uf && NOMES_UF[f.uf] ? naUf(f.uf) : '';
}

/** Título dos resultados da busca: o que se busca e onde ("Uniforme em Santa Catarina"). */
export function tituloDaBusca(f: FiltrosTela): string {
  const termo = separarNegativos(f.q).positivo.replace(/\s+/g, ' ').trim();
  const oque = termo ? termo.charAt(0).toLocaleUpperCase('pt-BR') + termo.slice(1) : 'Licitações abertas';
  return `${oque} ${localDaBusca(f) || 'no Brasil'}`;
}

export type NumerosAbertura = { novasEmSete: number | null; mediana: number | null };
export type Indicador = { valor: string; rotulo: string };

/** Números da abertura, só com o que o banco respondeu: sem dado (ou zero), o indicador não aparece. Nada de soma do país. */
export function indicadoresDaAbertura(abertas: number, n: NumerosAbertura | null): Indicador[] {
  const lista: Indicador[] = [];
  if (abertas > 0) lista.push({ valor: numero(abertas), rotulo: 'licitações abertas agora' });
  if (n?.novasEmSete) lista.push({ valor: numero(n.novasEmSete), rotulo: 'publicadas nos últimos 7 dias' });
  const mediana = moedaCurta(n?.mediana);
  if (mediana) lista.push({ valor: mediana, rotulo: 'é o valor estimado típico (mediana)' });
  return lista;
}

/** Abas do topo da página inicial: cada uma é um filtro que a busca já tem (publicação e prazo), nunca um número. */
export type Recorte = 'todos' | 'novos' | 'encerram';
export const RECORTES: readonly { id: Recorte; rotulo: string; curto: string }[] = [
  { id: 'todos', rotulo: 'Todos os abertos', curto: 'Todos' },
  { id: 'novos', rotulo: 'Publicados na semana', curto: 'Novos' },
  { id: 'encerram', rotulo: 'Encerram em 7 dias', curto: 'Encerram logo' },
];

export function filtrosDoRecorte(r: Recorte): Pick<FiltrosTela, 'publicadaHa' | 'dias'> {
  if (r === 'novos') return { publicadaHa: 7, dias: null };
  if (r === 'encerram') return { publicadaHa: null, dias: 7 };
  return { publicadaHa: null, dias: null };
}

/** Fechar a oferta do Pro esconde o cartão por estes dias (localStorage `em_oferta_fechada`, com a hora em ms). */
export const OFERTA_FECHADA_DIAS = 7;
export const CHAVE_OFERTA_FECHADA = 'em_oferta_fechada';

export function ofertaFechada(valor: string | null, agora: Date): boolean {
  const quando = Number(valor);
  if (!valor || !Number.isFinite(quando)) return false;
  const passou = agora.getTime() - quando;
  return passou >= 0 && passou < OFERTA_FECHADA_DIAS * 86_400_000;
}

/**
 * Lista que carrega ao rolar: a próxima página depois das que estão na tela (20 por página), contando da primeira que o
 * endereço pediu (um link antigo com `pagina=N` começa nela). Arredonda para cima: um repetido tirado não pede a mesma.
 */
export function proximaPagina(primeira: number, carregados: number): number {
  return primeira + Math.ceil(carregados / POR_PAGINA);
}

/** Índice do edital depois do qual entra um cartão no meio da lista: o 5º ou, em lista curta, o último. */
export function posicaoNoMeio(editais: number): number {
  return Math.min(4, editais - 1);
}

/** Acrescenta a página nova sem repetir (um edital novo no banco empurra outro para a página seguinte). */
export function juntarEditais(antigos: readonly EditalResumo[], novos: readonly EditalResumo[]): EditalResumo[] {
  const vistos = new Set(antigos.map((e) => e.id));
  return [...antigos, ...novos.filter((e) => !vistos.has(e.id))];
}

export function temMais(r: ResultadoBusca): boolean {
  return !r.bloqueados && r.editais.length < r.total;
}
