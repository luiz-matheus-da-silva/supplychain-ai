import { describe, expect, it, vi } from 'vitest';

import { createDeliveryAnalysisGraph } from '#src/application/ai/delivery-analysis/delivery-analysis.graph.js';
import { AI_INTERPRETATION_NOT_COMPLETED } from '#src/application/ai/degraded.js';
import {
  RunDeliveryAnalysis,
  type DeliveryAnalysisGraph,
} from '#src/application/ai/use-cases/run-delivery-analysis.js';

import { createFakeAnalyticsRepository } from '../../../../support/fakes/fake-analytics-repository.js';
import { createFakeDeliveryBreakdownsRepository } from '../../../../support/fakes/fake-delivery-breakdowns-repository.js';
import { createFakeDeliveryAnalysisChain } from '../../../../support/fakes/fake-delivery-analysis-chain.js';
import {
  deliveryAnalysis,
  deliveryAnalysisMetrics,
  deliverySufficiency,
  emptyDeliveryBreakdowns,
  deliveryMetrics,
  deliveryRequest,
} from '../../../../support/fixtures/delivery-analysis.fixtures.js';

describe('RunDeliveryAnalysis', () => {
  it('executa o grafo e devolve métricas, suficiência e análise', async () => {
    // Usa o grafo REAL com dependências falsas: testa o caso de uso de ponta a ponta.
    const { repository } = createFakeAnalyticsRepository(deliveryMetrics);
    const { chain } = createFakeDeliveryAnalysisChain(deliveryAnalysis);
    const graph = createDeliveryAnalysisGraph({
      analyticsRepository: repository,
      deliveryBreakdownsRepository: createFakeDeliveryBreakdownsRepository().repository,
      chain,
    });

    const report = await new RunDeliveryAnalysis(graph).execute(deliveryRequest);

    // Campos de controle do State (status, error) não vazam para o chamador.
    expect(report).toEqual({
      metrics: deliveryAnalysisMetrics,
      breakdowns: emptyDeliveryBreakdowns,
      sufficiency: deliverySufficiency,
      analysis: deliveryAnalysis,
      degraded: null,
    });
  });

  it('usa um filtro vazio quando nenhum período é informado', async () => {
    const invoke = vi.fn().mockResolvedValue({
      metrics: deliveryAnalysisMetrics,
      breakdowns: emptyDeliveryBreakdowns,
      sufficiency: deliverySufficiency,
      analysis: deliveryAnalysis,
    });
    const fakeGraph = { invoke } as unknown as DeliveryAnalysisGraph;

    await new RunDeliveryAnalysis(fakeGraph).execute();

    expect(invoke).toHaveBeenCalledWith({ request: {} });
  });

  it('falha explicitamente se o grafo terminar sem análise', async () => {
    const fakeGraph = {
      invoke: vi.fn().mockResolvedValue({
        metrics: deliveryAnalysisMetrics,
        sufficiency: deliverySufficiency,
        status: 'analyzing_metrics',
        analysis: null,
      }),
    } as unknown as DeliveryAnalysisGraph;

    await expect(new RunDeliveryAnalysis(fakeGraph).execute()).rejects.toThrow(
      'sem produzir métricas e análise',
    );
  });

  it('devolve as métricas com degraded, sem lançar, quando o modelo falha', async () => {
    const { repository } = createFakeAnalyticsRepository(deliveryMetrics);
    const { chain, invoke } = createFakeDeliveryAnalysisChain(deliveryAnalysis);
    invoke.mockRejectedValue(new Error('connect ECONNREFUSED 127.0.0.1:11434'));
    const graph = createDeliveryAnalysisGraph({
      analyticsRepository: repository,
      deliveryBreakdownsRepository: createFakeDeliveryBreakdownsRepository().repository,
      chain,
    });
    const onDegraded = vi.fn();

    const report = await new RunDeliveryAnalysis(graph, onDegraded).execute(deliveryRequest);

    expect(report.analysis).toBeNull();
    expect(report.metrics).toEqual(deliveryAnalysisMetrics);
    expect(report.sufficiency).toEqual(deliverySufficiency);
    expect(report.degraded).toEqual(AI_INTERPRETATION_NOT_COMPLETED);
    // Os recortes são determinísticos: continuam na resposta mesmo sem a interpretação da IA.
    expect(report.breakdowns).toEqual(emptyDeliveryBreakdowns);
    // O detalhe técnico vai só para o log, nunca para a resposta.
    expect(JSON.stringify(report)).not.toContain('ECONNREFUSED');
    expect(onDegraded).toHaveBeenCalledWith(expect.stringContaining('ECONNREFUSED'));
  });

  it('devolve analysis nulo, sem erro, quando a amostra é insuficiente', async () => {
    // Grafo REAL: com 0 pedidos entregues o caminho sem IA termina o workflow.
    const { repository } = createFakeAnalyticsRepository({
      totalDeliveredOrders: 0,
      onTimeDeliveredOrders: 0,
      lateDeliveredOrders: 0,
      lateDeliveryRate: 0,
      averageDeliveryDays: null,
    });
    const { chain, invoke } = createFakeDeliveryAnalysisChain(deliveryAnalysis);
    const graph = createDeliveryAnalysisGraph({
      analyticsRepository: repository,
      deliveryBreakdownsRepository: createFakeDeliveryBreakdownsRepository().repository,
      chain,
    });

    const report = await new RunDeliveryAnalysis(graph).execute(deliveryRequest);

    expect(report.analysis).toBeNull();
    // Caminho sem IA: os recortes nem chegam a ser consultados.
    expect(report.breakdowns).toBeNull();
    expect(report.sufficiency.status).toBe('insufficient');
    expect(report.sufficiency.reasons).toEqual(['Nenhum pedido entregue no período.']);
    expect(invoke).not.toHaveBeenCalled();
  });
});
