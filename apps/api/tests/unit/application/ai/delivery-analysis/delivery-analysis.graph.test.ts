import { describe, expect, it } from 'vitest';

import { createDeliveryAnalysisGraph } from '#src/application/ai/delivery-analysis/delivery-analysis.graph.js';

import { createFakeAnalyticsRepository } from '../../../../support/fakes/fake-analytics-repository.js';
import { createFakeDeliveryAnalysisChain } from '../../../../support/fakes/fake-delivery-analysis-chain.js';
import {
  deliveryAnalysis,
  deliveryAnalysisMetrics,
  deliveryMetrics,
  deliveryRequest,
} from '../../../../support/fixtures/delivery-analysis.fixtures.js';

// Monta o grafo com dependências falsas. Cada teste usa a sua própria montagem,
// para que nenhuma chamada "vaze" de um teste para outro.
function setup() {
  const repo = createFakeAnalyticsRepository(deliveryMetrics);
  const fakeChain = createFakeDeliveryAnalysisChain(deliveryAnalysis);

  const graph = createDeliveryAnalysisGraph({
    analyticsRepository: repo.repository,
    chain: fakeChain.chain,
  });

  return { graph, repo, fakeChain };
}

describe('DeliveryAnalysisGraph', () => {
  it('coleta as métricas, gera a análise e finaliza o State', async () => {
    // Arrange
    const { graph, repo, fakeChain } = setup();

    // Act
    const result = await graph.invoke({ request: deliveryRequest });

    // Assert: o 1º nó consultou o repositório com o período pedido...
    expect(repo.getDeliveryMetrics).toHaveBeenCalledWith(deliveryRequest);

    // ...o 2º nó enviou à IA as métricas (com o percentual já calculado em código)
    // formatadas como JSON...
    expect(fakeChain.invoke).toHaveBeenCalledWith({
      metrics: JSON.stringify(deliveryAnalysisMetrics, null, 2),
    });

    // ...e o State final guarda tudo.
    expect(result.metrics).toEqual(deliveryAnalysisMetrics);
    expect(result.analysis).toEqual(deliveryAnalysis);
    expect(result.status).toBe('completed');
    expect(result.error).toBeNull();
  });

  it('entrega onTimeDeliveryRate calculado em código, sem depender do modelo', async () => {
    // O repositório devolve 36.224 de 40.233 no prazo: o caso real em que o modelo
    // chegou a escrever 99,04% em vez do valor correto.
    const { graph, repo, fakeChain } = setup();
    repo.getDeliveryMetrics.mockResolvedValue({
      totalDeliveredOrders: 40_233,
      onTimeDeliveredOrders: 36_224,
      lateDeliveredOrders: 4_009,
      lateDeliveryRate: 9.96,
      averageDeliveryDays: 12.1,
    });

    const result = await graph.invoke({ request: deliveryRequest });

    expect(result.metrics?.onTimeDeliveryRate).toBe(90.04);

    // O número pronto chega ao modelo dentro do JSON de métricas.
    const sent = fakeChain.invoke.mock.calls[0]?.[0].metrics ?? '';
    expect(JSON.parse(sent).onTimeDeliveryRate).toBe(90.04);
  });

  it('envia onTimeDeliveryRate nulo, e não zero, quando não há pedidos entregues', async () => {
    const { graph, repo, fakeChain } = setup();
    repo.getDeliveryMetrics.mockResolvedValue({
      totalDeliveredOrders: 0,
      onTimeDeliveredOrders: 0,
      lateDeliveredOrders: 0,
      lateDeliveryRate: 0,
      averageDeliveryDays: null,
    });

    const result = await graph.invoke({ request: deliveryRequest });

    // Ausência de amostra não é 0% de entregas no prazo.
    expect(result.metrics?.onTimeDeliveryRate).toBeNull();

    const sent = fakeChain.invoke.mock.calls[0]?.[0].metrics ?? '';
    expect(JSON.parse(sent).onTimeDeliveryRate).toBeNull();
  });

  it('executa os nós na ordem: primeiro coleta, depois análise', async () => {
    const { graph, repo, fakeChain } = setup();

    await graph.invoke({ request: deliveryRequest });

    // `invocationCallOrder` é um contador global do Vitest: quanto menor,
    // mais cedo a função foi chamada.
    const collectedAt = repo.getDeliveryMetrics.mock.invocationCallOrder[0] ?? Infinity;
    const analyzedAt = fakeChain.invoke.mock.invocationCallOrder[0] ?? -Infinity;

    expect(collectedAt).toBeLessThan(analyzedAt);
  });

  it('não chama a IA quando a coleta de métricas falha', async () => {
    const { graph, repo, fakeChain } = setup();
    repo.getDeliveryMetrics.mockRejectedValue(new Error('banco indisponível'));

    // Um erro dentro de um nó faz o `invoke` rejeitar.
    await expect(graph.invoke({ request: deliveryRequest })).rejects.toThrow('banco indisponível');

    // O 2º nó nunca chega a executar.
    expect(fakeChain.invoke).not.toHaveBeenCalled();
  });

  it('propaga o erro quando a IA falha', async () => {
    const { graph, fakeChain } = setup();
    fakeChain.invoke.mockRejectedValue(new Error('modelo indisponível'));

    await expect(graph.invoke({ request: deliveryRequest })).rejects.toThrow('modelo indisponível');
  });
});
