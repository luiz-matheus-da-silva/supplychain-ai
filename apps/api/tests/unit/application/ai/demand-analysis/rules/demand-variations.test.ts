import { describe, expect, it } from 'vitest';

import {
  buildDemandVariations,
  buildVariation,
  classifyDirection,
} from '#src/application/ai/demand-analysis/rules/demand-variations.js';

import { categoryRow, monthRow, period } from './demand-test-helpers.js';

describe('buildVariation', () => {
  it('calcula a diferença e o percentual com 2 casas', () => {
    expect(buildVariation(150, 120)).toEqual({
      current: 150,
      comparison: 120,
      change: 30,
      changePercent: 25,
    });
    expect(buildVariation(1, 3).changePercent).toBe(-66.67);
  });

  it('sobre base zero não existe percentual: é null, e não Infinity', () => {
    expect(buildVariation(10, 0).changePercent).toBeNull();
  });
});

describe('classifyDirection', () => {
  it('até 5% em módulo é estável (5 exato incluído); acima, cresce ou cai', () => {
    expect(classifyDirection(5)).toBe('stable');
    expect(classifyDirection(-5)).toBe('stable');
    expect(classifyDirection(5.01)).toBe('growth');
    expect(classifyDirection(-5.01)).toBe('decline');
  });

  it('sem percentual não afirma direção', () => {
    expect(classifyDirection(null)).toBe('stable');
  });
});

describe('buildDemandVariations', () => {
  const periods = {
    current: period('2018-01-01', '2018-01-31'),
    comparison: period('2017-01-01', '2017-01-31'),
  };

  const months = [
    monthRow('current', '2018-01', { orders: 300, items: 360, revenue: 36000, activeDays: 31 }),
    monthRow('comparison', '2017-01', { orders: 200, items: 240, revenue: 24000, activeDays: 31 }),
  ];

  it('monta totais, variações gerais e direção a partir das linhas por mês', () => {
    const result = buildDemandVariations(periods, months, null);

    expect(result.current).toMatchObject({ orders: 300, items: 360, revenue: 36000 });
    expect(result.comparison).toMatchObject({ orders: 200, items: 240, revenue: 24000 });
    expect(result.overall.items).toMatchObject({ change: 120, changePercent: 50 });
    expect(result.overall.orders.changePercent).toBe(50);
    expect(result.overall.averageTicket).toMatchObject({
      current: 120,
      comparison: 120,
      change: 0,
    });
    expect(result.overall.direction).toBe('growth');
  });

  it('a mesma época do ano, com a mesma duração e cobertura total, não gera ressalvas de contexto', () => {
    const result = buildDemandVariations(periods, months, null);

    expect(result.context).toEqual({
      sameSeason: true,
      durationMismatch: false,
      thinCoverage: false,
    });
    expect(result.limitations).toHaveLength(2);
  });

  it('sempre diz que não é previsão e como a demanda é contada', () => {
    const [first, second] = buildDemandVariations(periods, months, null).limitations;

    expect(first).toMatch(/não é previsão de demanda futura/);
    expect(second).toMatch(/data da compra/);
  });

  it('avisa quando os períodos são de épocas diferentes', () => {
    const result = buildDemandVariations(
      {
        current: period('2017-12-01', '2017-12-31'),
        comparison: period('2017-11-01', '2017-11-30'),
      },
      [
        monthRow('current', '2017-12', { activeDays: 31 }),
        monthRow('comparison', '2017-11', { activeDays: 30 }),
      ],
      null,
    );

    expect(result.context.sameSeason).toBe(false);
    expect(result.limitations.join(' ')).toMatch(/não são da mesma época do ano/);
  });

  it('com durações diferentes, a direção vem da média por dia, e não do total', () => {
    // Atual: 1 mês com 310 itens. Comparação: 2 meses com 400 itens (6,45/dia contra 10/dia).
    const result = buildDemandVariations(
      {
        current: period('2018-01-01', '2018-01-31'),
        comparison: period('2016-11-01', '2016-12-31'),
      },
      [
        monthRow('current', '2018-01', { orders: 300, items: 310, activeDays: 31 }),
        monthRow('comparison', '2016-11', { orders: 200, items: 200, activeDays: 30 }),
        monthRow('comparison', '2016-12', { orders: 200, items: 200, activeDays: 31 }),
      ],
      null,
    );

    expect(result.context.durationMismatch).toBe(true);
    // No total: 310 contra 400 = queda de 22,5%. Por dia: 10 contra 6,56 = alta.
    expect(result.overall.items.changePercent).toBe(-22.5);
    expect(result.overall.itemsPerDay.changePercent).toBeGreaterThan(5);
    expect(result.overall.direction).toBe('growth');
    expect(result.limitations.join(' ')).toMatch(/durações diferentes \(31 e 61 dias\)/);
  });

  it('a fronteira da cobertura é 90% dos dias: 28 de 31 passa, 27 de 31 não', () => {
    const coverage = (activeDays: number) =>
      buildDemandVariations(
        periods,
        [
          monthRow('current', '2018-01', { orders: 300, items: 360, activeDays: 31 }),
          monthRow('comparison', '2017-01', { orders: 200, items: 240, activeDays }),
        ],
        null,
      ).context.thinCoverage;

    expect(coverage(28)).toBe(false); // 90,32%
    expect(coverage(27)).toBe(true); // 87,10%
  });

  it('avisa a cobertura incompleta quando um período tem menos de 90% dos dias com pedido', () => {
    const result = buildDemandVariations(
      periods,
      [
        monthRow('current', '2018-01', { orders: 300, items: 360, activeDays: 31 }),
        monthRow('comparison', '2017-01', { orders: 200, items: 240, activeDays: 20 }),
      ],
      null,
    );

    expect(result.context.thinCoverage).toBe(true);
    expect(result.limitations.join(' ')).toMatch(/20 de 31 no de comparação/);
  });

  it('inclui o ranking de categorias e a limitação dos itens sem categoria', () => {
    const result = buildDemandVariations(periods, months, [
      categoryRow('cama_mesa_banho', 200, 100),
      categoryRow('moveis', 100, 130),
      categoryRow(null, 60, 10),
    ]);

    expect(result.categories?.topGainers[0]?.category).toBe('cama_mesa_banho');
    // A variação total (+120) é a base da parcela: 100 / 120.
    expect(result.categories?.topGainers[0]?.shareOfTotalChange).toBe(83.33);
    expect(result.limitations.join(' ')).toMatch(/sem categoria \(60 no período atual e 10/);
    expect(result.limitations.join(' ')).toMatch(/Poucas categorias com volume suficiente \(2\)/);
  });

  it('com categoria filtrada não há ranking', () => {
    expect(buildDemandVariations(periods, months, null).categories).toBeNull();
  });

  it('entrega a série mensal dos dois períodos', () => {
    const result = buildDemandVariations(periods, months, null);

    expect(result.series.current.map((point) => point.month)).toEqual(['2018-01']);
    expect(result.series.comparison.map((point) => point.month)).toEqual(['2017-01']);
  });

  it('é pura: a mesma entrada dá sempre a mesma saída', () => {
    const first = buildDemandVariations(periods, months, [categoryRow('a', 100, 50)]);
    const second = buildDemandVariations(periods, months, [categoryRow('a', 100, 50)]);

    expect(second).toEqual(first);
  });
});
