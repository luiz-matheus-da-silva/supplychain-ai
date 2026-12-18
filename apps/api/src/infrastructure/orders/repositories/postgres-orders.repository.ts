
import { buildPaginationMeta } from '../../../application/shared/pagination.js';
import { pool } from '../../database/connection.js';
import { SqlParams } from '../../database/sql-params.js';

import type {
  OrderDetail,
  OrderFilters,
  OrderListItem,
  OrderSortField,
  PaginatedOrders,
} from '../../../application/orders/models/order.types.js';

import type { OrdersRepository } from '../../../application/orders/ports/orders.repository.js';

/**
 * Colunas permitidas para ordenar. A chave é o nome exposto pela API; o valor é o SQL.
 * Entrada do usuário só escolhe uma CHAVE desta lista, nunca vira texto de SQL.
 */
const ORDER_SORT_COLUMNS: Record<OrderSortField, string> = {
  purchaseTimestamp: 'o.order_purchase_timestamp',
  totalItemValue: 'COALESCE(items.total_item_value, 0)',
  totalFreight: 'COALESCE(items.total_freight, 0)',
};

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
    // Os filtros opcionais viram condições com marcadores $n (nunca texto concatenado).
    const params = new SqlParams();
    const conditions: string[] = [];

    if (filters.search) {
      conditions.push(`o.order_id ILIKE ${params.add(`%${filters.search}%`)}`);
    }

    if (filters.status) {
      conditions.push(`o.order_status = ${params.add(filters.status)}`);
    }

    if (filters.from) {
      conditions.push(`o.order_purchase_timestamp >= ${params.add(filters.from)}`);
    }

    if (filters.to) {
      conditions.push(`o.order_purchase_timestamp < ${params.add(filters.to)}`);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countValues = params.values;

    // Ordenação: a coluna vem de uma lista fixa (whitelist) e nunca da entrada do usuário.
    const sortColumn = ORDER_SORT_COLUMNS[filters.sortBy ?? 'purchaseTimestamp'];
    const sortDirection = filters.sortOrder === 'asc' ? 'ASC' : 'DESC';

    const limitPlaceholder = params.add(filters.limit);
    const offsetPlaceholder = params.add((filters.page - 1) * filters.limit);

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
        ${sortColumn} ${sortDirection} NULLS LAST,
        o.order_id DESC

      LIMIT ${limitPlaceholder}
      OFFSET ${offsetPlaceholder};
    `;

    const [countResult, listResult] = await Promise.all([
      pool.query<CountRow>(
        `SELECT COUNT(*)::int AS total FROM orders o ${whereClause};`,
        countValues,
      ),
      pool.query<OrderListRow>(listQuery, params.values),
    ]);

    const totalItems = countResult.rows[0]?.total ?? 0;

    return {
      data: listResult.rows.map(
        (row): OrderListItem => ({
          ...row,
          itemCount: Number(row.itemCount),
          totalItemValue: Number(row.totalItemValue),
          totalFreight: Number(row.totalFreight),
        }),
      ),
      pagination: buildPaginationMeta(filters.page, filters.limit, totalItems),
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
            s.city AS "sellerCity",
            s.state AS "sellerState",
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
            score,
            comment_title AS "commentTitle",
            comment_message AS "commentMessage"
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
