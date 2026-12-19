import { describe, expect, it } from 'vitest';

import { checkDemandSufficiency } from '#src/application/ai/demand-analysis/rules/demand-sufficiency.js';
import type { PeriodTotals } from '#src/application/ai/demand-analysis/rules/demand-types.js';

const healthy: PeriodTotals = {
  from: '2018-01-01',
  to: '2018-01-31',
  days: 31,
  activeDays: 31,
  activeDayPercent: 100,
  orders: 500,
  items: 600,
  revenue: 60000,
  averageTicket: 120,
  itemsPerDay: 19.35,
  ordersPerDay: 16.13,
};

describe('checkDemandSufficiency', () => {
  it('suficiente quando os dois períodos têm volume e cobertura', () => {
    expect(checkDemandSufficiency(healthy, healthy)).toEqual({
      status: 'sufficient',
      isSufficient: true,
      reasons: [],
    });
  });

  it('insuficiente quando o período atual tem menos de 100 itens, citando o número', () => {
    const result = checkDemandSufficiency({ ...healthy, items: 99 }, healthy);

    expect(result.status).toBe('insufficient');
    expect(result.isSufficient).toBe(false);
    expect(result.reasons).toEqual(['Período atual: 99 itens vendidos (mínimo: 100).']);
  });

  it('100 itens e 50 pedidos exatos bastam', () => {
    expect(checkDemandSufficiency({ ...healthy, items: 100, orders: 50 }, healthy).status).toBe(
      'sufficient',
    );
  });

  it('insuficiente quando o período de comparação tem menos de 50 pedidos', () => {
    const result = checkDemandSufficiency(healthy, { ...healthy, orders: 49 });

    expect(result.status).toBe('insufficient');
    expect(result.reasons).toEqual(['Período de comparação: 49 pedidos (mínimo: 50).']);
  });

  it('lista os motivos dos dois períodos quando ambos são insuficientes', () => {
    const result = checkDemandSufficiency(
      { ...healthy, items: 5, orders: 3 },
      { ...healthy, items: 2, orders: 1 },
    );

    expect(result.reasons).toHaveLength(4);
  });

  it('limitada (a IA analisa) quando há volume mas a cobertura é menor que 90%', () => {
    const result = checkDemandSufficiency(healthy, {
      ...healthy,
      activeDays: 20,
      activeDayPercent: 64.52,
    });

    expect(result.status).toBe('limited');
    expect(result.isSufficient).toBe(true);
    expect(result.reasons[0]).toMatch(
      /^Período de comparação: só 20 de 31 dias têm pedidos \(64,?5?2?%?|64\.52%\)/,
    );
  });

  it('exatamente 90% de cobertura não é lacuna', () => {
    expect(
      checkDemandSufficiency(healthy, { ...healthy, activeDays: 28, activeDayPercent: 90 }).status,
    ).toBe('sufficient');
  });

  it('o volume insuficiente vale mais que a cobertura baixa', () => {
    const result = checkDemandSufficiency({ ...healthy, items: 10, activeDayPercent: 10 }, healthy);

    expect(result.status).toBe('insufficient');
  });
});
