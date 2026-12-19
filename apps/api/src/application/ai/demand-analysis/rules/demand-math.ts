export const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

/** Arredonda para 2 casas, a precisão de todos os números entregues ao modelo e à tela. */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Dias inteiros entre `from` (inclusivo) e `to` (exclusivo). */
export function daysBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / DAY_IN_MILLISECONDS);
}

/** "2018-01-31" (UTC). */
export function toDayString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Desloca uma data em meses de calendário, em UTC (12 meses = mesmo dia do ano seguinte). */
export function addUtcMonths(date: Date, months: number): Date {
  const shifted = new Date(date.getTime());
  shifted.setUTCMonth(shifted.getUTCMonth() + months);
  return shifted;
}
