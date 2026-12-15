import { IconeCalendario, IconeRadar, IconeSino } from '@/components/inicio/Icones';
import { jaEPro, TOPO, type EstadoPlanos } from '@/lib/paginaPlanos';
import { formatarReais, PLANOS } from '@/lib/planos';
import { AcoesPlanos } from './BotaoAssinar';
import { EmailIlustrativo } from './EmailIlustrativo';
import { MONO } from './estilos';

const ICONES = [IconeSino, IconeRadar, IconeCalendario];
const PRO = PLANOS.find((p) => p.id === 'pro')!;

/** Cartão do topo da página de planos, no desenho do cartão do topo da inicial: texto à esquerda, o e-mail à direita. */
export function TopoPlanos({ pagamento, atual }: EstadoPlanos) {
  return (
    <section aria-labelledby="titulo-planos" className="border-b border-line bg-[linear-gradient(180deg,#d9e3f0_0%,#e6ecf4_55%,#eef1f3_100%)]">
      <div className="mx-auto grid w-full max-w-[1200px] gap-8 px-4 pb-10 pt-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:items-center lg:gap-14 lg:px-6 lg:pb-16 lg:pt-14">
      <div className="flex min-w-0 flex-col gap-6 lg:gap-7">
        <p className={MONO}>{TOPO.sobretitulo}</p>
        <div>
          <h1 id="titulo-planos" className="text-balance text-[36px] font-bold leading-[1.04] tracking-[-0.03em] text-ink md:text-[48px] lg:text-[60px] lg:tracking-[-0.035em]">
            {TOPO.titulo} <span className="text-mata">{TOPO.destaque}</span>
          </h1>
          <p className="mt-4 max-w-[54ch] text-pretty text-[17px] leading-relaxed text-[#2c3f5c] lg:text-[19px]">{TOPO.subtitulo}</p>
        </div>
        <ul aria-label="O que o Pro faz" className="m-0 flex list-none flex-wrap gap-2 p-0">
          {TOPO.beneficios.map((b, i) => {
            const Icone = ICONES[i];
            return (
              <li key={b} className="inline-flex h-10 items-center gap-2 rounded-full bg-raised pl-2.5 pr-3.5 text-[14px] font-semibold text-ink ring-1 ring-line">
                <Icone className="size-[18px] text-pin-strong" />
                {b}
              </li>
            );
          })}
        </ul>
        <div className="flex flex-col gap-3">
          <AcoesPlanos origem="topo" pagamento={pagamento} atual={atual} rotulo={TOPO.cta} />
          {jaEPro(atual) ? null : (
            <p className="text-[14px] text-ink-muted">
              Pro: <span className="text-ink">{formatarReais(PRO.centavosMes)}/mês</span> ou{' '}
              <span className="text-ink">{formatarReais(PRO.centavosAno)}/ano</span>
              {pagamento ? ' · Pix Automático ou cartão · cancele quando quiser' : null}
            </p>
          )}
        </div>
      </div>
      <EmailIlustrativo />
      </div>
    </section>
  );
}
