
import type { OrdersRepository } from '../ports/orders.repository.js';

import type {
  OrderFilters,
  PaginatedOrders,
} from '../models/order.types.js';

export class ListOrders {
  constructor(
    private readonly ordersRepository: OrdersRepository,
  ) {}

  async execute(
    filters: OrderFilters,
  ): Promise<PaginatedOrders> {
    return this.ordersRepository.list(filters);
  }
}
