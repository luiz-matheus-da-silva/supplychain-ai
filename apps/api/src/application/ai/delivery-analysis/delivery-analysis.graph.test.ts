
import { describe, expect, it, vi } from 'vitest';

import type { AnalyticsRepository } from '../../analytics/ports/analytics.repository.js';

import { createDeliveryAnalysisGraph } from './delivery-analysis.graph.js';

describe('DeliveryAnalysisGraph', () => {
  it('deve coletar métricas e atualizar o State', async () => {
    // Arrange: preparamos os dados do teste.
    const request = {
      from: new Date('2026-01-01'),
      to: new Date('2026-12-01'),
    };

    const expectedMetrics = {
      totalDeliveredOrders: 100,
      onTimeDeliveredOrders: 80,
      lateDeliveredOrders: 20,
      lateDeliveryRate: 20,
    };

    const getDeliveryMetrics =
      vi.fn<AnalyticsRepository['getDeliveryMetrics']>();

    getDeliveryMetrics.mockResolvedValue(expectedMetrics);

    const analyticsRepository: AnalyticsRepository = {
      getDashboardSummary: vi.fn<AnalyticsRepository['getDashboardSummary']>(),
      getDeliveryMetrics,
    };

    // Act: executamos o workflow.
    const graph = createDeliveryAnalysisGraph(analyticsRepository);

    const result = await graph.invoke({ request });

    // Assert: verificamos o resultado.
    expect(getDeliveryMetrics).toHaveBeenCalledWith(request);
    expect(result.metrics).toEqual(expectedMetrics);
    expect(result.status).toBe('metrics_collected');
    expect(result.error).toBeNull();
  });
});
