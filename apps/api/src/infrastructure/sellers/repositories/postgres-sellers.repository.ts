import { buildPaginationMeta } from '../../../application/shared/pagination.js';
import { pool } from '../../database/connection.js';
import { SqlParams } from '../../database/sql-params.js';

import type {
  SellerFilters,
  SellerListItem,
  SellerSortField,
  PaginatedSellers,
} from '../../../application/sellers/models/seller.types.js';

import type { SellersRepository } from '../../../application/sellers/ports/sellers.repository.js';

/**
 * Colunas permitidas para ordenar (whitelist). Os valores são os apelidos das colunas do
 * SELECT final, então a ordenação vale para métricas agregadas também.
 */
const SELLER_SORT_COLUMNS: Record<SellerSortField, string> = {
  sellerId: 's.seller_id',
  totalOrders: '"totalOrders"',
  totalItemRevenue: '"totalItemRevenue"',
  lateDeliveryRate: '"lateDeliveryRate"',
  averageReviewScore: '"averageReviewScore"',
};

interface CountRow {
  total: number;
}

interface SellerRow {
  sellerId: string;
  zipCodePrefix: string | null;
  city: string | null;
  state: string | null;

  totalOrders: number;
  totalItems: number;

  totalItemRevenue: number;
  totalFreight: number;

  eligibleDeliveredOrders: number;
  lateDeliveredOrders: number;
  lateDeliveryRate: number | null;

  averageReviewScore: number | null;
  reviewCount: number;
}

/** Monta o WHERE sobre a tabela de vendedores (filtros cadastrais). */
function buildSellerWhere(filters: SellerFilters, params: SqlParams): string {
  const conditions: string[] = [];

  if (filters.sellerId) {
    conditions.push(`s.seller_id = ${params.add(filters.sellerId)}`);
  }

  if (filters.search) {
    // Um único marcador reaproveitado nas três colunas.
    const pattern = params.add(`%${filters.search}%`);

    conditions.push(
      `(s.seller_id ILIKE ${pattern} OR s.city ILIKE ${pattern} OR s.state ILIKE ${pattern})`,
    );
  }

  if (filters.city) {
    conditions.push(`s.city ILIKE ${params.add(`%${filters.city}%`)}`);
  }

  if (filters.state) {
    conditions.push(`UPPER(s.state) = ${params.add(filters.state.toUpperCase())}`);
  }

  return conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
}

/** Monta as condições de período sobre a data de compra do pedido (início inclusivo). */
function buildPeriodConditions(filters: SellerFilters, params: SqlParams): string {
  const conditions: string[] = [];

  if (filters.from) {
    conditions.push(`AND o.order_purchase_timestamp >= ${params.add(filters.from)}`);
  }

  if (filters.to) {
    conditions.push(`AND o.order_purchase_timestamp < ${params.add(filters.to)}`);
  }

  return conditions.join('\n          ');
}

