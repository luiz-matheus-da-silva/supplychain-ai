export interface OrderFilters {
    page: number;
    limit: number;
    search?: string;
    status?: string;
    from?: Date;
    to?: Date;
  }
  
  export interface OrderListItem {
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
  
  export interface PaginatedOrders {
    data: OrderListItem[];
    pagination: {
      page: number;
      limit: number;
      totalItems: number;
      totalPages: number;
    };
  }
  
  export interface OrderDetail {
    orderId: string;
    customerId: string;
    status: string;
    purchaseTimestamp: Date | null;
    approvedAt: Date | null;
    deliveredCarrierAt: Date | null;
    deliveredCustomerAt: Date | null;
    estimatedDeliveryAt: Date | null;
    items: OrderDetailItem[];
    payments: OrderPayment[];
    reviews: OrderReview[];
  }
  
  export interface OrderDetailItem {
    orderItemId: number;
    productId: string;
    sellerId: string;
    sellerCity: string | null;
    sellerState: string | null;
    categoryName: string | null;
    price: number;
    freightValue: number;
  }
  
  export interface OrderPayment {
    sequential: number;
    type: string;
    installments: number;
    value: number;
  }
  
  export interface OrderReview {
    reviewId: string;
    score: number;
    commentTitle: string | null;
    commentMessage: string | null;
  }