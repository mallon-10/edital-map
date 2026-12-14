import { inicioDoDia } from '@/worker/datas';

/** Linha de sync_estado de uma modalidade (chave atualizacao:BR:<modalidade>). */
export type EstadoDaModalidade = { ultima_data: string; ultima_execucao: string | null; status: string | null };

/**
 * Desde quando os dados estão completos: a modalidade mais atrasada manda. Em dia, vale a hora da última rodada boa; parada ou
 * com erro, só o começo do dia até onde ela leu. Antes valia a rodada boa mais recente de qualquer modalidade, e o site podia
 * dizer "atualizado há 1 h" com os pregões parados há dias.
 */
export function dadosCompletosAte(estados: readonly EstadoDaModalidade[]): string | null {
  const datas = estados.map((e) => (e.status === 'ok' && e.ultima_execucao ? new Date(e.ultima_execucao).toISOString() : inicioDoDia(e.ultima_data)));
  return datas.sort()[0] ?? null;
}
