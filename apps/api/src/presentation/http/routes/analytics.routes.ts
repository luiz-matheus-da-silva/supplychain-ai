import type { FastifyPluginAsync } from 'fastify';

import type { AnalyticsRepository } from '../../../application/analytics/ports/analytics.repository.js';

import { GetDashboardSummary } from '../../../application/analytics/use-cases/get-dashboard-summary.js';
import { GetDeliveryMetrics } from '../../../application/analytics/use-cases/get-delivery-metrics.js';

import { toAnalyticsDateFilter } from '../mappers/analytics-filter.mapper.js';
import { analyticsQuerySchema } from '../schemas/analytics-query.schema.js';
import { parseRequest } from '../validation/parse-request.js';

const INVALID_QUERY = {
  code: 'INVALID_QUERY',
  message: 'Parâmetros de consulta inválidos.',
};

export function createAnalyticsRoutes(
  analyticsRepository: AnalyticsRepository,
): FastifyPluginAsync {
  const getDashboardSummary = new GetDashboardSummary(analyticsRepository);
  const getDeliveryMetrics = new GetDeliveryMetrics(analyticsRepository);

  return async (app) => {
    app.get('/dashboard/summary', async (request) => {
      const query = parseRequest(analyticsQuerySchema, request.query, INVALID_QUERY);

      return getDashboardSummary.execute(toAnalyticsDateFilter(query));
    });

    app.get('/deliveries/metrics', async (request) => {
      const query = parseRequest(analyticsQuerySchema, request.query, INVALID_QUERY);

      return getDeliveryMetrics.execute(toAnalyticsDateFilter(query));
    });
  };
}
