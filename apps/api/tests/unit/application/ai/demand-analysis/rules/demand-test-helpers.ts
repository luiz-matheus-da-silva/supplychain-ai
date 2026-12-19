import type {
  DemandCategoryRow,
  DemandMonthRow,
  DemandPeriod,
} from '#src/application/demand/models/demand.types.js';

/** Período em dias inclusivos, como o usuário o informa ("2018-01-01" a "2018-06-30"). */
export function period(from: string, lastDay: string): DemandPeriod {
  return {
    from: new Date(`${from}T00:00:00.000Z`),
    to: new Date(new Date(`${lastDay}T00:00:00.000Z`).getTime() + 24 * 60 * 60 * 1000),
  };
}

export function monthRow(
  periodKey: 'current' | 'comparison',
  month: string,
  overrides: Partial<DemandMonthRow> = {},
): DemandMonthRow {
  return {
    period: periodKey,
    month,
    orders: 100,
    items: 120,
    revenue: 12000,
    activeDays: 28,
    ...overrides,
  };
}

export function categoryRow(
  category: string | null,
  currentItems: number,
  comparisonItems: number,
): DemandCategoryRow {
  return {
    category,
    categoryEnglish: category ? `${category}_en` : null,
    currentItems,
    comparisonItems,
  };
}
