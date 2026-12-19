import type {
  DemandCategoryRow,
  DemandFilters,
  DemandMonthRow,
  DemandPeriods,
} from '../../../application/demand/models/demand.types.js';
import type { DemandInsightsRepository } from '../../../application/demand/ports/demand-insights.repository.js';
import { pool } from '../../database/connection.js';
import { SqlParams } from '../../database/sql-params.js';

/** Janelas de compra dos dois períodos: início inclusivo, fim exclusivo, em UTC. */
function periodWindows(periods: DemandPeriods, params: SqlParams) {
  const currentFrom = params.add(periods.current.from);
  const currentTo = params.add(periods.current.to);
  const comparisonFrom = params.add(periods.comparison.from);
  const comparisonTo = params.add(periods.comparison.to);

  const inCurrent = `(o.order_purchase_timestamp >= ${currentFrom} AND o.order_purchase_timestamp < ${currentTo})`;
  const inComparison = `(o.order_purchase_timestamp >= ${comparisonFrom} AND o.order_purchase_timestamp < ${comparisonTo})`;

  return {
    inCurrent,
    inComparison,
    // Cada intervalo usa `>=` e `<` direto na coluna (sem `OR` com parâmetro nulo), para o
    // planejador poder usar o índice de data.
    anyPeriod: `(${inCurrent} OR ${inComparison})`,
    periodLabel: `CASE WHEN ${inCurrent} THEN 'current' ELSE 'comparison' END`,
  };
}

interface MonthQueryRow {
  period: 'current' | 'comparison';
  month: string;
  orders: number;
  items: number;
  revenue: number;
  activeDays: number;
}

interface CategoryQueryRow {
  category: string | null;
  categoryEnglish: string | null;
  currentItems: number;
  comparisonItems: number;
}

/**
 * Consultas do Demand Intelligence que alimentam as regras de `demand-analysis`.
 *
 * Definições (as mesmas de `PostgresCategoriesRepository`, para os números baterem):
 * - Demanda pela data da compra, em todos os status.
 * - Pedido conta uma vez por mês e por categoria (DISTINCT), mesmo com vários itens dela.
 * - Receita é a soma de `price` dos itens, sem frete.
 *
 * Desempenho (medido no dataset completo, 99 mil pedidos): dois semestres em ~90 ms nos meses e ~45 ms
 * nas categorias (valores finais no capítulo 14). Só contagens saem do banco: o mês é a única agregação, e nenhuma linha de
 * pedido sobe para a aplicação. A categoria vem em uma passada única sobre as duas janelas, com
 * `COUNT(*) FILTER`, em vez de duas consultas.
 */
export class PostgresDemandInsightsRepository implements DemandInsightsRepository {
  async getMonthRows(filters: DemandFilters): Promise<DemandMonthRow[]> {
    const params = new SqlParams();
    const { anyPeriod, periodLabel } = periodWindows(filters.periods, params);

    // Com categoria, só a demanda é filtrada: a cobertura (dias com pedido) continua sendo a do
    // dataset todo, porque "faltam dados neste dia" não depende da categoria olhada.
    const categoryJoin = filters.category
      ? 'INNER JOIN products p ON p.product_id = oi.product_id'
      : '';
    const categoryCondition = filters.category
      ? `AND p.product_category_name = ${params.add(filters.category)}`
      : '';

    // Sem categoria, os pedidos vêm da `coverage` (um COUNT(*) simples sobre os pedidos que têm
    // itens). Com categoria, só o conjunto filtrado, pequeno, usa COUNT(DISTINCT): o DISTINCT
    // sobre o dataset todo forçava ordenação em disco (208 ms contra 92 ms medidos).
    const demandOrders = filters.category ? 'COUNT(DISTINCT o.order_id)::int AS orders,' : '';
    const ordersColumn = filters.category ? 'COALESCE(d.orders, 0)' : 'c.orders';

    const sql = `
      WITH coverage AS (
        SELECT
          ${periodLabel} AS period,
          to_char(o.order_purchase_timestamp, 'YYYY-MM') AS month,
          COUNT(*)::int AS orders,
          COUNT(DISTINCT o.order_purchase_timestamp::date)::int AS active_days
        FROM orders o
        WHERE ${anyPeriod}
          AND EXISTS (SELECT 1 FROM order_items oi WHERE oi.order_id = o.order_id)
        GROUP BY 1, 2
      ),

      demand AS (
        SELECT
          ${periodLabel} AS period,
          to_char(o.order_purchase_timestamp, 'YYYY-MM') AS month,
          ${demandOrders}
          COUNT(*)::int AS items,
          COALESCE(SUM(oi.price), 0)::float8 AS revenue
        FROM orders o
        INNER JOIN order_items oi ON oi.order_id = o.order_id
        ${categoryJoin}
        WHERE ${anyPeriod}
          ${categoryCondition}
        GROUP BY 1, 2
      )

      SELECT
        c.period,
        c.month,
        ${ordersColumn}::int AS orders,
        COALESCE(d.items, 0)::int AS items,
        COALESCE(d.revenue, 0)::float8 AS revenue,
        c.active_days AS "activeDays"
      FROM coverage c
      LEFT JOIN demand d ON d.period = c.period AND d.month = c.month
      ORDER BY c.period, c.month`;

    const result = await pool.query<MonthQueryRow>(sql, params.values);

    return result.rows;
  }

  async getCategoryRows(periods: DemandPeriods): Promise<DemandCategoryRow[]> {
    const params = new SqlParams();
    const { inCurrent, inComparison, anyPeriod } = periodWindows(periods, params);

    const sql = `
      SELECT
        p.product_category_name AS category,
        MAX(ct.product_category_name_english) AS "categoryEnglish",
        COUNT(*) FILTER (WHERE ${inCurrent})::int AS "currentItems",
        COUNT(*) FILTER (WHERE ${inComparison})::int AS "comparisonItems"
      FROM orders o
      INNER JOIN order_items oi ON oi.order_id = o.order_id
      INNER JOIN products p ON p.product_id = oi.product_id
      LEFT JOIN category_translation ct ON ct.product_category_name = p.product_category_name
      WHERE ${anyPeriod}
      GROUP BY p.product_category_name`;

    const result = await pool.query<CategoryQueryRow>(sql, params.values);

    return result.rows;
  }

  async categoryExists(category: string): Promise<boolean> {
    const result = await pool.query<{ found: boolean }>(
      'SELECT EXISTS (SELECT 1 FROM products WHERE product_category_name = $1) AS found',
      [category],
    );

    return result.rows[0]?.found ?? false;
  }
}
