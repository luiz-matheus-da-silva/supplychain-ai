import { describe, expect, it } from 'vitest';

import { findUnsupportedSellerPercentages } from '#src/application/ai/seller-analysis/rules/seller-analysis-numbers.js';
import { buildSellerInsights } from '#src/application/ai/seller-analysis/rules/seller-insights.js';
import type { SellerPeerRow } from '#src/application/sellers/models/seller-insights.types.js';

import {
  sellerAnalysis,
  sellerMetrics,
} from '../../../../../support/fixtures/seller-analysis.fixtures.js';

// 40 pares com atraso de 0% a 39% e nota de 3,0 a 4,95: comparação disponível.
const peers: SellerPeerRow[] = Array.from({ length: 40 }, (_, index) => ({
  sellerId: `peer-${index}`,
  eligibleDeliveredOrders: 100,
  lateDeliveredOrders: index,
  reviewCount: 100,
  scoreSum: (3 + index * 0.05) * 100,
}));

const insights = buildSellerInsights(sellerMetrics, peers, []);
const late = insights.benchmark.lateDeliveryRate;

// Base sem nenhum percentual no texto: cada teste acrescenta só o que quer verificar.
const base = {
  ...sellerAnalysis,
  summary: 'Resumo sem percentual.',
  findings: [{ title: 't', description: 'd', evidence: '12 pedidos atrasados.' }],
  recommendations: [{ priority: 'low' as const, action: 'a', rationale: 'r' }],
  limitations: [],
};

const withSummary = (summary: string) => ({ ...base, summary });

describe('findUnsupportedSellerPercentages', () => {
  it('aceita a taxa de atraso do vendedor, com vírgula ou ponto', () => {
    expect(
      findUnsupportedSellerPercentages(withSummary('Atraso de 12%.'), sellerMetrics, null),
    ).toEqual([]);
    expect(
      findUnsupportedSellerPercentages(withSummary('Atraso de 12,00 %.'), sellerMetrics, null),
    ).toEqual([]);
  });

  it('barra um percentual inventado', () => {
    expect(
      findUnsupportedSellerPercentages(withSummary('Atraso de 42%.'), sellerMetrics, insights),
    ).toEqual(['42%']);
  });

  it('aceita a mediana, os quartis e a posição entre os pares', () => {
    expect(late).not.toBeNull();
    const text = `Mediana ${String(late?.peerMedian).replace('.', ',')}%, P25 ${late?.peerP25}%, melhor que ${late?.betterThanPeersPercent}% dos vendedores.`;

    expect(findUnsupportedSellerPercentages(withSummary(text), sellerMetrics, insights)).toEqual(
      [],
    );
  });

  it('aceita a diferença para a mediana em módulo ("10 p.p. acima" para +10 ou -10)', () => {
    const diff = Math.abs(late?.differenceVsMedian ?? 0);

    expect(
      findUnsupportedSellerPercentages(
        withSummary(`${diff}% acima da mediana.`),
        sellerMetrics,
        insights,
      ),
    ).toEqual([]);
  });

  it('aceita as participações das notas e a taxa de atraso de um trimestre', () => {
    const rows = Array.from({ length: 20 }, (_, index) => ({
      orderId: `o${index}`,
      purchasedAt: new Date('2018-01-10T12:00:00Z'),
      eligible: true,
      late: index < 5,
      score: index < 4 ? 1 : 5,
    }));
    const withRows = buildSellerInsights(sellerMetrics, peers, rows);

    // 25% de atraso no trimestre, 20% de notas negativas, 80% positivas.
    const text = '25% de atraso no trimestre, 20% de notas 1 e 2 e 80% de notas 4 e 5.';

    expect(findUnsupportedSellerPercentages(withSummary(text), sellerMetrics, withRows)).toEqual(
      [],
    );
  });

  it('sem insights, só a taxa do vendedor é aceita', () => {
    expect(
      findUnsupportedSellerPercentages(
        withSummary('Melhor que 75% dos vendedores.'),
        sellerMetrics,
        null,
      ),
    ).toEqual(['75%']);
  });

  it('não confunde a nota de um quartil com percentual: nota do par só vale como nota', () => {
    const score = insights.benchmark.averageReviewScore;

    expect(score).not.toBeNull();
    expect(
      findUnsupportedSellerPercentages(
        withSummary(`A mediana dos pares é ${score?.peerMedian}%.`),
        sellerMetrics,
        insights,
      ),
    ).toEqual([`${String(score?.peerMedian)}%`]);
  });

  it('confere também achados, recomendações e limitações', () => {
    const analysis = {
      ...base,
      findings: [{ title: 't', description: 'd', evidence: '77% das notas.' }],
      recommendations: [{ priority: 'high' as const, action: 'a', rationale: '88% de ...' }],
      limitations: ['99% de amostra'],
    };

    expect(findUnsupportedSellerPercentages(analysis, sellerMetrics, insights).sort()).toEqual([
      '77%',
      '88%',
      '99%',
    ]);
  });
});
