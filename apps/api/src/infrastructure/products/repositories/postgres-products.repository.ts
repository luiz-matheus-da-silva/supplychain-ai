import { buildPaginationMeta } from '../../../application/shared/pagination.js';
import { pool } from '../../database/connection.js';
import { SqlParams } from '../../database/sql-params.js';

import type {
  ProductFilters,
  ProductListItem,
  ProductSortField,
  PaginatedProducts,
} from '../../../application/products/models/product.types.js';

import type { ProductsRepository } from '../../../application/products/ports/products.repository.js';

/** Colunas permitidas para ordenar (whitelist). A entrada do usuário só escolhe a chave. */
const PRODUCT_SORT_COLUMNS: Record<ProductSortField, string> = {
  productId: 'p.product_id',
  categoryName: 'p.product_category_name',
  weightG: 'p.product_weight_g',
  photosQuantity: 'p.product_photos_qty',
};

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

/** O driver devolve alguns inteiros como string; converte preservando o null. */
function toNullableNumber(value: number | null): number | null {
  return value === null ? null : Number(value);
}

export class PostgresProductsRepository implements ProductsRepository {
  async list(filters: ProductFilters): Promise<PaginatedProducts> {
    const params = new SqlParams();
    const conditions: string[] = [];

    if (filters.search) {
      conditions.push(`p.product_id ILIKE ${params.add(`%${filters.search}%`)}`);
    }

    if (filters.category) {
      // A categoria pode ser buscada no nome original (pt) ou na tradução (en).
      const pattern = params.add(`%${filters.category}%`);

      conditions.push(
        `(p.product_category_name ILIKE ${pattern} OR ct.product_category_name_english ILIKE ${pattern})`,
      );
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const countValues = params.values;

    const sortColumn = PRODUCT_SORT_COLUMNS[filters.sortBy ?? 'productId'];
    const sortDirection = filters.sortOrder === 'desc' ? 'DESC' : 'ASC';

    const limitPlaceholder = params.add(filters.limit);
    const offsetPlaceholder = params.add((filters.page - 1) * filters.limit);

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
      ORDER BY ${sortColumn} ${sortDirection} NULLS LAST, p.product_id ASC
      LIMIT ${limitPlaceholder}
      OFFSET ${offsetPlaceholder};
    `;

    const [countResult, listResult] = await Promise.all([
      pool.query<CountRow>(
        `SELECT COUNT(*)::int AS total
         FROM products p
         LEFT JOIN category_translation ct
           ON ct.product_category_name = p.product_category_name
         ${whereClause};`,
        countValues,
      ),
      pool.query<ProductListRow>(listQuery, params.values),
    ]);

    const totalItems = countResult.rows[0]?.total ?? 0;

    return {
      data: listResult.rows.map(
        (row): ProductListItem => ({
          ...row,
          nameLength: toNullableNumber(row.nameLength),
          descriptionLength: toNullableNumber(row.descriptionLength),
          photosQuantity: toNullableNumber(row.photosQuantity),
          weightG: toNullableNumber(row.weightG),
          lengthCm: toNullableNumber(row.lengthCm),
          heightCm: toNullableNumber(row.heightCm),
          widthCm: toNullableNumber(row.widthCm),
        }),
      ),
      pagination: buildPaginationMeta(filters.page, filters.limit, totalItems),
    };
  }
}
