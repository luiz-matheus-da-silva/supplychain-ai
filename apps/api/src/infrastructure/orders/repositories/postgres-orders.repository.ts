
import { pool } from '../../database/connection.js';

import type {
  OrderDetail,
  OrderFilters,
  OrderListItem,
  PaginatedOrders,
} from '../../../application/orders/models/order.types.js';

import type { OrdersRepository } from '../../../application/orders/ports/orders.repository.js';

interface CountRow {
  total: number;
}

interface OrderListRow {
  orderId: string;
  customerId: string;
  status: string;
  purchaseTimestamp: Date | null;
  deliveredCustomerAt: Date | null;
  estimatedDeliveryAt: Date | null;
  itemCount: number;
  totalItemValue: number;
  totalFreight: number;
}

interface OrderHeaderRow {
  orderId: string;
  customerId: string;
  status: string;
  purchaseTimestamp: Date | null;
  approvedAt: Date | null;
  deliveredCarrierAt: Date | null;
  deliveredCustomerAt: Date | null;
  estimatedDeliveryAt: Date | null;
}

interface OrderItemRow {
  orderItemId: number;
  productId: string;
  sellerId: string;
  sellerCity: string | null;
  sellerState: string | null;
  categoryName: string | null;
  price: number;
  freightValue: number;
}

interface PaymentRow {
  sequential: number;
  type: string;
  installments: number;
  value: number;
}

interface ReviewRow {
  reviewId: string;
  score: number;
  commentTitle: string | null;
  commentMessage: string | null;
}

export class PostgresOrdersRepository implements OrdersRepository {
  async list(filters: OrderFilters): Promise<PaginatedOrders> {
    const conditions: string[] = [];
    const values: unknown[] = [];

    const addFilter = (condition: string, value: unknown): void => {
      values.push(value);
      conditions.push(condition.replace('?', `$${values.length}`));
    };

    if (filters.search) {
      addFilter('o.order_id ILIKE ?', `%${filters.search}%`);
    }

    if (filters.status) {
      addFilter('o.order_status = ?', filters.status);
    }

    if (filters.from) {
      addFilter('o.order_purchase_timestamp >= ?', filters.from);
    }

    if (filters.to) {
      addFilter('o.order_purchase_timestamp < ?', filters.to);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM orders o
      ${whereClause};
    `;

    const paginationValues = [...values];
    const limitPosition = paginationValues.length + 1;
    const offsetPosition = paginationValues.length + 2;

    paginationValues.push(
      filters.limit,
      (filters.page - 1) * filters.limit,
    );

    const listQuery = `
      SELECT
        o.order_id AS "orderId",
        o.customer_id AS "customerId",
        o.order_status AS status,
        o.order_purchase_timestamp AS "purchaseTimestamp",
        o.order_delivered_customer_date AS "deliveredCustomerAt",
        o.order_estimated_delivery_date AS "estimatedDeliveryAt",

        COALESCE(items.item_count, 0)::int AS "itemCount",
        COALESCE(items.total_item_value, 0)::float8 AS "totalItemValue",
        COALESCE(items.total_freight, 0)::float8 AS "totalFreight"

      FROM orders o

      LEFT JOIN LATERAL (
        SELECT
          COUNT(*) AS item_count,
          SUM(oi.price) AS total_item_value,
          SUM(oi.freight_value) AS total_freight
        FROM order_items oi
        WHERE oi.order_id = o.order_id
      ) items ON TRUE

      ${whereClause}

      ORDER BY
        o.order_purchase_timestamp DESC NULLS LAST,
        o.order_id DESC

      LIMIT $${limitPosition}
      OFFSET $${offsetPosition};
    `;

    const [countResult, listResult] = await Promise.all([
      pool.query<CountRow>(countQuery, values),
      pool.query<OrderListRow>(listQuery, paginationValues),
    ]);

    const totalItems = countResult.rows[0]?.total ?? 0;

    return {
      data: listResult.rows.map((row): OrderListItem => ({
        ...row,
        itemCount: Number(row.itemCount),
        totalItemValue: Number(row.totalItemValue),
        totalFreight: Number(row.totalFreight),
      })),
      pagination: {
        page: filters.page,
        limit: filters.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / filters.limit),
      },
    };
  }

  async findById(orderId: string): Promise<OrderDetail | null> {
    const orderResult = await pool.query<OrderHeaderRow>(
      `
        SELECT
          order_id AS "orderId",
          customer_id AS "customerId",
          order_status AS status,
          order_purchase_timestamp AS "purchaseTimestamp",
          order_approved_at AS "approvedAt",
          order_delivered_carrier_date AS "deliveredCarrierAt",
          order_delivered_customer_date AS "deliveredCustomerAt",
          order_estimated_delivery_date AS "estimatedDeliveryAt"
        FROM orders
        WHERE order_id = $1;
      `,
      [orderId],
    );

    const order = orderResult.rows[0];

    if (!order) {
      return null;
    }

    const [itemsResult, paymentsResult, reviewsResult] = await Promise.all([
      pool.query<OrderItemRow>(
        `
          SELECT
            oi.order_item_id AS "orderItemId",
            oi.product_id AS "productId",
            oi.seller_id AS "sellerId",
            s.seller_city AS "sellerCity",
            s.seller_state AS "sellerState",
            p.product_category_name AS "categoryName",
            oi.price::float8 AS price,
            oi.freight_value::float8 AS "freightValue"
          FROM order_items oi
          LEFT JOIN sellers s ON s.seller_id = oi.seller_id
          LEFT JOIN products p ON p.product_id = oi.product_id
          WHERE oi.order_id = $1
          ORDER BY oi.order_item_id;
        `,
        [orderId],
      ),

      pool.query<PaymentRow>(
        `
          SELECT
            payment_sequential AS sequential,
            payment_type AS type,
            payment_installments AS installments,
            payment_value::float8 AS value
          FROM payments
          WHERE order_id = $1
          ORDER BY payment_sequential;
        `,
        [orderId],
      ),

      pool.query<ReviewRow>(
        `
          SELECT
            review_id AS "reviewId",
            review_score AS score,
            review_comment_title AS "commentTitle",
            review_comment_message AS "commentMessage"
          FROM reviews
          WHERE order_id = $1;
        `,
        [orderId],
      ),
    ]);

    return {
      ...order,
      items: itemsResult.rows,
      payments: paymentsResult.rows,
      reviews: reviewsResult.rows,
    };
  }
}
