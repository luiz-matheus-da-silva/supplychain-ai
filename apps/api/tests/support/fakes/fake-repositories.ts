import { vi } from 'vitest';

import type {
  DashboardSummary,
  DeliveryMetrics,
} from '#src/application/analytics/models/analytics.types.js';
import type { AnalyticsRepository } from '#src/application/analytics/ports/analytics.repository.js';
import type { PaginatedOrders } from '#src/application/orders/models/order.types.js';
import type { OrdersRepository } from '#src/application/orders/ports/orders.repository.js';
import type { PaginatedProducts } from '#src/application/products/models/product.types.js';
import type { ProductsRepository } from '#src/application/products/ports/products.repository.js';
import type { PaginatedCategories } from '#src/application/categories/models/category.types.js';
import type { CategoriesRepository } from '#src/application/categories/ports/categories.repository.js';
import type { PaginatedSellers } from '#src/application/sellers/models/seller.types.js';
import type { SellersRepository } from '#src/application/sellers/ports/sellers.repository.js';

/**
 * Repositórios falsos para testar as rotas HTTP sem banco.
 * Cada um devolve uma resposta vazia por padrão e expõe o `vi.fn` para o teste conferir
 * com quais filtros a rota chamou o caso de uso.
 */
const emptyPage = { page: 1, limit: 20, totalItems: 0, totalPages: 0 };

export const emptySummary: DashboardSummary = {
  totalOrders: 0,
  totalItemRevenue: 0,
  totalFreight: 0,
  averageOrderValue: 0,
  lateDeliveredOrders: 0,
  lateDeliveryRate: 0,
  averageReviewScore: null,
};

export const emptyDeliveryMetrics: DeliveryMetrics = {
  totalDeliveredOrders: 0,
  onTimeDeliveredOrders: 0,
  lateDeliveredOrders: 0,
  lateDeliveryRate: 0,
  averageDeliveryDays: null,
};

export function createFakeOrdersRepository() {
  const list = vi.fn<OrdersRepository['list']>().mockResolvedValue({
    data: [],
    pagination: emptyPage,
  } satisfies PaginatedOrders);
  const findById = vi.fn<OrdersRepository['findById']>().mockResolvedValue(null);

  const repository: OrdersRepository = { list, findById };

  return { repository, list, findById };
}

export function createFakeProductsRepository() {
  const list = vi.fn<ProductsRepository['list']>().mockResolvedValue({
    data: [],
    pagination: emptyPage,
  } satisfies PaginatedProducts);

  const repository: ProductsRepository = { list };

  return { repository, list };
}

export function createFakeCategoriesRepository() {
  const list = vi.fn<CategoriesRepository['list']>().mockResolvedValue({
    data: [],
    pagination: emptyPage,
  } satisfies PaginatedCategories);

  const repository: CategoriesRepository = { list };

  return { repository, list };
}

export function createFakeSellersRepository() {
  const list = vi.fn<SellersRepository['list']>().mockResolvedValue({
    data: [],
    pagination: emptyPage,
  } satisfies PaginatedSellers);

  const repository: SellersRepository = { list };

  return { repository, list };
}

export function createFakeStatsRepository() {
  const getDashboardSummary = vi
    .fn<AnalyticsRepository['getDashboardSummary']>()
    .mockResolvedValue(emptySummary);
  const getDeliveryMetrics = vi
    .fn<AnalyticsRepository['getDeliveryMetrics']>()
    .mockResolvedValue(emptyDeliveryMetrics);

  const repository: AnalyticsRepository = { getDashboardSummary, getDeliveryMetrics };

  return { repository, getDashboardSummary, getDeliveryMetrics };
}
