import type { SellerListItem } from '../../../sellers/models/seller.types.js';
import type {
  DataSufficiencyResult,
  DataSufficiencyStatus,
} from '../../delivery-analysis/rules/data-sufficiency.js';

export type SellerDataSufficiencyStatus = DataSufficiencyStatus;
export type SellerDataSufficiencyResult = DataSufficiencyResult;

/**
 * Limiares de negócio (cortes práticos, não cálculos estatísticos).
 *
 * Não reaproveitamos os 385 pedidos do grafo de entregas: aquele número estima uma taxa
 * do período inteiro. Um vendedor típico do Olist tem poucos pedidos, então exigir 385
 * tornaria quase todos "limitados".
 */

/** Abaixo disto o vendedor não tem volume para nenhuma conclusão: a IA não é chamada. */
export const MIN_ORDERS_TO_ANALYZE = 10;

/** Abaixo disto a análise acontece, mas com a ressalva de volume pequeno. */
export const RECOMMENDED_ORDERS = 30;

/** Pedidos com datas válidas necessários para a taxa de atraso ser confiável. */
export const MIN_ELIGIBLE_ORDERS_FOR_LATE_RATE = 30;

/** Avaliações necessárias para a nota média ser confiável. */
export const MIN_REVIEWS_FOR_AVERAGE = 10;

/**
 * Decide se os indicadores do vendedor bastam para a IA analisar.
 *
 * Função pura e determinística: a decisão não fica a cargo do LLM. Ausência de dado
 * (`null`, zero avaliações) nunca é tratada como zero: vira uma ressalva explícita.
 */
export function checkSellerDataSufficiency(metrics: SellerListItem): SellerDataSufficiencyResult {
  const orders = metrics.totalOrders;

  // 1º: sem volume mínimo não há o que analisar.
  if (orders < MIN_ORDERS_TO_ANALYZE) {
    const reason =
      orders === 0
        ? 'Nenhum pedido do vendedor no período.'
        : `Apenas ${orders} pedidos no período (mínimo: ${MIN_ORDERS_TO_ANALYZE}).`;

    return { status: 'insufficient', isSufficient: false, reasons: [reason] };
  }

  // 2º: dá para analisar, mas com ressalvas.
  const reasons: string[] = [];

  if (orders < RECOMMENDED_ORDERS) {
    reasons.push(`Volume de ${orders} pedidos; o recomendado é ${RECOMMENDED_ORDERS}.`);
  }

  if (metrics.eligibleDeliveredOrders === 0 || metrics.lateDeliveryRate === null) {
    reasons.push('Taxa de atraso indisponível: nenhum pedido entregue com datas válidas.');
  } else if (metrics.eligibleDeliveredOrders < MIN_ELIGIBLE_ORDERS_FOR_LATE_RATE) {
    reasons.push(
      `Taxa de atraso calculada sobre ${metrics.eligibleDeliveredOrders} pedidos ` +
        `(recomendado: ${MIN_ELIGIBLE_ORDERS_FOR_LATE_RATE}).`,
    );
  }

  if (metrics.reviewCount === 0 || metrics.averageReviewScore === null) {
    reasons.push('Nota média indisponível: nenhuma avaliação associada aos pedidos.');
  } else if (metrics.reviewCount < MIN_REVIEWS_FOR_AVERAGE) {
    reasons.push(
      `Nota média calculada sobre ${metrics.reviewCount} avaliações ` +
        `(recomendado: ${MIN_REVIEWS_FOR_AVERAGE}).`,
    );
  }

  return reasons.length > 0
    ? { status: 'limited', isSufficient: false, reasons }
    : { status: 'sufficient', isSufficient: true, reasons };
}
