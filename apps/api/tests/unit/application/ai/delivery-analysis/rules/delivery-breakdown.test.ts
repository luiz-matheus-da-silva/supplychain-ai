import { describe, expect, it } from 'vitest';

import type { DeliveryGroupRow } from '#src/application/analytics/models/delivery-breakdown.types.js';
import {
  MIN_GROUP_ORDERS,
  TOP_GROUPS,
  buildDeliveryBreakdowns,
} from '#src/application/ai/delivery-analysis/rules/delivery-breakdown.js';

// Nacional: 1.000 entregas, 100 atrasadas (10%).
const national = { totalDeliveredOrders: 1000, lateDeliveredOrders: 100 };

const state = (key: string, total: number, late: number): DeliveryGroupRow => ({
  dimension: 'customerState',
  key,
  totalDeliveredOrders: total,
  lateDeliveredOrders: late,
});

const route = (key: string, total: number, late: number): DeliveryGroupRow => ({
  dimension: 'route',
  key,
  totalDeliveredOrders: total,
  lateDeliveredOrders: late,
});

describe('buildDeliveryBreakdowns', () => {
  it('calcula taxa, diferença para a média nacional e participação nos atrasos em código', () => {
    const result = buildDeliveryBreakdowns([state('AL', 200, 40)], national);

    expect(result.customerState.groups).toEqual([
      {
        key: 'AL',
        totalDeliveredOrders: 200,
        lateDeliveredOrders: 40,
        lateDeliveryRate: 20,
        differenceVsNationalPp: 10, // 20% - 10%
        shareOfLateOrders: 40, // 40 de 100 atrasos nacionais
      },
    ]);
  });

  it('arredonda para duas casas, como o SQL', () => {
    const result = buildDeliveryBreakdowns([state('BA', 300, 100)], {
      totalDeliveredOrders: 3000,
      lateDeliveredOrders: 700,
    });

    expect(result.customerState.groups[0]).toMatchObject({
      lateDeliveryRate: 33.33,
      differenceVsNationalPp: 10, // 33,33% - 23,33%
      shareOfLateOrders: 14.29, // 100 / 700
    });
  });

  it(`nunca ranqueia grupo com menos de ${MIN_GROUP_ORDERS} entregas, mesmo com taxa de 100%`, () => {
    const result = buildDeliveryBreakdowns(
      [state('AC', MIN_GROUP_ORDERS - 1, MIN_GROUP_ORDERS - 1), state('SP', MIN_GROUP_ORDERS, 5)],
      national,
    );

    expect(result.customerState.groups.map((group) => group.key)).toEqual(['SP']);
    expect(result.customerState.eligibleGroups).toBe(1);
    expect(result.customerState.omittedGroups).toBe(1);
  });

  it('ordena do pior para o melhor e desempata por mais atrasos e depois pela chave', () => {
    const result = buildDeliveryBreakdowns(
      [
        state('BA', 200, 20), // 10%
        state('RJ', 100, 20), // 20%, 20 atrasos
        state('AL', 200, 40), // 20%, 40 atrasos
        state('PE', 100, 20), // 20%, 20 atrasos (empata com RJ)
      ],
      national,
    );

    expect(result.customerState.groups.map((group) => group.key)).toEqual(['AL', 'PE', 'RJ', 'BA']);
  });

  it(`entrega no máximo ${TOP_GROUPS} grupos, mas conta todos os elegíveis`, () => {
    const rows = Array.from({ length: 8 }, (_, index) => state(`U${index}`, 100, index + 1));
    const result = buildDeliveryBreakdowns(rows, national);

    expect(result.customerState.groups).toHaveLength(TOP_GROUPS);
    expect(result.customerState.groups[0]?.key).toBe('U7');
    expect(result.customerState.eligibleGroups).toBe(8);
  });

  it('trata os dois recortes de forma independente', () => {
    const result = buildDeliveryBreakdowns(
      [state('AL', 200, 40), route('SP→AL', 150, 45), route('SP→SP', 50, 50)],
      national,
    );

    expect(result.customerState.groups.map((group) => group.key)).toEqual(['AL']);
    expect(result.route.groups.map((group) => group.key)).toEqual(['SP→AL']);
    expect(result.route.omittedGroups).toBe(1);
  });

  it('não diz que a participação é 0% quando não houve atraso nacional', () => {
    const result = buildDeliveryBreakdowns([state('SP', 500, 0)], {
      totalDeliveredOrders: 500,
      lateDeliveredOrders: 0,
    });

    expect(result.customerState.groups[0]).toMatchObject({
      lateDeliveryRate: 0,
      shareOfLateOrders: null,
    });
  });

  it('avisa quando nenhum grupo tem amostra, em vez de inventar comparação', () => {
    const result = buildDeliveryBreakdowns([state('AC', 10, 5)], national);

    expect(result.customerState.groups).toEqual([]);
    expect(result.limitations.join(' ')).toContain('Nenhuma UF de cliente');
    expect(result.limitations.join(' ')).toContain('Nenhuma rota');
  });

  it('sempre inclui as ressalvas fixas (sem causa, rotas não somam, amostra mínima)', () => {
    const { limitations } = buildDeliveryBreakdowns([state('SP', 500, 50)], national);

    expect(limitations.join(' ')).toContain('a causa não está nos dados');
    expect(limitations.join(' ')).toContain('somar as rotas');
    expect(limitations.join(' ')).toContain(`${MIN_GROUP_ORDERS} entregas`);
  });

  it('não muta a entrada', () => {
    const rows = [state('B', 100, 30), state('A', 100, 10)];
    const copy = structuredClone(rows);

    buildDeliveryBreakdowns(rows, national);

    expect(rows).toEqual(copy);
  });

  it('recusa total nacional zerado (o grafo nem chega aqui nesse caso)', () => {
    expect(() =>
      buildDeliveryBreakdowns([], { totalDeliveredOrders: 0, lateDeliveredOrders: 0 }),
    ).toThrow();
  });
});
