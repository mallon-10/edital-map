import { formatInTimeZone, fromZonedTime } from 'date-fns-tz';

export const FUSO = 'America/Sao_Paulo';
/** Último instante com ano de 4 dígitos em UTC: depois dele o ISO sai "+010000-…". */
const MAIOR_DATA = Date.UTC(9999, 11, 31, 23, 59, 59);

/** Data do PNCP sem fuso ("2026-09-22T08:00:00"), lida como horário de Brasília, em ISO UTC. */
export function deBrasilia(valor: string | null | undefined): string | null {
  if (!valor || !valor.trim()) return null;
  const data = fromZonedTime(valor, FUSO);
  if (Number.isNaN(data.getTime())) throw new Error(`Data inválida do PNCP: ${valor}`);
  // "9999-12-31" é como o PNCP marca "sem data final"; no fuso de Brasília vira o ano 10000, que o Postgres recusa.
  return data.getTime() > MAIOR_DATA ? new Date(MAIOR_DATA).toISOString() : data.toISOString();
}

export function hojeBrasilia(agora: Date): string {
  return formatInTimeZone(agora, FUSO, 'yyyy-MM-dd');
}

export function somarDias(dia: string, n: number): string {
  const data = new Date(`${dia}T00:00:00Z`);
  data.setUTCDate(data.getUTCDate() + n);
  return data.toISOString().slice(0, 10);
}

export function paraPncp(dia: string): string {
  return dia.replaceAll('-', '');
}

export function inicioDoDia(dia: string): string {
  return deBrasilia(`${dia}T00:00:00`) as string;
}
