export interface SellerFilters {
    page: number;
    limit: number;
    search?: string;
    sellerId?: string;
    city?: string;
    state?: string;
    from?: Date;
    to?: Date;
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
  
    pagination: {
      page: number;
      limit: number;
      totalItems: number;
      totalPages: number;
    };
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