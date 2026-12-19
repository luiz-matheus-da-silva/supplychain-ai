import { describe, expect, it } from 'vitest';

import {
  buildDemandSeries,
  buildPeriodTotals,
} from '#src/application/ai/demand-analysis/rules/demand-totals.js';

import { monthRow, period } from './demand-test-helpers.js';

describe('buildPeriodTotals', () => {
  const semester = period('2018-01-01', '2018-06-30'); // 181 dias

  it('soma pedidos, itens, receita e dias ativos das linhas por mês', () => {
    const totals = buildPeriodTotals(semester, [
      monthRow('current', '2018-01', { orders: 100, items: 130, revenue: 10000.1, activeDays: 31 }),
      monthRow('current', '2018-02', { orders: 50, items: 60, revenue: 5000.2, activeDays: 28 }),
    ]);

    expect(totals).toMatchObject({
      from: '2018-01-01',
      to: '2018-06-30',
      days: 181,
      orders: 150,
      items: 190,
      revenue: 15000.3,
      activeDays: 59,
    });
  });

  it('mostra o último dia inclusivo, e não o limite exclusivo do período', () => {
    expect(buildPeriodTotals(period('2018-02-01', '2018-02-28'), []).to).toBe('2018-02-28');
  });

  it('calcula ticket médio, itens por dia, pedidos por dia e cobertura em %', () => {
    const totals = buildPeriodTotals(period('2018-01-01', '2018-01-10'), [
      monthRow('current', '2018-01', { orders: 20, items: 40, revenue: 1000, activeDays: 9 }),
    ]);

    expect(totals.averageTicket).toBe(50);
    expect(totals.itemsPerDay).toBe(4);
    expect(totals.ordersPerDay).toBe(2);
    expect(totals.activeDayPercent).toBe(90);
  });

  it('sem pedidos o ticket médio é null, e nunca zero', () => {
    const totals = buildPeriodTotals(semester, []);

    expect(totals.orders).toBe(0);
    expect(totals.averageTicket).toBeNull();
  });
});

describe('buildDemandSeries', () => {
  it('traz todos os meses que o período toca, em ordem, e marca o mês parcial', () => {
    const series = buildDemandSeries(period('2018-01-15', '2018-03-10'), [
      monthRow('current', '2018-01', { items: 10 }),
      monthRow('current', '2018-02', { items: 20 }),
      monthRow('current', '2018-03', { items: 30 }),
    ]);

    expect(series.map((point) => [point.month, point.partial])).toEqual([
      ['2018-01', true], // começa no dia 15
      ['2018-02', false], // mês inteiro
      ['2018-03', true], // termina no dia 10
    ]);
  });

  it('período que cobre meses inteiros não tem ponto parcial', () => {
    const series = buildDemandSeries(period('2018-01-01', '2018-02-28'), []);

    expect(series.map((point) => point.partial)).toEqual([false, false]);
  });

  it('mês sem pedidos entra com zeros e dias ativos zero (lacuna, não demanda zero)', () => {
    const series = buildDemandSeries(period('2016-10-01', '2016-12-31'), [
      monthRow('current', '2016-10', { items: 342, activeDays: 8 }),
    ]);

    expect(series).toHaveLength(3);
    expect(series[1]).toMatchObject({ month: '2016-11', orders: 0, items: 0, activeDays: 0 });
  });

  it('cruza a virada de ano', () => {
    const series = buildDemandSeries(period('2017-12-01', '2018-01-31'), []);

    expect(series.map((point) => point.month)).toEqual(['2017-12', '2018-01']);
  });
});
