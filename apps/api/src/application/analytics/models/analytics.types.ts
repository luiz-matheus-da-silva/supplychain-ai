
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
  /**
   * Tempo médio, em dias, entre a compra e a entrega ao cliente.
   * Considera só pedidos entregues com datas coerentes (entrega depois da compra).
   * É null quando não há nenhum pedido nessas condições (ausência de dado, não zero).
   */
  averageDeliveryDays: number | null;
}
  