
import Fastify, { type FastifyInstance } from 'fastify';

import type { AnalyticsRepository } from '../../application/analytics/ports/analytics.repository.js';

import { PostgresAnalyticsRepository } from '../../infrastructure/analytics/repositories/postgres-analytics.repository.js';

import { createAnalyticsRoutes } from './routes/analytics.routes.js';

interface BuildAppOptions {
  analyticsRepository?: AnalyticsRepository;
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

  app.get('/health', async () => {
    return {
      status: 'ok',
      service: 'supplychain-api',
    };
  });

  app.register(createAnalyticsRoutes(analyticsRepository), {
    prefix: '/api',
  });

  return app;
}
