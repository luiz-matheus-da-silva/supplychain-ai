import { describe, expect, it } from 'vitest';

import {
  MIN_PEERS,
  buildPeerComparison,
  buildScoreByPunctuality,
  buildScoreDistribution,
  buildSellerInsights,
  buildSellerTrend,
  quarterOf,
} from '#src/application/ai/seller-analysis/rules/seller-insights.js';
import type { SellerListItem } from '#src/application/sellers/models/seller.types.js';
import type {
  SellerOrderReviewRow,
  SellerPeerRow,
} from '#src/application/sellers/models/seller-insights.types.js';

const metrics: SellerListItem = {
  sellerId: 'me',
  zipCodePrefix: null,
  city: 'campinas',
  state: 'SP',
  totalOrders: 100,
  totalItems: 120,
  totalItemRevenue: 10000,
  totalFreight: 1000,
  eligibleDeliveredOrders: 100,
  lateDeliveredOrders: 20,
  lateDeliveryRate: 20,
  averageReviewScore: 4,
  reviewCount: 100,
};

/** `count` pares, todos com 100 pedidos elegíveis e 100 avaliações; atraso e nota variam. */
function peers(
  count: number,
  lateOf: (index: number) => number,
  scoreOf: (index: number) => number,
) {
  return Array.from({ length: count }, (_, index): SellerPeerRow => ({
    sellerId: `peer-${index}`,
    eligibleDeliveredOrders: 100,
    lateDeliveredOrders: lateOf(index),
    reviewCount: 100,
    scoreSum: scoreOf(index) * 100,
  }));
}

const day = (iso: string) => new Date(`${iso}T12:00:00Z`);

let orderCounter = 0;
function row(
  purchase: string,
  options: { eligible?: boolean; late?: boolean; score?: number | null; orderId?: string } = {},
): SellerOrderReviewRow {
  return {
    orderId: options.orderId ?? `order-${++orderCounter}`,
    purchasedAt: day(purchase),
    eligible: options.eligible ?? true,
    late: options.late ?? false,
    score: options.score === undefined ? 5 : options.score,
  };
}

const many = (count: number, make: () => SellerOrderReviewRow) =>
  Array.from({ length: count }, make);

describe('buildPeerComparison', () => {
  const values = Array.from({ length: 40 }, (_, index) => index + 1); // 1..40

  it('calcula mediana, quartis e diferença para a mediana', () => {
    const result = buildPeerComparison(10, values, 'lower');

    expect(result).toMatchObject({
      peerCount: 40,
      peerMedian: 20.5,
      peerP25: 10.75,
      peerP75: 30.25,
      differenceVsMedian: -10.5,
    });
  });

  it('para taxa de atraso, melhor é menor: conta os pares estritamente piores', () => {
    // 30 dos 40 pares têm valor maior que 10.
    expect(buildPeerComparison(10, values, 'lower')?.betterThanPeersPercent).toBe(75);
  });

  it('para nota, melhor é maior', () => {
    // 9 dos 40 pares têm valor menor que 10.
    expect(buildPeerComparison(10, values, 'higher')?.betterThanPeersPercent).toBe(22.5);
  });

  it('empate não conta como melhor', () => {
    const tied = Array.from({ length: MIN_PEERS }, () => 5);

    expect(buildPeerComparison(5, tied, 'lower')?.betterThanPeersPercent).toBe(0);
  });

  it('omite a comparação com menos pares que o mínimo', () => {
    expect(buildPeerComparison(5, values.slice(0, MIN_PEERS - 1), 'lower')).toBeNull();
  });
});

describe('buildScoreDistribution', () => {
  it('conta por nota e calcula as participações', () => {
    const result = buildScoreDistribution([1, 1, 2, 3, 4, 5, 5, 5, 5, 5]);

    expect(result.totalReviews).toBe(10);
    expect(result.counts).toEqual({ '1': 2, '2': 1, '3': 1, '4': 1, '5': 5 });
    expect(result.negativeShare).toBe(30);
    expect(result.neutralShare).toBe(10);
    expect(result.positiveShare).toBe(60);
  });

  it('sem avaliações não divide por zero: participações nulas, e não 0%', () => {
    const result = buildScoreDistribution([]);

    expect(result.totalReviews).toBe(0);
    expect(result.negativeShare).toBeNull();
    expect(result.neutralShare).toBeNull();
    expect(result.positiveShare).toBeNull();
  });

  it('ignora nota fora de 1 a 5 em vez de quebrar', () => {
    expect(buildScoreDistribution([5, 9]).totalReviews).toBe(1);
  });
});

