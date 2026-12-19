import { describe, expect, it, vi } from 'vitest';

import { AI_INTERPRETATION_NOT_COMPLETED } from '#src/application/ai/degraded.js';
import { InvalidSellerAnalysisOutputError } from '#src/application/ai/errors.js';
import { createSellerAnalysisGraph } from '#src/application/ai/seller-analysis/seller-analysis.graph.js';
import {
  RunSellerAnalysis,
  type SellerAnalysisGraph,
} from '#src/application/ai/use-cases/run-seller-analysis.js';

import { createFakeSellersRepository } from '../../../../support/fakes/fake-repositories.js';
import { createFakeSellerInsightsRepository } from '../../../../support/fakes/fake-seller-insights-repository.js';
import { createFakeSellerAnalysisChain } from '../../../../support/fakes/fake-seller-analysis-chain.js';
import {
  emptySellerInsights,
  sellerAnalysis,
  sellerMetrics,
  sellerRequest,
  sellerSufficiency,
} from '../../../../support/fixtures/seller-analysis.fixtures.js';

// Usa o grafo REAL com dependências falsas: testa o caso de uso de ponta a ponta.
function setup(metrics = sellerMetrics) {
  const repo = createFakeSellersRepository();
  repo.list.mockResolvedValue({
    data: [metrics],
    pagination: { page: 1, limit: 1, totalItems: 1, totalPages: 1 },
  });
  const fakeChain = createFakeSellerAnalysisChain(sellerAnalysis);
  const graph = createSellerAnalysisGraph({
    sellersRepository: repo.repository,
    sellerInsightsRepository: createFakeSellerInsightsRepository().repository,
    chain: fakeChain.chain,
  });

  return { runner: new RunSellerAnalysis(graph), fakeChain };
}

describe('RunSellerAnalysis', () => {
  it('devolve indicadores, suficiência e análise, sem campos de controle do State', async () => {
    const { runner } = setup();

    const report = await runner.execute(sellerRequest);

    expect(report).toEqual({
      metrics: sellerMetrics,
      insights: emptySellerInsights,
      sufficiency: sellerSufficiency,
      analysis: sellerAnalysis,
      degraded: null,
    });
  });

  it('devolve analysis nulo e os motivos quando o volume é insuficiente (não é erro)', async () => {
    const { runner, fakeChain } = setup({ ...sellerMetrics, totalOrders: 0 });

    const report = await runner.execute(sellerRequest);

    expect(report.analysis).toBeNull();
    expect(report.insights).toBeNull();
    expect(report.sufficiency.status).toBe('insufficient');
    expect(report.sufficiency.reasons).toEqual(['Nenhum pedido do vendedor no período.']);
    expect(fakeChain.invoke).not.toHaveBeenCalled();
  });

  it('devolve os indicadores com degraded, sem lançar, quando o modelo falha', async () => {
    const { runner, fakeChain } = setup();
    fakeChain.invoke.mockRejectedValue(new InvalidSellerAnalysisOutputError('fora do schema'));

    const report = await runner.execute(sellerRequest);

    expect(report.analysis).toBeNull();
    expect(report.metrics).toEqual(sellerMetrics);
    expect(report.sufficiency).toEqual(sellerSufficiency);
    expect(report.degraded).toEqual(AI_INTERPRETATION_NOT_COMPLETED);
    // Os insights são calculados em código: seguem na resposta mesmo sem a interpretação.
    expect(report.insights).toEqual(emptySellerInsights);
  });

  it('registra o detalhe técnico da falha no log, e não na resposta', async () => {
    const repo = createFakeSellersRepository();
    repo.list.mockResolvedValue({
      data: [sellerMetrics],
      pagination: { page: 1, limit: 1, totalItems: 1, totalPages: 1 },
    });
    const fakeChain = createFakeSellerAnalysisChain(sellerAnalysis);
    fakeChain.invoke.mockRejectedValue(new Error('connect ECONNREFUSED'));
    const graph = createSellerAnalysisGraph({
      sellersRepository: repo.repository,
      sellerInsightsRepository: createFakeSellerInsightsRepository().repository,
      chain: fakeChain.chain,
    });
    const onDegraded = vi.fn();

    const report = await new RunSellerAnalysis(graph, onDegraded).execute(sellerRequest);

    expect(onDegraded).toHaveBeenCalledWith(expect.stringContaining('ECONNREFUSED'));
    expect(JSON.stringify(report)).not.toContain('ECONNREFUSED');
  });

  it('falha explicitamente se o grafo terminar sem análise', async () => {
    const invoke = vi.fn().mockResolvedValue({
      metrics: sellerMetrics,
      sufficiency: sellerSufficiency,
      analysis: null,
      status: 'completed',
    });
    const fakeGraph = { invoke } as unknown as SellerAnalysisGraph;

    await expect(new RunSellerAnalysis(fakeGraph).execute(sellerRequest)).rejects.toThrow(
      'sem produzir a análise',
    );
  });
});
