import { buildPaginationMeta } from '../../../application/shared/pagination.js';
import { pool } from '../../database/connection.js';
import { SqlParams } from '../../database/sql-params.js';

import type {
  CategoryFilters,
  CategoryListItem,
  CategorySortField,
  PaginatedCategories,
} from '../../../application/categories/models/category.types.js';

import type { CategoriesRepository } from '../../../application/categories/ports/categories.repository.js';

/** Whitelist de ordenação: valores são apelidos do SELECT final. */
const CATEGORY_SORT_COLUMNS: Record<CategorySortField, string> = {
  categoryName: 'c.category_name',
  productCount: '"productCount"',
  totalOrders: '"totalOrders"',
  totalItemRevenue: '"totalItemRevenue"',
  lateDeliveryRate: '"lateDeliveryRate"',
};

interface CountRow {
  total: number;
}

interface CategoryRow {
  categoryName: string;
  categoryNameEnglish: string | null;
  productCount: number;
  totalOrders: number;
  totalItems: number;
  totalItemRevenue: number;
  eligibleDeliveredOrders: number;
  lateDeliveredOrders: number;
  lateDeliveryRate: number | null;
}

/** Conjunto de categorias (nome original + tradução) já filtrado pela busca. */
function buildCategoriesCte(filters: CategoryFilters, params: SqlParams): string {
  const search = filters.search
    ? (() => {
        const pattern = params.add(`%${filters.search}%`);
        return `AND (p.product_category_name ILIKE ${pattern} OR ct.product_category_name_english ILIKE ${pattern})`;
      })()
    : '';

  return `
    categories AS (
      SELECT
        p.product_category_name AS category_name,
        MAX(ct.product_category_name_english) AS category_name_english,
        COUNT(*)::int AS product_count
      FROM products p
      LEFT JOIN category_translation ct
        ON ct.product_category_name = p.product_category_name
      WHERE p.product_category_name IS NOT NULL
        ${search}
      GROUP BY p.product_category_name
    )`;
}

export class PostgresCategoriesRepository implements CategoriesRepository {
  async list(filters: CategoryFilters): Promise<PaginatedCategories> {
    const countParams = new SqlParams();
    const countCte = buildCategoriesCte(filters, countParams);

    const params = new SqlParams();
    const categoriesCte = buildCategoriesCte(filters, params);

    const periodConditions: string[] = [];
    if (filters.from) {
      periodConditions.push(`AND o.order_purchase_timestamp >= ${params.add(filters.from)}`);
    }
    if (filters.to) {
      periodConditions.push(`AND o.order_purchase_timestamp < ${params.add(filters.to)}`);
    }

    const sortColumn = CATEGORY_SORT_COLUMNS[filters.sortBy ?? 'categoryName'];
    const sortDirection = filters.sortOrder === 'desc' ? 'DESC' : 'ASC';
    const limitPlaceholder = params.add(filters.limit);
    const offsetPlaceholder = params.add((filters.page - 1) * filters.limit);

    const listQuery = `
      WITH ${categoriesCte},

      -- Uma linha por item, já com a categoria e os dados de entrega do pedido.
      category_items AS (
        SELECT
          p.product_category_name AS category_name,
          oi.order_id,
          oi.price,
          o.order_delivered_customer_date,
          o.order_estimated_delivery_date
        FROM order_items oi
        INNER JOIN products p ON p.product_id = oi.product_id
        INNER JOIN orders o ON o.order_id = oi.order_id
        WHERE p.product_category_name IS NOT NULL
          ${periodConditions.join('\n          ')}
      ),

      category_item_metrics AS (
        SELECT
          category_name,
          COUNT(*)::int AS total_items,
          COALESCE(SUM(price), 0)::float8 AS total_item_revenue
        FROM category_items
        GROUP BY category_name
      ),

      -- Pedido contado uma vez por categoria, mesmo com vários itens dela.
      category_orders AS (
        SELECT DISTINCT
          category_name,
          order_id,
          order_delivered_customer_date,
          order_estimated_delivery_date
        FROM category_items
      ),

      category_order_metrics AS (
        SELECT
          category_name,
          COUNT(*)::int AS total_orders,
          COUNT(*) FILTER (
            WHERE order_delivered_customer_date IS NOT NULL
              AND order_estimated_delivery_date IS NOT NULL
          )::int AS eligible_delivered_orders,
          COUNT(*) FILTER (
            WHERE order_delivered_customer_date IS NOT NULL
              AND order_estimated_delivery_date IS NOT NULL
              AND order_delivered_customer_date > order_estimated_delivery_date
          )::int AS late_delivered_orders
        FROM category_orders
        GROUP BY category_name
      )

      SELECT
        c.category_name AS "categoryName",
        c.category_name_english AS "categoryNameEnglish",
        c.product_count AS "productCount",
        COALESCE(com.total_orders, 0)::int AS "totalOrders",
        COALESCE(cim.total_items, 0)::int AS "totalItems",
        COALESCE(cim.total_item_revenue, 0)::float8 AS "totalItemRevenue",
        COALESCE(com.eligible_delivered_orders, 0)::int AS "eligibleDeliveredOrders",
        COALESCE(com.late_delivered_orders, 0)::int AS "lateDeliveredOrders",
        -- Sem pedidos elegíveis a taxa não existe (null), e não é 0%.
        CASE
          WHEN COALESCE(com.eligible_delivered_orders, 0) = 0 THEN NULL
          ELSE ROUND(
            (com.late_delivered_orders::numeric / com.eligible_delivered_orders) * 100,
            2
          )::float8
        END AS "lateDeliveryRate"
      FROM categories c
      LEFT JOIN category_order_metrics com ON com.category_name = c.category_name
      LEFT JOIN category_item_metrics cim ON cim.category_name = c.category_name
      ORDER BY ${sortColumn} ${sortDirection} NULLS LAST, c.category_name ASC
      LIMIT ${limitPlaceholder}
      OFFSET ${offsetPlaceholder};
    `;

    const [countResult, listResult] = await Promise.all([
      pool.query<CountRow>(
        `WITH ${countCte} SELECT COUNT(*)::int AS total FROM categories;`,
        countParams.values,
      ),
      pool.query<CategoryRow>(listQuery, params.values),
    ]);

    const totalItems = countResult.rows[0]?.total ?? 0;

    return {
      data: listResult.rows.map((row): CategoryListItem => ({
        categoryName: row.categoryName,
        categoryNameEnglish: row.categoryNameEnglish,
        productCount: Number(row.productCount),
        totalOrders: Number(row.totalOrders),
        totalItems: Number(row.totalItems),
        totalItemRevenue: Number(row.totalItemRevenue),
        eligibleDeliveredOrders: Number(row.eligibleDeliveredOrders),
        lateDeliveredOrders: Number(row.lateDeliveredOrders),
        lateDeliveryRate: row.lateDeliveryRate === null ? null : Number(row.lateDeliveryRate),
      })),
      pagination: buildPaginationMeta(filters.page, filters.limit, totalItems),
    };
  }
}
