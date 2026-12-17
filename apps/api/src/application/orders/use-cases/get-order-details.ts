
import type { OrdersRepository } from '../ports/orders.repository.js';

import type { OrderDetail } from '../models/order.types.js';

export class GetOrderDetails {
  constructor(
    private readonly ordersRepository: OrdersRepository,
  ) {}

  async execute(orderId: string): Promise<OrderDetail | null> {
    return this.ordersRepository.findById(orderId);
  }
}
