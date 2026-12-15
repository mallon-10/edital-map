import type { EstadoPlanos } from '@/lib/paginaPlanos';
import type { Periodo } from '@/lib/planos';
import { AssessoriaPlanos } from './AssessoriaPlanos';
import { BeneficiosPro } from './BeneficiosPro';
import { ChamadaFinal } from './ChamadaFinal';
import { ComoFunciona } from './ComoFunciona';
import { ComparacaoPlanos } from './ComparacaoPlanos';
import { ConfiancaPlanos } from './ConfiancaPlanos';
import { PerguntasPlanos } from './PerguntasPlanos';
import { PeriodoProvider } from './Periodo';
import { SecaoPrecos } from './SecaoPrecos';
import { TopoPlanos } from './TopoPlanos';

/**
 * Página de planos (spec 2026-10-21-planos-conversao-design.md), no visual da inicial nova: topo, como funciona, preços,
 * benefícios, comparação, confiança, perguntas, o curso (aprender a participar) e chamada final. O período do alternador vale para todos os "Assinar o Pro".
 */
export function ConteudoPlanos({ pagamento, atual, periodoInicial = 'mensal' }: EstadoPlanos & { periodoInicial?: Periodo }) {
  return (
    <PeriodoProvider inicial={periodoInicial}>
      <TopoPlanos pagamento={pagamento} atual={atual} />
      <main className="mx-auto flex w-full max-w-[1200px] flex-col gap-12 px-4 pb-12 pt-10 md:gap-16 lg:gap-20 lg:px-6 lg:pb-16 lg:pt-16">
        <ComoFunciona />
        <SecaoPrecos pagamento={pagamento} atual={atual} />
        <BeneficiosPro />
        <ComparacaoPlanos />
        <ConfiancaPlanos />
        <PerguntasPlanos />
        <AssessoriaPlanos />
        <ChamadaFinal pagamento={pagamento} atual={atual} />
      </main>
    </PeriodoProvider>
  );
}