describe('buildScoreByPunctuality', () => {
  it('separa a média de nota entre pedidos no prazo e atrasados', () => {
    const rows = [
      ...many(10, () => row('2018-01-10', { score: 5 })),
      ...many(10, () => row('2018-01-10', { late: true, score: 2 })),
    ];

    expect(buildScoreByPunctuality(rows)).toEqual({
      onTime: { reviewCount: 10, averageScore: 5 },
      late: { reviewCount: 10, averageScore: 2 },
      gap: 3,
    });
  });

  it('grupo abaixo do mínimo fica sem média e sem diferença', () => {
    const rows = [
      ...many(10, () => row('2018-01-10', { score: 5 })),
      ...many(9, () => row('2018-01-10', { late: true, score: 1 })),
    ];

    const result = buildScoreByPunctuality(rows);

    expect(result.late).toEqual({ reviewCount: 9, averageScore: null });
    expect(result.gap).toBeNull();
  });

  it('pedido sem as duas datas e pedido sem avaliação não entram', () => {
    const rows = [
      ...many(10, () => row('2018-01-10', { score: 4 })),
      ...many(5, () => row('2018-01-10', { eligible: false, late: true, score: 1 })),
      ...many(5, () => row('2018-01-10', { score: null })),
    ];

    expect(buildScoreByPunctuality(rows).onTime.reviewCount).toBe(10);
    expect(buildScoreByPunctuality(rows).late.reviewCount).toBe(0);
  });
});

describe('quarterOf', () => {
  it('usa o trimestre da data de compra em UTC', () => {
    expect(quarterOf(day('2018-01-01'))).toBe('2018-T1');
    expect(quarterOf(day('2018-03-31'))).toBe('2018-T1');
    expect(quarterOf(day('2018-04-01'))).toBe('2018-T2');
    expect(quarterOf(day('2017-12-31'))).toBe('2017-T4');
  });
});

describe('buildSellerTrend', () => {
  /** 40 pedidos por trimestre, `late` deles atrasados, todos avaliados com `score`. */
  const quarter = (month: string, late: number, score: number) => [
    ...many(late, () => row(`${month}-10`, { late: true, score })),
    ...many(40 - late, () => row(`${month}-10`, { score })),
  ];

  it('detecta piora: o período recente tem mais atraso e nota menor que o anterior', () => {
    const rows = [
      ...quarter('2017-01', 4, 5),
      ...quarter('2017-04', 4, 5),
      ...quarter('2017-07', 4, 5),
      ...quarter('2017-10', 20, 3),
      ...quarter('2018-01', 20, 3),
    ];

    const trend = buildSellerTrend(rows);

    expect(trend.quarters.map((point) => point.quarter)).toEqual([
      '2017-T1',
      '2017-T2',
      '2017-T3',
      '2017-T4',
      '2018-T1',
    ]);
    expect(trend.lateDeliveryRate).toEqual({ direction: 'worsening', changePp: 40 });
    expect(trend.averageReviewScore).toEqual({ direction: 'worsening', change: -2 });
  });

  it('detecta melhora', () => {
    const rows = [
      ...quarter('2017-01', 20, 3),
      ...quarter('2017-04', 20, 3),
      ...quarter('2017-07', 2, 5),
      ...quarter('2017-10', 2, 5),
    ];

    const trend = buildSellerTrend(rows);

    expect(trend.lateDeliveryRate.direction).toBe('improving');
    expect(trend.averageReviewScore.direction).toBe('improving');
  });

  it('variação pequena é estável', () => {
    const rows = [
      ...quarter('2017-01', 4, 4),
      ...quarter('2017-04', 4, 4),
      ...quarter('2017-07', 5, 4),
      ...quarter('2017-10', 5, 4),
    ];

    const trend = buildSellerTrend(rows);

    expect(trend.lateDeliveryRate.direction).toBe('stable');
    expect(trend.averageReviewScore.direction).toBe('stable');
  });

  it('com só um trimestre não há tendência, mas o ponto continua disponível', () => {
    const trend = buildSellerTrend(quarter('2018-01', 4, 5));

    expect(trend.quarters).toHaveLength(1);
    expect(trend.lateDeliveryRate).toEqual({ direction: 'insufficient', changePp: null });
    expect(trend.averageReviewScore).toEqual({ direction: 'insufficient', change: null });
  });

  it('trimestre sem amostra fica com taxa e nota nulas, nunca zero', () => {
    const trend = buildSellerTrend([
      ...many(3, () => row('2018-01-10', { late: true, score: 1 })),
      ...many(2, () => row('2018-01-10', { score: null })),
    ]);

    expect(trend.quarters[0]).toMatchObject({
      eligibleDeliveredOrders: 5,
      lateDeliveryRate: null,
      reviewCount: 3,
      averageReviewScore: null,
    });
  });

  it('conta o pedido uma vez, mesmo com várias avaliações', () => {
    const rows = [
      row('2018-01-10', { orderId: 'o1', late: true, score: 1 }),
      row('2018-01-10', { orderId: 'o1', late: true, score: 2 }),
    ];

    const [point] = buildSellerTrend(rows).quarters;

    expect(point?.eligibleDeliveredOrders).toBe(1);
    expect(point?.lateDeliveredOrders).toBe(1);
    expect(point?.reviewCount).toBe(2);
  });

  it('limita a janela aos 8 trimestres mais recentes', () => {
    const months = [
      '2016-01',
      '2016-04',
      '2016-07',
      '2016-10',
      '2017-01',
      '2017-04',
      '2017-07',
      '2017-10',
      '2018-01',
      '2018-04',
    ];
    const rows = months.flatMap((month) => quarter(month, 4, 5));

    const trend = buildSellerTrend(rows);

    expect(trend.quarters).toHaveLength(8);
    expect(trend.quarters[0]?.quarter).toBe('2016-T3');
  });
});

