
import { pool } from '../../database/connection.js';
import { toUtcTimestamp } from '../../database/sql-params.js';

import type { AnalyticsRepository } from '../../../application/analytics/ports/analytics.repository.js';

import type {
    AnalyticsDateFilter,
    DashboardSummary,
    DeliveryMetrics,
} from '../../../application/analytics/models/analytics.types.js';

interface DashboardSummaryRow {
    totalOrders: number;
    totalItemRevenue: number;
    totalFreight: number;
    averageOrderValue: number;
    lateDeliveredOrders: number;
    lateDeliveryRate: number;
    averageReviewScore: number | null;
}

interface DeliveryMetricsRow {
    totalDeliveredOrders: number;
    onTimeDeliveredOrders: number;
    lateDeliveredOrders: number;
    lateDeliveryRate: number;
    averageDeliveryDays: number | null;
}

interface SqlFilter {
    whereClause: string;
    values: string[];
}

/**
 * Constrói filtros parametrizados para o período de compra.
 *
 * A data inicial é inclusiva.
 * A data final é exclusiva.
 *
 * Não utiliza OR com parâmetros nulos, preservando
 * a possibilidade de utilização do índice de data.
 */
function buildPurchaseDateFilter(
    filters: AnalyticsDateFilter,
): SqlFilter {
    const conditions: string[] = [];
    const values: string[] = [];

    if (filters.from) {
        values.push(toUtcTimestamp(filters.from));

        conditions.push(
            `o.order_purchase_timestamp >= $${values.length}::timestamp`,
        );
    }

    if (filters.to) {
        values.push(toUtcTimestamp(filters.to));

        conditions.push(
            `o.order_purchase_timestamp < $${values.length}::timestamp`,
        );
    }

    return {
        whereClause:
            conditions.length > 0
                ? `WHERE ${conditions.join(' AND ')}`
                : '',
        values,
    };
}

export class PostgresAnalyticsRepository
    implements AnalyticsRepository {
    async getDashboardSummary(
        filters: AnalyticsDateFilter,
    ): Promise<DashboardSummary> {
        const { whereClause, values } =
            buildPurchaseDateFilter(filters);

        const result = await pool.query<DashboardSummaryRow>(
            `
      WITH filtered_orders AS MATERIALIZED (
        SELECT
          o.order_id,
          o.order_delivered_customer_date,
          o.order_estimated_delivery_date
        FROM orders o
        ${whereClause}
      ),

      order_aggregation AS (
        SELECT
          COUNT(*)::float8 AS total_orders
        FROM filtered_orders
      ),

      item_aggregation AS (
        SELECT
          COALESCE(SUM(oi.price), 0)::numeric
            AS total_item_revenue,

          COALESCE(SUM(oi.freight_value), 0)::numeric
            AS total_freight

        FROM filtered_orders fo
        INNER JOIN order_items oi
          ON oi.order_id = fo.order_id
      ),

      delivery_aggregation AS (
        SELECT
          COUNT(*) FILTER (
            WHERE fo.order_delivered_customer_date >
                  fo.order_estimated_delivery_date
          )::float8 AS late_delivered_orders,

          COUNT(*)::float8 AS comparable_delivered_orders

        FROM filtered_orders fo
        WHERE fo.order_delivered_customer_date IS NOT NULL
          AND fo.order_estimated_delivery_date IS NOT NULL
      ),

      review_aggregation AS (
        SELECT
          AVG(r.score)::numeric AS average_review_score

        FROM filtered_orders fo
        INNER JOIN reviews r
          ON r.order_id = fo.order_id
      )

      SELECT
        oa.total_orders AS "totalOrders",

        ROUND(ia.total_item_revenue, 2)::float8
          AS "totalItemRevenue",

        ROUND(ia.total_freight, 2)::float8
          AS "totalFreight",

        CASE
          WHEN oa.total_orders = 0 THEN 0
         ELSE ROUND(
  (
    ia.total_item_revenue /
    oa.total_orders::numeric
  ),
  2
)::float8
        END AS "averageOrderValue",

        da.late_delivered_orders AS "lateDeliveredOrders",

        CASE
          WHEN da.comparable_delivered_orders = 0 THEN 0
          ELSE ROUND(
            (
              da.late_delivered_orders /
              da.comparable_delivered_orders
            )::numeric * 100,
            2
          )::float8
        END AS "lateDeliveryRate",

        ROUND(
          ra.average_review_score,
          2
        )::float8 AS "averageReviewScore"

      FROM order_aggregation oa
      CROSS JOIN item_aggregation ia
      CROSS JOIN delivery_aggregation da
      CROSS JOIN review_aggregation ra
      `,
            values,
        );

        return result.rows[0] ?? {
            totalOrders: 0,
            totalItemRevenue: 0,
            totalFreight: 0,
            averageOrderValue: 0,
            lateDeliveredOrders: 0,
            lateDeliveryRate: 0,
            averageReviewScore: null,
        };
    }

    async getDeliveryMetrics(
        filters: AnalyticsDateFilter,
    ): Promise<DeliveryMetrics> {
        const { whereClause, values } =
            buildPurchaseDateFilter(filters);

        const result = await pool.query<DeliveryMetricsRow>(
            `
      SELECT
        COUNT(*)::float8 AS "totalDeliveredOrders",

        COUNT(*) FILTER (
          WHERE o.order_delivered_customer_date <=
                o.order_estimated_delivery_date
        )::float8 AS "onTimeDeliveredOrders",

        COUNT(*) FILTER (
          WHERE o.order_delivered_customer_date >
                o.order_estimated_delivery_date
        )::float8 AS "lateDeliveredOrders",

        ROUND(
          COALESCE(
            (
              COUNT(*) FILTER (
                WHERE o.order_delivered_customer_date >
                      o.order_estimated_delivery_date
              )::numeric
              /
              NULLIF(COUNT(*), 0)
            ) * 100,
            0
          ),
          2
        )::float8 AS "lateDeliveryRate",

        -- Tempo de entrega: compra -> entrega ao cliente, em dias (86400 s = 1 dia).
        -- Pedidos entregues ANTES da compra são dado inconsistente e ficam de fora.
        ROUND(
          (
            AVG(
              EXTRACT(
                EPOCH FROM (
                  o.order_delivered_customer_date - o.order_purchase_timestamp
                )
              ) / 86400
            ) FILTER (
              WHERE o.order_purchase_timestamp IS NOT NULL
                AND o.order_delivered_customer_date >= o.order_purchase_timestamp
            )
          )::numeric,
          2
        )::float8 AS "averageDeliveryDays"

      FROM orders o

      ${whereClause
                ? `${whereClause} AND`
                : 'WHERE'
            }
        o.order_delivered_customer_date IS NOT NULL
        AND o.order_estimated_delivery_date IS NOT NULL
      `,
            values,
        );

        return result.rows[0] ?? {
            totalDeliveredOrders: 0,
            onTimeDeliveredOrders: 0,
            lateDeliveredOrders: 0,
            lateDeliveryRate: 0,
            averageDeliveryDays: null,
        };
    }
}
