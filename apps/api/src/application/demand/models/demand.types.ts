/**
 * Tipos de entrada da análise de demanda: o que o repositório devolve e o que a regra consome.
 *
 * Só contagens e somas saem do banco. Variação, ranking e comparação são código puro (regras em
 * `application/ai/demand-analysis/rules/`).
 */

/** Rótulo de cada um dos dois períodos comparados. */
export type DemandPeriodKey = 'current' | 'comparison';

/**
 * Um período em dias inteiros, em UTC. `from` é inclusivo e `to` é EXCLUSIVO (00:00 do dia
 * seguinte ao último dia pedido), a mesma convenção dos demais filtros de período da aplicação.
 */
export interface DemandPeriod {
  from: Date;
  to: Date;
}

/** Os dois períodos comparados: o atual e o de comparação (base da variação). */
export interface DemandPeriods {
  current: DemandPeriod;
  comparison: DemandPeriod;
}

/** Filtros da consulta: os dois períodos e, opcionalmente, uma categoria (nome original). */
export interface DemandFilters {
  periods: DemandPeriods;
  category?: string;
}

/**
 * Demanda de um mês dentro de um período. O pedido pertence a um único mês (data da compra),
 * então somar `orders` entre meses é exato; o mesmo vale para `activeDays`.
 */
export interface DemandMonthRow {
  period: DemandPeriodKey;
  /** "2018-01" (UTC). */
  month: string;
  /** Pedidos distintos com ao menos um item (da categoria, quando há filtro). */
  orders: number;
  items: number;
  /** Soma de `price` dos itens, sem frete. */
  revenue: number;
  /** Dias do mês, dentro do período, com ao menos um pedido. */
  activeDays: number;
}

/**
 * Itens de uma categoria nos dois períodos. `category` nulo agrega os itens de produtos sem
 * categoria, que entram nos totais gerais mas ficam fora do ranking.
 */
export interface DemandCategoryRow {
  category: string | null;
  categoryEnglish: string | null;
  currentItems: number;
  comparisonItems: number;
}
