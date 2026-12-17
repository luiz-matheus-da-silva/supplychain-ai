
import type { FastifyPluginAsync } from 'fastify';

import type { AnalyticsRepository } from '../../../application/analytics/ports/analytics.repository.js';

import { GetDashboardSummary } from '../../../application/analytics/use-cases/get-dashboard-summary.js';
import { GetDeliveryMetrics } from '../../../application/analytics/use-cases/get-delivery-metrics.js';

import { toAnalyticsDateFilter } from '../mappers/analytics-filter.mapper.js';
import { analyticsQuerySchema } from '../schemas/analytics-query.schema.js';

export function createAnalyticsRoutes(
  analyticsRepository: AnalyticsRepository,
): FastifyPluginAsync {
  const getDashboardSummary = new GetDashboardSummary(
    analyticsRepository,
  );

  const getDeliveryMetrics = new GetDeliveryMetrics(
    analyticsRepository,
  );

  return async (app) => {
    app.get('/dashboard/summary', async (request, reply) => {
      const parsed = analyticsQuerySchema.safeParse(request.query);

      if (!parsed.success) {
        return reply.status(400).send({
          error: 'INVALID_QUERY_PARAMETERS',
          message: 'Os parâmetros de consulta são inválidos.',
          details: parsed.error.issues,
        });
      }

      const filters = toAnalyticsDateFilter(parsed.data);

      const summary = await getDashboardSummary.execute(filters);

      return reply.send(summary);
    });

    app.get('/deliveries/metrics', async (request, reply) => {
      const parsed = analyticsQuerySchema.safeParse(request.query);

      if (!parsed.success) {
        return reply.status(400).send({
          error: 'INVALID_QUERY_PARAMETERS',
          message: 'Os parâmetros de consulta são inválidos.',
          details: parsed.error.issues,
        });
      }

      const filters = toAnalyticsDateFilter(parsed.data);

      const metrics = await getDeliveryMetrics.execute(filters);

      return reply.send(metrics);
    });
  };
}
