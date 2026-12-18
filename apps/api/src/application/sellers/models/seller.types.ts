import type { PaginationMeta, SortOrder } from '../../shared/pagination.js';

/** Campos pelos quais a listagem de vendedores pode ser ordenada. */
export const SELLER_SORT_FIELDS = [
  'sellerId',
  'totalOrders',
  'totalItemRevenue',
  'lateDeliveryRate',
  'averageReviewScore',
] as const;
export type SellerSortField = (typeof SELLER_SORT_FIELDS)[number];

export interface SellerFilters {
  page: number;
  limit: number;
  search?: string;
  sellerId?: string;
  city?: string;
  state?: string;
  from?: Date;
  to?: Date;
  sortBy?: SellerSortField;
  sortOrder?: SortOrder;
}
  
  export interface SellerListItem {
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
  
  export interface PaginatedSellers {
    data: SellerListItem[];
  
    pagination: PaginationMeta;
  }
  
  export interface SellerMetricsMetadata {
    period: {
      from: string | null;
      to: string | null;
      reference: string;
    };
  
    metricDefinitions: {
      totalOrders: string;
      totalItems: string;
      totalItemRevenue: string;
      totalFreight: string;
      eligibleDeliveredOrders: string;
      lateDeliveredOrders: string;
      lateDeliveryRate: string;
      averageReviewScore: string;
      reviewCount: string;
    };
  
    limitations: string[];
  }
  
  export interface SellerListResponse extends PaginatedSellers {
    metadata: SellerMetricsMetadata;
  }