import { vi } from 'vitest';

import type { AnalyticsRepository } from '#src/application/analytics/ports/analytics.repository.js';
import type { DeliveryMetrics } from '#src/application/analytics/models/analytics.types.js';

/**
 * Repositório falso: não acessa o banco, só devolve métricas prontas.
 * Os `vi.fn()` permitem verificar quais chamadas foram feitas.
 */
export function createFakeAnalyticsRepository(metrics: DeliveryMetrics) {
  const getDeliveryMetrics = vi.fn<AnalyticsRepository['getDeliveryMetrics']>();
  getDeliveryMetrics.mockResolvedValue(metrics);

  const repository: AnalyticsRepository = {
    getDashboardSummary: vi.fn<AnalyticsRepository['getDashboardSummary']>(),
    getDeliveryMetrics,
  };

  return { repository, getDeliveryMetrics };
}
