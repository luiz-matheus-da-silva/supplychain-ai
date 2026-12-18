import { describe, expect, it } from 'vitest';

import {
  buildDeliveryAnalysisMetrics,
  calculateOnTimeDeliveryRate,
} from '#src/application/ai/delivery-analysis/rules/delivery-analysis.metrics.js';

import { deliveryMetrics } from '../../../../../support/fixtures/delivery-analysis.fixtures.js';

describe('calculateOnTimeDeliveryRate', () => {
  it('calcula o percentual de entregas no prazo', () => {
    expect(
      calculateOnTimeDeliveryRate({ totalDeliveredOrders: 100, onTimeDeliveredOrders: 80 }),
    ).toBe(80);
  });

  it('acerta o caso real em que o modelo errou (36.224 de 40.233)', () => {
    // 36224 / 40233 = 0,90035... => 90,04%. O modelo chegou a escrever 99,04%.
    expect(
      calculateOnTimeDeliveryRate({ totalDeliveredOrders: 40_233, onTimeDeliveredOrders: 36_224 }),
    ).toBe(90.04);
  });

  it('arredonda para duas casas decimais', () => {
    expect(calculateOnTimeDeliveryRate({ totalDeliveredOrders: 3, onTimeDeliveredOrders: 1 })).toBe(
      33.33,
    );
    expect(calculateOnTimeDeliveryRate({ totalDeliveredOrders: 3, onTimeDeliveredOrders: 2 })).toBe(
      66.67,
    );
  });

  it('devolve 100 quando todos os pedidos foram entregues no prazo', () => {
    expect(
      calculateOnTimeDeliveryRate({ totalDeliveredOrders: 50, onTimeDeliveredOrders: 50 }),
    ).toBe(100);
  });

  it('devolve 0 quando há amostra e nenhum pedido foi entregue no prazo', () => {
    expect(
      calculateOnTimeDeliveryRate({ totalDeliveredOrders: 10, onTimeDeliveredOrders: 0 }),
    ).toBe(0);
  });

  it('devolve null (e não 0) quando não há pedidos entregues', () => {
    // Sem amostra, o percentual não existe. Zero seria uma informação falsa.
    expect(
      calculateOnTimeDeliveryRate({ totalDeliveredOrders: 0, onTimeDeliveredOrders: 0 }),
    ).toBeNull();
  });
});

describe('buildDeliveryAnalysisMetrics', () => {
  it('mantém as métricas do repositório e acrescenta onTimeDeliveryRate', () => {
    expect(buildDeliveryAnalysisMetrics(deliveryMetrics)).toEqual({
      ...deliveryMetrics,
      onTimeDeliveryRate: 80,
    });
  });

  it('não altera o objeto recebido', () => {
    const original = { ...deliveryMetrics };

    buildDeliveryAnalysisMetrics(original);

    expect(original).toEqual(deliveryMetrics);
  });

  it('mantém onTimeDeliveryRate e lateDeliveryRate coerentes (somam 100)', () => {
    const metrics = buildDeliveryAnalysisMetrics({
      totalDeliveredOrders: 40_233,
      onTimeDeliveredOrders: 36_224,
      lateDeliveredOrders: 4_009,
      lateDeliveryRate: 9.96,
      averageDeliveryDays: 12.1,
    });

    expect((metrics.onTimeDeliveryRate ?? 0) + metrics.lateDeliveryRate).toBeCloseTo(100, 2);
  });
});
