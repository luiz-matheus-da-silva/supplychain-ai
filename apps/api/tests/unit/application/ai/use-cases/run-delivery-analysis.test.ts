import { describe, expect, it, vi } from 'vitest';

import { createDeliveryAnalysisGraph } from '#src/application/ai/delivery-analysis/delivery-analysis.graph.js';
import {
  RunDeliveryAnalysis,
  type DeliveryAnalysisGraph,
} from '#src/application/ai/use-cases/run-delivery-analysis.js';

import { createFakeAnalyticsRepository } from '../../../../support/fakes/fake-analytics-repository.js';
import { createFakeDeliveryAnalysisChain } from '../../../../support/fakes/fake-delivery-analysis-chain.js';
import {
  deliveryAnalysis,
  deliveryAnalysisMetrics,
  deliveryMetrics,
  deliveryRequest,
} from '../../../../support/fixtures/delivery-analysis.fixtures.js';

describe('RunDeliveryAnalysis', () => {
  it('executa o grafo e devolve apenas métricas e análise', async () => {
    // Usa o grafo REAL com dependências falsas: testa o caso de uso de ponta a ponta.
    const { repository } = createFakeAnalyticsRepository(deliveryMetrics);
    const { chain } = createFakeDeliveryAnalysisChain(deliveryAnalysis);
    const graph = createDeliveryAnalysisGraph({ analyticsRepository: repository, chain });

    const report = await new RunDeliveryAnalysis(graph).execute(deliveryRequest);

    // Campos de controle do State (status, error) não vazam para o chamador.
    expect(report).toEqual({ metrics: deliveryAnalysisMetrics, analysis: deliveryAnalysis });
  });

  it('usa um filtro vazio quando nenhum período é informado', async () => {
    const invoke = vi.fn().mockResolvedValue({
      metrics: deliveryAnalysisMetrics,
      analysis: deliveryAnalysis,
    });
    const fakeGraph = { invoke } as unknown as DeliveryAnalysisGraph;

    await new RunDeliveryAnalysis(fakeGraph).execute();

    expect(invoke).toHaveBeenCalledWith({ request: {} });
  });

  it('falha explicitamente se o grafo terminar sem análise', async () => {
    const fakeGraph = {
      invoke: vi.fn().mockResolvedValue({ metrics: deliveryMetrics, analysis: null }),
    } as unknown as DeliveryAnalysisGraph;

    await expect(new RunDeliveryAnalysis(fakeGraph).execute()).rejects.toThrow(
      'sem produzir métricas e análise',
    );
  });
});
