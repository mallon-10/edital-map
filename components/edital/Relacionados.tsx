import { CARTAO } from '@/components/ui/estilos';
import { moedaCurta, prazo } from '@/lib/formato';
import { nomeProprio } from '@/lib/texto';
import { tituloSimples } from '@/lib/titulo';
import type { EditalRelacionado } from '@/lib/tipos';
import { LinkRelacionado } from './LinkRelacionado';

type Props = { editais: EditalRelacionado[]; origem: string; agora: Date };

/** "Editais parecidos abertos": cards curtos, cada um levando à página do edital. Sem nenhum, o bloco não aparece. */
export function Relacionados({ editais, origem, agora }: Props) {
  if (editais.length === 0) return null;
  return (
    <section aria-labelledby="parecidos-titulo">
      <h2 id="parecidos-titulo" className="mb-3 text-[18px] font-semibold">
        Editais parecidos abertos
      </h2>
      {/* grid-cols-1 = minmax(0, 1fr): sem ela a coluna crescia até a linha "truncate" inteira e a página vazava no celular. */}
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {editais.map((e) => {
          const p = prazo(e.encerramento_em, agora);
          const valor = moedaCurta(e.valor_estimado);
          return (
            <li key={e.id} className="flex min-w-0">
              <LinkRelacionado
                href={`/edital/${e.slug}`}
                origem={origem}
                className={`${CARTAO} flex w-full min-w-0 flex-col gap-1 p-4 transition-[border-color,box-shadow] hover:border-line-strong/60 hover:shadow-cartao`}
              >
                <span className="line-clamp-2 text-[15px] font-semibold leading-snug">{tituloSimples(e.objeto).titulo}</span>
                <span className="truncate text-[13px] text-ink-muted">
                  {nomeProprio(e.orgao_nome)} · {e.uf}
                </span>
                <span className="mt-auto flex items-baseline justify-between gap-3 pt-2 text-sm tabular-nums">
                  <span className={valor ? 'font-semibold' : 'text-ink-muted'}>{valor ?? 'Valor não informado'}</span>
                  <span className={p.tom === 'urgente' ? 'font-medium text-pin-strong' : p.tom === 'proximo' ? 'font-medium text-ouro-strong' : 'text-ink-muted'}>{p.texto.replace(/ às .*$/, '')}</span>
                </span>
              </LinkRelacionado>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
