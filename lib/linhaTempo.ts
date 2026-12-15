import { dataHora, prazo, semDataFinal } from './formato';
import type { Edital } from './tipos';

export type Etapa = { nome: string; quando: string; estado: 'feita' | 'atual' | 'futura'; detalhe?: string };

/**
 * Linha do tempo do edital, só com as datas que o PNCP trouxe (a sessão pública não vem no PNCP: não aparece). A etapa atual é a
 * próxima que ainda não aconteceu; depois do encerramento, nenhuma.
 */
export function etapasDoEdital(e: Pick<Edital, 'publicada_em' | 'abertura_em' | 'encerramento_em'>, agora: Date): Etapa[] {
  const brutas: Array<{ nome: string; iso: string }> = [];
  if (e.publicada_em) brutas.push({ nome: 'Publicação', iso: e.publicada_em });
  if (e.abertura_em && e.abertura_em !== e.publicada_em) brutas.push({ nome: 'Abertura das propostas', iso: e.abertura_em });
  if (e.encerramento_em) brutas.push({ nome: 'Encerramento das propostas', iso: e.encerramento_em });
  const atual = brutas.findIndex((b) => Date.parse(b.iso) > agora.getTime());
  return brutas.map((b, i) => {
    const encerramento = b.nome === 'Encerramento das propostas';
    const etapa: Etapa = {
      nome: b.nome,
      quando: encerramento && semDataFinal(b.iso) ? 'Sem data final' : dataHora(b.iso),
      estado: atual === -1 || i < atual ? 'feita' : i === atual ? 'atual' : 'futura',
    };
    if (encerramento && etapa.estado === 'atual' && !semDataFinal(b.iso)) etapa.detalhe = prazo(b.iso, agora).texto;
    return etapa;
  });
}
