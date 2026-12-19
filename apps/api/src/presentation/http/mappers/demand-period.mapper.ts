import type { DemandPeriod } from '../../../application/demand/models/demand.types.js';

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

/**
 * Converte um período da API (dias inclusivos, em texto) para o da aplicação: `from` inclusivo e
 * `to` EXCLUSIVO (00:00 do dia seguinte), a mesma convenção de `toAnalyticsDateFilter`.
 */
export function toDemandPeriod(period: { from: string; to: string }): DemandPeriod {
  const inclusiveEnd = new Date(`${period.to}T00:00:00.000Z`);

  return {
    from: new Date(`${period.from}T00:00:00.000Z`),
    to: new Date(inclusiveEnd.getTime() + DAY_IN_MILLISECONDS),
  };
}
