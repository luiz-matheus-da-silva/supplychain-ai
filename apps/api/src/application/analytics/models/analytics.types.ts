
export interface AnalyticsDateFilter {
    /** Data inicial inclusiva da compra do pedido. */
    from?: Date;
  
    /** Limite final exclusivo da compra do pedido. */
    to?: Date;
  }
  
  export interface DashboardSummary {
    totalOrders: number;
    totalItemRevenue: number;
    totalFreight: number;
    averageOrderValue: number;
    lateDeliveredOrders: number;
    lateDeliveryRate: number;
    averageReviewScore: number | null;
  }
  
  export interface DeliveryMetrics {
    totalDeliveredOrders: number;
    onTimeDeliveredOrders: number;
    lateDeliveredOrders: number;
    lateDeliveryRate: number;
  }
  