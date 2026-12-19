/** Saídas da regra de demanda, entregues ao modelo (compactas) e à tela (completas). */

/** Totais de um período, calculados em código a partir das linhas por mês. */
export interface PeriodTotals {
  /** Primeiro dia, inclusivo ("2018-01-01"). */
  from: string;
  /** Último dia, inclusivo ("2018-06-30"). */
  to: string;
  days: number;
  /** Dias com ao menos um pedido. */
  activeDays: number;
  /** `activeDays / days`, em %. */
  activeDayPercent: number;
  orders: number;
  items: number;
  revenue: number;
  /** Receita por pedido; `null` sem pedidos. */
  averageTicket: number | null;
  itemsPerDay: number;
  ordersPerDay: number;
}

/** Um valor nos dois períodos e a diferença entre eles. */
export interface Variation {
  current: number;
  comparison: number;
  /** `current - comparison`. */
  change: number;
  /** `null` quando a base (comparação) é zero: não existe percentual sobre zero. */
  changePercent: number | null;
}

export type DemandDirection = 'growth' | 'decline' | 'stable';

export interface OverallVariation {
  orders: Variation;
  items: Variation;
  revenue: Variation;
  /** `null` se algum dos períodos não tem pedidos. */
  averageTicket: Variation | null;
  /** Leitura justa quando as durações diferem (31 dias contra 28). */
  itemsPerDay: Variation;
  /** Sobre itens, ou itens por dia quando as durações diferem. Calculada em código. */
  direction: DemandDirection;
}

/** `new`: zero itens na base; `gone`: zero itens no período atual; `regular`: nos dois. */
export type CategoryStatus = 'new' | 'gone' | 'regular';

export interface CategoryMove {
  /** Nome original (ex.: "cama_mesa_banho"). */
  category: string;
  categoryEnglish: string | null;
  currentItems: number;
  comparisonItems: number;
  /** `current - comparison`, em itens. */
  change: number;
  /** `null` fora de `regular` ou com base abaixo de `MIN_CATEGORY_ITEMS`. */
  changePercent: number | null;
  /** % da variação total de itens que esta categoria explica; `null` se a variação total é zero. */
  shareOfTotalChange: number | null;
  /** % dos itens categorizados do período atual / de comparação. */
  currentShare: number;
  comparisonShare: number;
  /** `currentShare - comparisonShare`, em pontos percentuais. */
  shareChangePp: number;
  status: CategoryStatus;
}

export interface CategoryBreakdown {
  /** Maiores ganhos absolutos de itens, do maior para o menor. */
  topGainers: CategoryMove[];
  /** Maiores perdas absolutas de itens, da maior para a menor. */
  topLosers: CategoryMove[];
  /** Maiores mudanças de participação (em módulo), do maior para o menor. */
  topShareShifts: CategoryMove[];
  /** % do movimento bruto (soma dos módulos) concentrado nas 3 maiores; `null` com menos de 3. */
  top3ShareOfMovement: number | null;
  /** Itens de produtos sem categoria: nos totais, fora do ranking. */
  uncategorizedItems: { current: number; comparison: number };
  /** Categorias que entraram no ranking (com `MIN_CATEGORY_ITEMS` em algum dos períodos). */
  analyzedCategories: number;
}

/** Um mês da série, para o gráfico dos dois períodos. */
export interface DemandSeriesPoint {
  /** "2018-01" (UTC). */
  month: string;
  orders: number;
  items: number;
  revenue: number;
  /** Dias do mês, dentro do período, com pedido. Zero é lacuna de dados, não demanda zero. */
  activeDays: number;
  /** O mês não está inteiro dentro do período. */
  partial: boolean;
}

export interface DemandContext {
  /** Os períodos são a mesma época do ano (um deslocado 12 meses cai sobre o outro). */
  sameSeason: boolean;
  /** As durações diferem mais que `DURATION_MISMATCH_RATIO`. */
  durationMismatch: boolean;
  /** Algum período está abaixo de `MIN_ACTIVE_DAY_RATIO` de dias com pedido. */
  thinCoverage: boolean;
}

export interface DemandVariations {
  current: PeriodTotals;
  comparison: PeriodTotals;
  overall: OverallVariation;
  /** `null` quando a análise é de uma categoria só: não há ranking dentro de uma categoria. */
  categories: CategoryBreakdown | null;
  series: { current: DemandSeriesPoint[]; comparison: DemandSeriesPoint[] };
  context: DemandContext;
  /** Determinísticas, geradas pela regra. */
  limitations: string[];
}
