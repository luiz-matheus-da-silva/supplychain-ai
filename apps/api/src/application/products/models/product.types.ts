import type { PaginationMeta, SortOrder } from '../../shared/pagination.js';

/** Campos pelos quais a listagem de produtos pode ser ordenada. */
export const PRODUCT_SORT_FIELDS = ['productId', 'categoryName', 'weightG', 'photosQuantity'] as const;
export type ProductSortField = (typeof PRODUCT_SORT_FIELDS)[number];

export interface ProductFilters {
  page: number;
  limit: number;
  search?: string;
  category?: string;
  sortBy?: ProductSortField;
  sortOrder?: SortOrder;
}

export interface ProductListItem {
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

export interface PaginatedProducts {
  data: ProductListItem[];
  pagination: PaginationMeta;
}
