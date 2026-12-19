import { describe, expect, it, vi } from 'vitest';

import {
  AiAnalysisFailedError,
  InvalidSellerAnalysisOutputError,
} from '#src/application/ai/errors.js';
import { createSellerAnalysisGraph } from '#src/application/ai/seller-analysis/seller-analysis.graph.js';
import {
  RunSellerAnalysis,
  type SellerAnalysisGraph,
} from '#src/application/ai/use-cases/run-seller-analysis.js';

import { createFakeSellersRepository } from '../../../../support/fakes/fake-repositories.js';
import { createFakeSellerAnalysisChain } from '../../../../support/fakes/fake-seller-analysis-chain.js';
import {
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
      sufficiency: sellerSufficiency,
      analysis: sellerAnalysis,
    });
  });

  it('devolve analysis nulo e os motivos quando o volume é insuficiente (não é erro)', async () => {
    const { runner, fakeChain } = setup({ ...sellerMetrics, totalOrders: 0 });

    const report = await runner.execute(sellerRequest);

    expect(report.analysis).toBeNull();
    expect(report.sufficiency.status).toBe('insufficient');
    expect(report.sufficiency.reasons).toEqual(['Nenhum pedido do vendedor no período.']);
    expect(fakeChain.invoke).not.toHaveBeenCalled();
  });

  it('lança AiAnalysisFailedError quando o grafo termina em failed', async () => {
    const { runner, fakeChain } = setup();
    fakeChain.invoke.mockRejectedValue(new InvalidSellerAnalysisOutputError('fora do schema'));

    await expect(runner.execute(sellerRequest)).rejects.toBeInstanceOf(AiAnalysisFailedError);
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
