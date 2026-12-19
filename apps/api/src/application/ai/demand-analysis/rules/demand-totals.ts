import type { DemandMonthRow, DemandPeriod } from '../../../demand/models/demand.types.js';

import { addUtcMonths, daysBetween, round2, toDayString } from './demand-math.js';
import type { DemandSeriesPoint, PeriodTotals } from './demand-types.js';

const DAY_IN_MS = 24 * 60 * 60 * 1000;

/** "2018-01" (UTC) de uma data. */
function monthOf(date: Date): string {
  return date.toISOString().slice(0, 7);
}

/**
 * Totais de um período a partir das linhas por mês. Tudo é soma exata: o pedido pertence a um
 * único mês, então `orders`, `items`, `revenue` e `activeDays` somam sem dupla contagem.
 */
export function buildPeriodTotals(period: DemandPeriod, rows: DemandMonthRow[]): PeriodTotals {
  const days = daysBetween(period.from, period.to);

  const orders = rows.reduce((sum, row) => sum + row.orders, 0);
  const items = rows.reduce((sum, row) => sum + row.items, 0);
  const revenue = round2(rows.reduce((sum, row) => sum + row.revenue, 0));
  const activeDays = rows.reduce((sum, row) => sum + row.activeDays, 0);

  return {
    from: toDayString(period.from),
    // `to` do período é exclusivo; ao usuário mostramos o último dia, inclusivo.
    to: toDayString(new Date(period.to.getTime() - DAY_IN_MS)),
    days,
    activeDays,
    activeDayPercent: round2((activeDays / days) * 100),
    orders,
    items,
    revenue,
    // Sem pedidos não existe ticket médio (e nunca vira zero).
    averageTicket: orders > 0 ? round2(revenue / orders) : null,
    itemsPerDay: round2(items / days),
    ordersPerDay: round2(orders / days),
  };
}

/**
 * Série mensal do período, com TODOS os meses que o intervalo toca (mês sem pedido entra com
 * zeros e `activeDays: 0`, para a tela marcar lacuna e não demanda zero). Um mês é `partial`
 * quando o período começa depois do dia 1 ou termina antes do fim do mês.
 */
export function buildDemandSeries(
  period: DemandPeriod,
  rows: DemandMonthRow[],
): DemandSeriesPoint[] {
  const byMonth = new Map(rows.map((row) => [row.month, row]));
  const points: DemandSeriesPoint[] = [];

  // Percorre do mês de `from` ao mês do último dia do período.
  const lastDay = new Date(period.to.getTime() - DAY_IN_MS);
  let cursor = new Date(Date.UTC(period.from.getUTCFullYear(), period.from.getUTCMonth(), 1));

  while (cursor <= lastDay) {
    const nextMonth = addUtcMonths(cursor, 1);
    const row = byMonth.get(monthOf(cursor));

    points.push({
      month: monthOf(cursor),
      orders: row?.orders ?? 0,
      items: row?.items ?? 0,
      revenue: round2(row?.revenue ?? 0),
      activeDays: row?.activeDays ?? 0,
      partial: period.from > cursor || period.to < nextMonth,
    });

    cursor = nextMonth;
  }

  return points;
}
