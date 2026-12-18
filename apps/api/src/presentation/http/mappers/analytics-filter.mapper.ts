import type { AnalyticsDateFilter } from '../../../application/analytics/models/analytics.types.js';

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

/** Qualquer entrada HTTP que traga um período em dias (YYYY-MM-DD). */
interface DateRangeInput {
  from?: string | undefined;
  to?: string | undefined;
}

/**
 * Converte o período da API (datas em texto, início e fim INCLUSIVOS) para o filtro da
 * aplicação (início inclusivo, fim EXCLUSIVO).
 *
 * O fim vira "00:00 do dia seguinte": assim `to=2026-01-31` inclui o dia 31 inteiro,
 * e a consulta usa `< to`, que é segura para timestamps com hora.
 */
export function toAnalyticsDateFilter(query: DateRangeInput): AnalyticsDateFilter {
  const filters: AnalyticsDateFilter = {};

  if (query.from) {
    filters.from = new Date(`${query.from}T00:00:00.000Z`);
  }

  if (query.to) {
    const inclusiveEnd = new Date(`${query.to}T00:00:00.000Z`);

    filters.to = new Date(inclusiveEnd.getTime() + DAY_IN_MILLISECONDS);
  }

  return filters;
}
