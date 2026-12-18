import { describe, expect, it } from 'vitest';

import {
  checkDataSufficiency,
  MIN_ORDERS_TO_ANALYZE,
  RECOMMENDED_ORDERS,
} from '#src/application/ai/delivery-analysis/rules/data-sufficiency.js';

import { deliveryAnalysisMetrics } from '../../../../../support/fixtures/delivery-analysis.fixtures.js';

// Métricas com o volume desejado; o resto vem da fixture (tempo médio preenchido).
const withOrders = (totalDeliveredOrders: number) => ({
  ...deliveryAnalysisMetrics,
  totalDeliveredOrders,
});

describe('checkDataSufficiency', () => {
  it('usa 30 como mínimo e 385 como recomendado', () => {
    // Se alguém mudar os limites, os testes de fronteira abaixo precisam ser revistos.
    expect(MIN_ORDERS_TO_ANALYZE).toBe(30);
    expect(RECOMMENDED_ORDERS).toBe(385);
  });

  it('é insufficient, com motivo próprio, quando não há pedidos entregues', () => {
    expect(checkDataSufficiency(withOrders(0))).toEqual({
      status: 'insufficient',
      isSufficient: false,
      reasons: ['Nenhum pedido entregue no período.'],
    });
  });

  it('é insufficient logo abaixo do mínimo (29) e informa o volume', () => {
    const result = checkDataSufficiency(withOrders(MIN_ORDERS_TO_ANALYZE - 1));

    expect(result.status).toBe('insufficient');
    expect(result.reasons).toEqual(['Apenas 29 pedidos entregues (mínimo: 30).']);
  });

  it('é limited no mínimo exato (30)', () => {
    expect(checkDataSufficiency(withOrders(MIN_ORDERS_TO_ANALYZE)).status).toBe('limited');
  });

  it('é limited logo abaixo do recomendado (384) e explica o motivo', () => {
    const result = checkDataSufficiency(withOrders(RECOMMENDED_ORDERS - 1));

    expect(result).toEqual({
      status: 'limited',
      isSufficient: false,
      reasons: ['Amostra de 384 pedidos; o recomendado é 385.'],
    });
  });

  it('é sufficient no recomendado exato (385), sem motivos', () => {
    expect(checkDataSufficiency(withOrders(RECOMMENDED_ORDERS))).toEqual({
      status: 'sufficient',
      isSufficient: true,
      reasons: [],
    });
  });

  it('é limited, mesmo com amostra grande, se o tempo médio de entrega for nulo', () => {
    const result = checkDataSufficiency({
      ...withOrders(10_000),
      averageDeliveryDays: null,
    });

    expect(result.status).toBe('limited');
    expect(result.reasons).toEqual([
      'Tempo médio de entrega indisponível (datas incoerentes ou ausentes).',
    ]);
  });

  it('acumula os dois motivos quando a amostra é pequena e o tempo médio é nulo', () => {
    const result = checkDataSufficiency({ ...withOrders(100), averageDeliveryDays: null });

    expect(result.status).toBe('limited');
    expect(result.reasons).toHaveLength(2);
  });

  it('com amostra insuficiente, ignora os motivos de ressalva (só o bloqueio importa)', () => {
    const result = checkDataSufficiency({ ...withOrders(0), averageDeliveryDays: null });

    expect(result.reasons).toEqual(['Nenhum pedido entregue no período.']);
  });
});
