import { describe, expect, it } from 'vitest';

import { InvalidDeliveryAnalysisOutputError } from '#src/application/ai/errors.js';
import { createDeliveryAnalysisGraph } from '#src/application/ai/delivery-analysis/delivery-analysis.graph.js';

import { createFakeAnalyticsRepository } from '../../../../support/fakes/fake-analytics-repository.js';
import { createFakeDeliveryAnalysisChain } from '../../../../support/fakes/fake-delivery-analysis-chain.js';
import {
  deliveryAnalysis,
  deliveryAnalysisMetrics,
  deliveryMetrics,
  deliveryRequest,
  deliverySufficiency,
} from '../../../../support/fixtures/delivery-analysis.fixtures.js';

// Métricas de um período sem nenhum pedido entregue.
const noOrders = {
  totalDeliveredOrders: 0,
  onTimeDeliveredOrders: 0,
  lateDeliveredOrders: 0,
  lateDeliveryRate: 0,
  averageDeliveryDays: null,
};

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
      limitations: '- Amostra de 100 pedidos; o recomendado é 385.',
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

  it('mantém onTimeDeliveryRate nulo, e não zero, quando não há pedidos entregues', async () => {
    const { graph, repo } = setup();
    repo.getDeliveryMetrics.mockResolvedValue(noOrders);

    const result = await graph.invoke({ request: deliveryRequest });

    // Ausência de amostra não é 0% de entregas no prazo.
    expect(result.metrics?.onTimeDeliveryRate).toBeNull();
  });

  describe('verificação de suficiência dos dados', () => {
    it('registra no State o veredito "limited" e ainda chama a IA', async () => {
      // 100 pedidos: acima do mínimo (30) e abaixo do recomendado (385).
      const { graph, fakeChain } = setup();

      const result = await graph.invoke({ request: deliveryRequest });

      expect(result.sufficiency).toEqual(deliverySufficiency);
      expect(fakeChain.invoke).toHaveBeenCalledTimes(1);
      expect(result.status).toBe('completed');
    });

    it('registra "sufficient" quando a amostra atinge o recomendado', async () => {
      const { graph, repo } = setup();
      repo.getDeliveryMetrics.mockResolvedValue({
        ...deliveryMetrics,
        totalDeliveredOrders: 1_000,
        onTimeDeliveredOrders: 800,
        lateDeliveredOrders: 200,
      });

      const result = await graph.invoke({ request: deliveryRequest });

      expect(result.sufficiency?.status).toBe('sufficient');
      expect(result.status).toBe('completed');
    });

    it('NÃO chama a IA quando a amostra é insuficiente e termina em insufficient_data', async () => {
      const { graph, repo, fakeChain } = setup();
      repo.getDeliveryMetrics.mockResolvedValue(noOrders);

      const result = await graph.invoke({ request: deliveryRequest });

      // Caminho sem IA: economiza o modelo e não inventa conclusão.
      expect(fakeChain.invoke).not.toHaveBeenCalled();
      expect(result.status).toBe('insufficient_data');
      expect(result.analysis).toBeNull();
      expect(result.sufficiency).toEqual({
        status: 'insufficient',
        isSufficient: false,
        reasons: ['Nenhum pedido entregue no período.'],
      });
    });

    it('trata poucos pedidos (abaixo do mínimo) como insuficiente', async () => {
      const { graph, repo, fakeChain } = setup();
      repo.getDeliveryMetrics.mockResolvedValue({
        ...deliveryMetrics,
        totalDeliveredOrders: 29,
        onTimeDeliveredOrders: 20,
        lateDeliveredOrders: 9,
      });

      const result = await graph.invoke({ request: deliveryRequest });

      expect(result.status).toBe('insufficient_data');
      expect(fakeChain.invoke).not.toHaveBeenCalled();
    });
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

  it('tenta de novo quando o texto cita um percentual que não veio das métricas', async () => {
    const { graph, fakeChain } = setup();
    // 99,04% é o erro real já observado: o correto era 90,04%.
    const wrong = { ...deliveryAnalysis, summary: 'Taxa de atraso de 99,04% no período.' };
    fakeChain.invoke.mockResolvedValueOnce(wrong).mockResolvedValueOnce(deliveryAnalysis);

    const result = await graph.invoke({ request: deliveryRequest });

    expect(fakeChain.invoke).toHaveBeenCalledTimes(2);
    expect(result.status).toBe('completed');
    expect(result.analysis).toEqual(deliveryAnalysis);
  });

  it('termina em failed quando o modelo insiste em percentuais inventados', async () => {
    const { graph, fakeChain } = setup();
    fakeChain.invoke.mockResolvedValue({
      ...deliveryAnalysis,
      summary: 'Atrasos de 55% das entregas.',
    });

    const result = await graph.invoke({ request: deliveryRequest });

    expect(fakeChain.invoke).toHaveBeenCalledTimes(2);
    expect(result.status).toBe('failed');
    expect(result.analysis).toBeNull();
    expect(result.error).toContain('55%');
  });

  it('informa ao modelo que não há ressalvas quando a amostra é suficiente', async () => {
    const { graph, repo, fakeChain } = setup();
    repo.getDeliveryMetrics.mockResolvedValue({
      ...deliveryMetrics,
      totalDeliveredOrders: 1000,
      onTimeDeliveredOrders: 800,
      lateDeliveredOrders: 200,
    });

    await graph.invoke({ request: deliveryRequest });

    expect(fakeChain.invoke.mock.calls[0]?.[0].limitations).toBe('Nenhuma ressalva de amostra.');
  });

  it('termina em failed, sem lançar, quando o modelo está indisponível', async () => {
    const { graph, fakeChain } = setup();
    fakeChain.invoke.mockRejectedValue(new Error('modelo indisponível'));

    const result = await graph.invoke({ request: deliveryRequest });

    // Falha de comunicação não é repetida e o grafo encerra de forma controlada.
    expect(fakeChain.invoke).toHaveBeenCalledOnce();
    expect(result.status).toBe('failed');
    expect(result.error).toContain('modelo indisponível');
    expect(result.analysis).toBeNull();
  });

  it('tenta de novo quando a saída é inválida e falha após esgotar as tentativas', async () => {
    const { graph, fakeChain } = setup();
    fakeChain.invoke.mockRejectedValue(new InvalidDeliveryAnalysisOutputError('fora do schema'));

    const result = await graph.invoke({ request: deliveryRequest });

    expect(fakeChain.invoke).toHaveBeenCalledTimes(2);
    expect(result.status).toBe('failed');
    expect(result.error).toContain('Saída inválida após 2 tentativas');
  });
});
