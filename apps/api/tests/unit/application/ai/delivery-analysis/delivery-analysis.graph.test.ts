import { describe, expect, it } from 'vitest';

import { createDeliveryAnalysisGraph } from '#src/application/ai/delivery-analysis/delivery-analysis.graph.js';

import { createFakeAnalyticsRepository } from '../../../../support/fakes/fake-analytics-repository.js';
import { createFakeDeliveryAnalysisChain } from '../../../../support/fakes/fake-delivery-analysis-chain.js';
import {
  deliveryAnalysis,
  deliveryMetrics,
  deliveryRequest,
} from '../../../../support/fixtures/delivery-analysis.fixtures.js';

describe('DeliveryAnalysisGraph', () => {
  it('coleta as métricas, gera a análise e finaliza o State', async () => {
    // Arrange: dependências falsas, com dados conhecidos.
    const { repository, getDeliveryMetrics } = createFakeAnalyticsRepository(deliveryMetrics);
    const { chain, invoke } = createFakeDeliveryAnalysisChain(deliveryAnalysis);

    // Act
    const graph = createDeliveryAnalysisGraph({
      analyticsRepository: repository,
      chain,
    });

    const result = await graph.invoke({ request: deliveryRequest });

    // Assert
    expect(getDeliveryMetrics).toHaveBeenCalledWith(deliveryRequest);
    expect(invoke).toHaveBeenCalledWith({
      metrics: JSON.stringify(deliveryMetrics, null, 2),
    });
    expect(result.metrics).toEqual(deliveryMetrics);
    expect(result.analysis).toEqual(deliveryAnalysis);
    expect(result.status).toBe('completed');
    expect(result.error).toBeNull();
  });
});
