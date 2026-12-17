import { pool } from '../../database/connection.js';

import type {
  ProductFilters,
  ProductListItem,
  PaginatedProducts,
} from '../../../application/products/models/product.types.js';

import type { ProductsRepository } from '../../../application/products/ports/products.repository.js';

interface CountRow {
  total: number;
}

interface ProductListRow {
  productId: string;
  categoryName: string | null;
  categoryNameEnglish: string | null;
  nameLength: number | null;
  descriptionLength: number | null;
  photosQuantity: number | null;
  weightG: number | null;
  lengthCm: number | null;
  heightCm: number | null;
  widthCm: number | null;
}

export class PostgresProductsRepository implements ProductsRepository {
  async list(filters: ProductFilters): Promise<PaginatedProducts> {
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (filters.search) {
      values.push(`%${filters.search}%`);
      conditions.push(`p.product_id ILIKE $${values.length}`);
    }

    if (filters.category) {
      values.push(`%${filters.category}%`);
      const originalCategoryPosition = values.length;

      values.push(`%${filters.category}%`);
      const translatedCategoryPosition = values.length;

      conditions.push(`
        (
          p.product_category_name ILIKE $${originalCategoryPosition}
          OR ct.product_category_name_english ILIKE $${translatedCategoryPosition}
        )
      `);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM products p
      LEFT JOIN category_translation ct
        ON ct.product_category_name = p.product_category_name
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
        p.product_id AS "productId",
        p.product_category_name AS "categoryName",
        ct.product_category_name_english AS "categoryNameEnglish",
        p.product_name_length AS "nameLength",
        p.product_description_length AS "descriptionLength",
        p.product_photos_qty AS "photosQuantity",
        p.product_weight_g AS "weightG",
        p.product_length_cm AS "lengthCm",
        p.product_height_cm AS "heightCm",
        p.product_width_cm AS "widthCm"
      FROM products p
      LEFT JOIN category_translation ct
        ON ct.product_category_name = p.product_category_name
      ${whereClause}
      ORDER BY p.product_id ASC
      LIMIT $${limitPosition}
      OFFSET $${offsetPosition};
    `;

    const [countResult, listResult] = await Promise.all([
      pool.query<CountRow>(countQuery, values),
      pool.query<ProductListRow>(listQuery, paginationValues),
    ]);

    const totalItems = countResult.rows[0]?.total ?? 0;

    return {
      data: listResult.rows.map(
        (row): ProductListItem => ({
          ...row,
          nameLength:
            row.nameLength === null ? null : Number(row.nameLength),
          descriptionLength:
            row.descriptionLength === null
              ? null
              : Number(row.descriptionLength),
          photosQuantity:
            row.photosQuantity === null
              ? null
              : Number(row.photosQuantity),
          weightG: row.weightG === null ? null : Number(row.weightG),
          lengthCm: row.lengthCm === null ? null : Number(row.lengthCm),
          heightCm: row.heightCm === null ? null : Number(row.heightCm),
          widthCm: row.widthCm === null ? null : Number(row.widthCm),
        }),
      ),
      pagination: {
        page: filters.page,
        limit: filters.limit,
        totalItems,
        totalPages: Math.ceil(totalItems / filters.limit),
      },
    };
  }
}