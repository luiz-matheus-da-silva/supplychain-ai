import type { PaginationMeta, SortOrder } from '../../shared/pagination.js';

/** Campos pelos quais a listagem de categorias pode ser ordenada. */
export const CATEGORY_SORT_FIELDS = [
  'categoryName',
  'productCount',
  'totalOrders',
  'totalItemRevenue',
  'lateDeliveryRate',
] as const;
export type CategorySortField = (typeof CATEGORY_SORT_FIELDS)[number];

export interface CategoryFilters {
  page: number;
  limit: number;
  /** Busca no nome original (pt) ou na tradução (en). */
  search?: string;
  from?: Date;
  to?: Date;
  sortBy?: CategorySortField;
  sortOrder?: SortOrder;
}

export interface CategoryListItem {
  categoryName: string;
  categoryNameEnglish: string | null;

  /** Produtos cadastrados na categoria. Não depende do período. */
  productCount: number;

  totalOrders: number;
  totalItems: number;
  totalItemRevenue: number;

  eligibleDeliveredOrders: number;
  lateDeliveredOrders: number;
  lateDeliveryRate: number | null;
}

export interface PaginatedCategories {
  data: CategoryListItem[];
  pagination: PaginationMeta;
}

export interface CategoryListResponse extends PaginatedCategories {
  metadata: {
    period: { from: string | null; to: string | null; reference: string };
    metricDefinitions: Record<
      keyof Omit<CategoryListItem, 'categoryName' | 'categoryNameEnglish'>,
      string
    >;
    limitations: string[];
  };
}
