import { NOMES_UF } from '@/lib/estados';
import { numero } from '@/lib/formato';
import type { Painel } from '@/lib/painel';
import type { Cidade } from '@/lib/tipos';
import { IconeGrafico, Seta } from './Icones';

type Props = {
  painel: Painel;
  aoEscolherUf: (uf: string) => void;
  aoEscolherCidade: (c: Cidade) => void;
};

const TOPO = 5;

/** Barras de uma medida só (quantos editais), com o número ao lado: clicar filtra a lista. */
function Barras({ titulo, linhas }: { titulo: string; linhas: Array<{ chave: string; nome: string; qtd: number; aoEscolher: () => void }> }) {
  const maximo = Math.max(1, ...linhas.map((l) => l.qtd));
  return (
    <div className="min-w-0 flex-1">
      <h3 className="mb-1 text-[13px] font-medium text-ink-muted">{titulo}</h3>
      <ol className="flex flex-col">
        {linhas.map((l) => (
          <li key={l.chave}>
            <button type="button" onClick={l.aoEscolher} className="grid min-h-9 w-full grid-cols-[minmax(0,9rem)_1fr_3.5rem] items-center gap-3 rounded-xs text-left text-sm hover:bg-sunken max-lg:min-h-11">
              <span className="truncate">{l.nome}</span>
              <span aria-hidden="true" className="h-1.5 rounded-full bg-sunken">
                <span className="block h-1.5 rounded-full bg-rio" style={{ width: `${Math.max(2, (l.qtd / maximo) * 100)}%` }} />
              </span>
              <span className="text-right font-medium tabular-nums">{numero(l.qtd)}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Onde estão os editais desta busca: estados e municípios com mais abertos, dos mesmos pontos do mapa. Recolhido por padrão. */
export function ResumoMercado({ painel, aoEscolherUf, aoEscolherCidade }: Props) {
  const ufs = Object.entries(painel.porUf).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, TOPO);
  if (painel.topMunicipios.length < 2) return null;
  return (
    <details className="group rounded-lg border border-line bg-raised">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
        <IconeGrafico className="size-4 text-ink-muted" />
        Onde estão essas compras
        <Seta className="ml-auto size-4 text-ink-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-5 border-t border-line p-4 sm:flex-row sm:gap-8">
        {ufs.length > 1 ? (
          <Barras titulo="Estados com mais editais" linhas={ufs.map(([uf, qtd]) => ({ chave: uf, nome: NOMES_UF[uf] ?? uf, qtd, aoEscolher: () => aoEscolherUf(uf) }))} />
        ) : null}
        <Barras
          titulo="Municípios com mais editais"
          linhas={painel.topMunicipios.slice(0, TOPO).map((m) => ({
            chave: m.ibge, nome: `${m.nome}/${m.uf}`, qtd: m.qtd, aoEscolher: () => aoEscolherCidade({ ibge: m.ibge, nome: m.nome, uf: m.uf }),
          }))}
        />
      </div>
    </details>
  );
}
