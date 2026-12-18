
import type { AnalyticsRepository } from '../../analytics/ports/analytics.repository.js';
import type { DeliveryAnalysisStateType } from './delivery-analysis.state.js';

export function createCollectDeliveryMetricsNode(
  analyticsRepository: AnalyticsRepository,
) {
  return async function collectDeliveryMetrics(
    state: DeliveryAnalysisStateType,
  ) {
    const metrics = await analyticsRepository.getDeliveryMetrics(
      state.request,
    );

    return {
      metrics,
      status: 'metrics_collected' as const,
    };
  };
}
