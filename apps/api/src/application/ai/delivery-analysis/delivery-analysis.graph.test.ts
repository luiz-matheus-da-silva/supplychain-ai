import { describe, expect, it, vi } from 'vitest';

import type { AnalyticsRepository } from '../../analytics/ports/analytics.repository.js';
import type { DeliveryAnalysisChain } from '../ports/delivery-analysis-chain.port.js';

import type { DeliveryAnalysis } from './delivery-analysis.schema.js';
import { createDeliveryAnalysisGraph } from './delivery-analysis.graph.js';

// Dados de entrada e métricas usados em todos os testes.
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

const expectedAnalysis: DeliveryAnalysis = {
  summary: 'Resumo de teste.',
  riskLevel: 'moderate',
  findings: [
    {
      title: 'Atrasos moderados',
      description: 'Uma parcela dos pedidos foi entregue após o prazo.',
      evidence: '20 pedidos atrasados de 100 entregues.',
    },
  ],
  recommendations: [
    {
      priority: 'medium',
      action: 'Investigar os pedidos atrasados.',
      rationale: 'A taxa de atraso é de 20%.',
    },
  ],
};

// Repositório falso: não acessa o banco, só devolve métricas prontas.
function createFakeRepository() {
  const getDeliveryMetrics = vi.fn<AnalyticsRepository['getDeliveryMetrics']>();
  getDeliveryMetrics.mockResolvedValue(expectedMetrics);

  const repository: AnalyticsRepository = {
    getDashboardSummary: vi.fn<AnalyticsRepository['getDashboardSummary']>(),
    getDeliveryMetrics,
  };

  return { repository, getDeliveryMetrics };
}

// Cadeia falsa: não chama o Ollama, só devolve uma análise pronta.
function createFakeChain() {
  const invoke = vi.fn<DeliveryAnalysisChain['invoke']>();
  invoke.mockResolvedValue(expectedAnalysis);

  return { chain: { invoke } satisfies DeliveryAnalysisChain, invoke };
}

describe('DeliveryAnalysisGraph', () => {
  it('coleta as métricas, gera a análise e finaliza o State', async () => {
    // Arrange
    const { repository, getDeliveryMetrics } = createFakeRepository();
    const { chain, invoke } = createFakeChain();

    // Act
    const graph = createDeliveryAnalysisGraph({
      analyticsRepository: repository,
      chain,
    });

    const result = await graph.invoke({ request });

    // Assert
    expect(getDeliveryMetrics).toHaveBeenCalledWith(request);
    expect(invoke).toHaveBeenCalledWith({
      metrics: JSON.stringify(expectedMetrics, null, 2),
    });
    expect(result.metrics).toEqual(expectedMetrics);
    expect(result.analysis).toEqual(expectedAnalysis);
    expect(result.status).toBe('completed');
    expect(result.error).toBeNull();
  });
});
