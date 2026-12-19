import { describe, expect, it } from 'vitest';

import {
  checkSellerDataSufficiency,
  MIN_ORDERS_TO_ANALYZE,
  RECOMMENDED_ORDERS,
} from '#src/application/ai/seller-analysis/rules/data-sufficiency.js';

import { sellerMetrics } from '../../../../../support/fixtures/seller-analysis.fixtures.js';

describe('checkSellerDataSufficiency', () => {
  it('é suficiente quando volume, taxa de atraso e avaliações têm amostra', () => {
    expect(checkSellerDataSufficiency(sellerMetrics)).toEqual({
      status: 'sufficient',
      isSufficient: true,
      reasons: [],
    });
  });

  it('é insuficiente sem nenhum pedido', () => {
    const result = checkSellerDataSufficiency({ ...sellerMetrics, totalOrders: 0 });

    expect(result.status).toBe('insufficient');
    expect(result.reasons).toEqual(['Nenhum pedido do vendedor no período.']);
  });

  it('é insuficiente logo abaixo do mínimo e passa a ser limitada no mínimo', () => {
    const below = checkSellerDataSufficiency({
      ...sellerMetrics,
      totalOrders: MIN_ORDERS_TO_ANALYZE - 1,
    });
    const atMinimum = checkSellerDataSufficiency({
      ...sellerMetrics,
      totalOrders: MIN_ORDERS_TO_ANALYZE,
    });

    expect(below.status).toBe('insufficient');
    expect(atMinimum.status).toBe('limited');
  });

  it('é limitada abaixo do volume recomendado e suficiente a partir dele', () => {
    const below = checkSellerDataSufficiency({
      ...sellerMetrics,
      totalOrders: RECOMMENDED_ORDERS - 1,
    });
    const atRecommended = checkSellerDataSufficiency({
      ...sellerMetrics,
      totalOrders: RECOMMENDED_ORDERS,
    });

    expect(below.status).toBe('limited');
    expect(below.reasons[0]).toContain('recomendado');
    expect(atRecommended.status).toBe('sufficient');
  });

  it('não trata ausência de taxa de atraso como 0%: limita e explica', () => {
    const result = checkSellerDataSufficiency({
      ...sellerMetrics,
      eligibleDeliveredOrders: 0,
      lateDeliveredOrders: 0,
      lateDeliveryRate: null,
    });

    expect(result.status).toBe('limited');
    expect(result.reasons).toEqual([
      'Taxa de atraso indisponível: nenhum pedido entregue com datas válidas.',
    ]);
  });

  it('limita quando a taxa de atraso se baseia em poucos pedidos elegíveis', () => {
    const result = checkSellerDataSufficiency({ ...sellerMetrics, eligibleDeliveredOrders: 12 });

    expect(result.status).toBe('limited');
    expect(result.reasons[0]).toContain('12 pedidos');
  });

  it('não trata ausência de avaliações como nota zero: limita e explica', () => {
    const result = checkSellerDataSufficiency({
      ...sellerMetrics,
      averageReviewScore: null,
      reviewCount: 0,
    });

    expect(result.status).toBe('limited');
    expect(result.reasons).toEqual([
      'Nota média indisponível: nenhuma avaliação associada aos pedidos.',
    ]);
  });

  it('acumula todas as ressalvas aplicáveis', () => {
    const result = checkSellerDataSufficiency({
      ...sellerMetrics,
      totalOrders: 15,
      eligibleDeliveredOrders: 5,
      reviewCount: 3,
    });

    expect(result.status).toBe('limited');
    expect(result.reasons).toHaveLength(3);
  });
});
