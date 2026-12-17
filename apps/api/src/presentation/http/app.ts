
import cors from '@fastify/cors';
import Fastify, { type FastifyInstance } from 'fastify';

import type { AnalyticsRepository } from '../../application/analytics/ports/analytics.repository.js';

import { env } from '../../infrastructure/config/env.js';
import { PostgresAnalyticsRepository } from '../../infrastructure/analytics/repositories/postgres-analytics.repository.js';

import { createAnalyticsRoutes } from './routes/analytics.routes.js';
import { createOrdersRoutes } from './routes/orders.routes.js';
import { OrdersRepository } from '../../application/orders/ports/orders.repository.js';
import { PostgresOrdersRepository } from '../../infrastructure/orders/repositories/postgres-orders.repository.js';
import type { ProductsRepository } from '../../application/products/ports/products.repository.js';
import { PostgresProductsRepository } from '../../infrastructure/products/repositories/postgres-products.repository.js';
import { createProductsRoutes } from './routes/products.routes.js';
import type {
  SellersRepository,
} from '../../application/sellers/ports/sellers.repository.js';

import {
  PostgresSellersRepository,
} from '../../infrastructure/sellers/repositories/postgres-sellers.repository.js';

import {
  createSellersRoutes,
} from './routes/sellers.routes.js';

interface BuildAppOptions {
  analyticsRepository?: AnalyticsRepository;
  ordersRepository?: OrdersRepository;
  productsRepository?: ProductsRepository;
  sellersRepository?: SellersRepository;
}

export function buildApp(
  options: BuildAppOptions = {},
): FastifyInstance {
  const app = Fastify({
    logger: true,
  });

  const analyticsRepository =
    options.analyticsRepository ??
    new PostgresAnalyticsRepository();

  const ordersRepository =
    options.ordersRepository ??
    new PostgresOrdersRepository();

  const productsRepository =
    options.productsRepository ??
    new PostgresProductsRepository();

  const sellersRepository =
    options.sellersRepository ?? new PostgresSellersRepository();

  app.register(cors, { origin: env.CORS_ORIGIN, methods: ['GET'] });

  app.get('/health', async () => {
    return {
      status: 'ok',
      service: 'supplychain-api',
    };
  });

  app.register(createAnalyticsRoutes(analyticsRepository), {
    prefix: '/api',
  });

  app.register(createOrdersRoutes(ordersRepository), {
    prefix: '/api',
  });

  app.register(createProductsRoutes(productsRepository), {
    prefix: '/api',
  });

  app.register(createSellersRoutes(sellersRepository), {
    prefix: '/api',
  });

  return app;
}