describe('buildSellerInsights', () => {
  const bigOrderSet = [
    ...many(80, () => row('2018-01-10', { score: 5 })),
    ...many(20, () => row('2018-01-10', { late: true, score: 2 })),
  ];

  it('junta comparação, distribuição, nota por prazo e tendência', () => {
    // 40 pares com atraso de 0% a 39% e nota de 3,0 a 4,95.
    const result = buildSellerInsights(
      metrics,
      peers(
        40,
        (index) => index,
        (index) => 3 + index * 0.05,
      ),
      bigOrderSet,
    );

    expect(result.benchmark.lateDeliveryRate).toMatchObject({
      peerCount: 40,
      peerMedian: 19.5,
      differenceVsMedian: 0.5,
    });
    expect(result.benchmark.averageReviewScore?.peerCount).toBe(40);
    expect(result.scoreDistribution.totalReviews).toBe(100);
    expect(result.scoreByPunctuality.gap).toBe(3);
    expect(result.trend.quarters).toHaveLength(1);
  });

  it('o próprio vendedor não entra na base de comparação', () => {
    const base = peers(
      40,
      (index) => index,
      () => 4,
    );
    const withSelf: SellerPeerRow[] = [
      ...base,
      {
        sellerId: 'me',
        eligibleDeliveredOrders: 100,
        lateDeliveredOrders: 20,
        reviewCount: 100,
        scoreSum: 400,
      },
    ];

    const result = buildSellerInsights(metrics, withSelf, bigOrderSet);

    expect(result.benchmark.lateDeliveryRate?.peerCount).toBe(40);
  });

  it('pares abaixo dos mínimos não entram na base', () => {
    const small: SellerPeerRow[] = Array.from({ length: 40 }, (_, index) => ({
      sellerId: `small-${index}`,
      eligibleDeliveredOrders: 29,
      lateDeliveredOrders: 20,
      reviewCount: 9,
      scoreSum: 9,
    }));

    const result = buildSellerInsights(metrics, small, bigOrderSet);

    expect(result.benchmark.lateDeliveryRate).toBeNull();
    expect(result.benchmark.averageReviewScore).toBeNull();
    expect(result.limitations.join(' ')).toContain('só 0 vendedores');
  });

  it('com poucos pares omite a comparação e explica', () => {
    const result = buildSellerInsights(
      metrics,
      peers(
        5,
        () => 10,
        () => 4,
      ),
      bigOrderSet,
    );

    expect(result.benchmark).toEqual({ lateDeliveryRate: null, averageReviewScore: null });
    expect(result.limitations.some((text) => text.includes('mínimo de 30'))).toBe(true);
  });

  it('vendedor com amostra própria pequena não é comparado', () => {
    const tiny = { ...metrics, eligibleDeliveredOrders: 12, reviewCount: 4 };

    const result = buildSellerInsights(
      tiny,
      peers(
        40,
        () => 10,
        () => 4,
      ),
      bigOrderSet,
    );

    expect(result.benchmark.lateDeliveryRate).toBeNull();
    expect(result.benchmark.averageReviewScore).toBeNull();
  });

  it('vendedor sem avaliações e sem pedidos: nada vira zero', () => {
    const empty = {
      ...metrics,
      eligibleDeliveredOrders: 0,
      lateDeliveredOrders: 0,
      lateDeliveryRate: null,
      averageReviewScore: null,
      reviewCount: 0,
    };

    const result = buildSellerInsights(
      empty,
      peers(
        40,
        () => 10,
        () => 4,
      ),
      [],
    );

    expect(result.scoreDistribution.positiveShare).toBeNull();
    expect(result.scoreByPunctuality.gap).toBeNull();
    expect(result.trend.quarters).toEqual([]);
    expect(result.limitations.length).toBeGreaterThan(0);
  });

  it('sempre lembra que prazo × nota é associação, não causa', () => {
    const result = buildSellerInsights(
      metrics,
      peers(
        40,
        () => 10,
        () => 4,
      ),
      bigOrderSet,
    );

    expect(result.limitations.some((text) => text.includes('associação, não causa'))).toBe(true);
  });
});