export class PostgresSellersRepository implements SellersRepository {
  async list(filters: SellerFilters): Promise<PaginatedSellers> {
    // Consulta de contagem: só os filtros cadastrais, com seus próprios parâmetros.
    const countParams = new SqlParams();
    const countWhere = buildSellerWhere(filters, countParams);

    // Consulta da lista: filtros cadastrais + período + paginação.
    const params = new SqlParams();
    const whereClause = buildSellerWhere(filters, params);
    const periodConditions = buildPeriodConditions(filters, params);

    const sortColumn = SELLER_SORT_COLUMNS[filters.sortBy ?? 'sellerId'];
    const sortDirection = filters.sortOrder === 'desc' ? 'DESC' : 'ASC';

    const limitPlaceholder = params.add(filters.limit);
    const offsetPlaceholder = params.add((filters.page - 1) * filters.limit);

    const listQuery = `
      WITH filtered_seller_orders AS MATERIALIZED (
        -- Um pedido pode ter vários itens do mesmo vendedor; DISTINCT garante
        -- uma linha por par (vendedor, pedido) e evita contar o pedido em dobro.
        SELECT DISTINCT
          oi.seller_id,
          o.order_id,
          o.order_delivered_customer_date,
          o.order_estimated_delivery_date

        FROM order_items oi

        INNER JOIN orders o
          ON o.order_id = oi.order_id

        WHERE 1 = 1
          ${periodConditions}
      ),

      seller_order_metrics AS (
        SELECT
          seller_id,

          COUNT(*)::int AS total_orders,

          COUNT(*) FILTER (
            WHERE
              order_delivered_customer_date IS NOT NULL
              AND order_estimated_delivery_date IS NOT NULL
          )::int AS eligible_delivered_orders,

          COUNT(*) FILTER (
            WHERE
              order_delivered_customer_date IS NOT NULL
              AND order_estimated_delivery_date IS NOT NULL
              AND order_delivered_customer_date > order_estimated_delivery_date
          )::int AS late_delivered_orders

        FROM filtered_seller_orders

        GROUP BY seller_id
      ),

      -- Receita e frete são agregados por item, separados das avaliações, para o
      -- JOIN com reviews não multiplicar os valores.
      seller_item_metrics AS (
        SELECT
          fso.seller_id,

          COUNT(oi.order_item_id)::int AS total_items,

          COALESCE(SUM(oi.price), 0)::float8 AS total_item_revenue,

          COALESCE(SUM(oi.freight_value), 0)::float8 AS total_freight

        FROM filtered_seller_orders fso

        INNER JOIN order_items oi
          ON oi.seller_id = fso.seller_id
          AND oi.order_id = fso.order_id

        GROUP BY fso.seller_id
      ),

      seller_review_metrics AS (
        SELECT
          fso.seller_id,

          COUNT(r.review_id)::int AS review_count,

          ROUND(AVG(r.score)::numeric, 2)::float8 AS average_review_score

        FROM filtered_seller_orders fso

        INNER JOIN reviews r
          ON r.order_id = fso.order_id

        GROUP BY fso.seller_id
      )

      SELECT
        s.seller_id AS "sellerId",
        s.zip_code_prefix AS "zipCodePrefix",
        s.city,
        s.state,

        COALESCE(som.total_orders, 0)::int AS "totalOrders",

        COALESCE(sim.total_items, 0)::int AS "totalItems",

        COALESCE(sim.total_item_revenue, 0)::float8 AS "totalItemRevenue",

        COALESCE(sim.total_freight, 0)::float8 AS "totalFreight",

        COALESCE(som.eligible_delivered_orders, 0)::int AS "eligibleDeliveredOrders",

        COALESCE(som.late_delivered_orders, 0)::int AS "lateDeliveredOrders",

        -- Sem pedidos elegíveis a taxa não existe (null), e não é 0%.
        CASE
          WHEN COALESCE(som.eligible_delivered_orders, 0) = 0
            THEN NULL

          ELSE ROUND(
            (
              som.late_delivered_orders::numeric
              / som.eligible_delivered_orders
            ) * 100,
            2
          )::float8
        END AS "lateDeliveryRate",

        srm.average_review_score AS "averageReviewScore",

        COALESCE(srm.review_count, 0)::int AS "reviewCount"

      FROM sellers s

      LEFT JOIN seller_order_metrics som
        ON som.seller_id = s.seller_id

      LEFT JOIN seller_item_metrics sim
        ON sim.seller_id = s.seller_id

      LEFT JOIN seller_review_metrics srm
        ON srm.seller_id = s.seller_id

      ${whereClause}

      ORDER BY
        ${sortColumn} ${sortDirection} NULLS LAST,
        s.seller_id ASC

      LIMIT ${limitPlaceholder}
      OFFSET ${offsetPlaceholder};
    `;

    const [countResult, listResult] = await Promise.all([
      pool.query<CountRow>(
        `SELECT COUNT(*)::int AS total FROM sellers s ${countWhere};`,
        countParams.values,
      ),
      pool.query<SellerRow>(listQuery, params.values),
    ]);

    const totalItems = countResult.rows[0]?.total ?? 0;

    return {
      data: listResult.rows.map(
        (row): SellerListItem => ({
          sellerId: row.sellerId,
          zipCodePrefix: row.zipCodePrefix,
          city: row.city,
          state: row.state,

          totalOrders: Number(row.totalOrders),
          totalItems: Number(row.totalItems),

          totalItemRevenue: Number(row.totalItemRevenue),
          totalFreight: Number(row.totalFreight),

          eligibleDeliveredOrders: Number(row.eligibleDeliveredOrders),
          lateDeliveredOrders: Number(row.lateDeliveredOrders),

          lateDeliveryRate: row.lateDeliveryRate === null ? null : Number(row.lateDeliveryRate),

          averageReviewScore:
            row.averageReviewScore === null ? null : Number(row.averageReviewScore),

          reviewCount: Number(row.reviewCount),
        }),
      ),

      pagination: buildPaginationMeta(filters.page, filters.limit, totalItems),
    };
  }
}
