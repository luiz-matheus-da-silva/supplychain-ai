import { pool } from '../../database/connection.js';

import type {
  SellerFilters,
  SellerListItem,
  PaginatedSellers,
} from '../../../application/sellers/models/seller.types.js';

import type {
  SellersRepository,
} from '../../../application/sellers/ports/sellers.repository.js';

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

export class PostgresSellersRepository implements SellersRepository {
  async list(filters: SellerFilters): Promise<PaginatedSellers> {
    const conditions: string[] = [];
    const values: unknown[] = [];

    const addFilter = (
      condition: string,
      value: unknown,
    ): void => {
      values.push(value);

      conditions.push(
        condition.replace('?', `$${values.length}`),
      );
    };

    if (filters.sellerId) {
      addFilter('s.seller_id = ?', filters.sellerId);
    }

    if (filters.search) {
      values.push(
        `%${filters.search}%`,
        `%${filters.search}%`,
        `%${filters.search}%`,
      );

      const searchPosition = values.length - 2;

      conditions.push(`
        (
          s.seller_id ILIKE $${searchPosition}
          OR s.city ILIKE $${searchPosition + 1}
          OR s.state ILIKE $${searchPosition + 2}
        )
      `);
    }

    if (filters.city) {
      addFilter('s.city ILIKE ?', `%${filters.city}%`);
    }

    if (filters.state) {
      addFilter('UPPER(s.state) = ?', filters.state.toUpperCase());
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM sellers s
      ${whereClause};
    `;

    const countValues = [...values];

    const periodConditions: string[] = [];
    const listValues: unknown[] = [];

    if (filters.from) {
      listValues.push(filters.from);

      periodConditions.push(
        `o.order_purchase_timestamp >= $${listValues.length}`,
      );
    }

    if (filters.to) {
      listValues.push(filters.to);

      periodConditions.push(
        `o.order_purchase_timestamp < $${listValues.length}`,
      );
    }

    const periodWhereClause = periodConditions.length
      ? `AND ${periodConditions.join(' AND ')}`
      : '';

    const sellerValues = [...values];

    const periodOffset = sellerValues.length;

    const adjustedPeriodConditions = periodConditions.map(
      (condition) => {
        return condition.replace(
          /\$(\d+)/g,
          (_, position: string) =>
            `$${Number(position) + periodOffset}`,
        );
      },
    );

    const adjustedPeriodWhereClause =
      adjustedPeriodConditions.length
        ? `AND ${adjustedPeriodConditions.join(' AND ')}`
        : '';

    const paginationValues = [
      ...sellerValues,
      ...listValues,
    ];

    const limitPosition = paginationValues.length + 1;
    const offsetPosition = paginationValues.length + 2;

    paginationValues.push(
      filters.limit,
      (filters.page - 1) * filters.limit,
    );

    const listQuery = `
      WITH filtered_seller_orders AS MATERIALIZED (
        SELECT DISTINCT
          oi.seller_id,
          o.order_id,
          o.order_delivered_customer_date,
          o.order_estimated_delivery_date

        FROM order_items oi

        INNER JOIN orders o
          ON o.order_id = oi.order_id

        WHERE 1 = 1
          ${periodWhereClause.replace(
            /\$(\d+)/g,
            (_, position: string) =>
              `$${Number(position) + periodOffset}`,
          )}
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

      seller_item_metrics AS (
        SELECT
          fso.seller_id,

          COUNT(oi.order_item_id)::int AS total_items,

          COALESCE(
            SUM(oi.price),
            0
          )::float8 AS total_item_revenue,

          COALESCE(
            SUM(oi.freight_value),
            0
          )::float8 AS total_freight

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

          ROUND(
            AVG(r.score)::numeric,
            2
          )::float8 AS average_review_score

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

        COALESCE(
          som.total_orders,
          0
        )::int AS "totalOrders",

        COALESCE(
          sim.total_items,
          0
        )::int AS "totalItems",

        COALESCE(
          sim.total_item_revenue,
          0
        )::float8 AS "totalItemRevenue",

        COALESCE(
          sim.total_freight,
          0
        )::float8 AS "totalFreight",

        COALESCE(
          som.eligible_delivered_orders,
          0
        )::int AS "eligibleDeliveredOrders",

        COALESCE(
          som.late_delivered_orders,
          0
        )::int AS "lateDeliveredOrders",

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

        COALESCE(
          srm.review_count,
          0
        )::int AS "reviewCount"

      FROM sellers s

      LEFT JOIN seller_order_metrics som
        ON som.seller_id = s.seller_id

      LEFT JOIN seller_item_metrics sim
        ON sim.seller_id = s.seller_id

      LEFT JOIN seller_review_metrics srm
        ON srm.seller_id = s.seller_id

      ${whereClause}

      ORDER BY
        s.seller_id ASC

      LIMIT $${limitPosition}
      OFFSET $${offsetPosition};
    `;

    const [countResult, listResult] = await Promise.all([
      pool.query<CountRow>(
        countQuery,
        countValues,
      ),

      pool.query<SellerRow>(
        listQuery,
        paginationValues,
      ),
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

          eligibleDeliveredOrders: Number(
            row.eligibleDeliveredOrders,
          ),

          lateDeliveredOrders: Number(
            row.lateDeliveredOrders,
          ),

          lateDeliveryRate:
            row.lateDeliveryRate === null
              ? null
              : Number(row.lateDeliveryRate),

          averageReviewScore:
            row.averageReviewScore === null
              ? null
              : Number(row.averageReviewScore),

          reviewCount: Number(row.reviewCount),
        }),
      ),

      pagination: {
        page: filters.page,
        limit: filters.limit,
        totalItems,
        totalPages: Math.ceil(
          totalItems / filters.limit,
        ),
      },
    };
  }
}