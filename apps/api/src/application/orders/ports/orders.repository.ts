
import type {
    OrderDetail,
    OrderFilters,
    PaginatedOrders,
  } from '../models/order.types.js';
  
  export interface OrdersRepository {
    list(filters: OrderFilters): Promise<PaginatedOrders>;
  
    findById(orderId: string): Promise<OrderDetail | null>;
  }
  