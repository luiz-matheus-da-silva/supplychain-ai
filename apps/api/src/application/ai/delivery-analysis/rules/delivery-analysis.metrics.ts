import type { DeliveryMetrics } from '../../../analytics/models/analytics.types.js';

/**
 * Métricas entregues ao modelo de IA.
 *
 * São as métricas do repositório MAIS os percentuais derivados que a aplicação
 * calcula em código. A regra do projeto é: o LLM interpreta números prontos,
 * ele não faz contas (ver docs/especificacao, seção 8.5).
 */
export interface DeliveryAnalysisMetrics extends DeliveryMetrics {
  /**
   * Percentual de pedidos entregues dentro do prazo (0 a 100, duas casas).
   * É `null` quando não há pedidos entregues: sem amostra, o percentual não existe
   * (e não deve ser confundido com 0%).
   */
  onTimeDeliveryRate: number | null;
}

/**
 * Calcula o percentual de entregas no prazo.
 *
 * Usa as mesmas quantidades que o PostgreSQL já devolveu, então o resultado é
 * consistente com `lateDeliveryRate` (os dois somam 100 quando há amostra).
 */
export function calculateOnTimeDeliveryRate(
  metrics: Pick<DeliveryMetrics, 'totalDeliveredOrders' | 'onTimeDeliveredOrders'>,
): number | null {
  if (metrics.totalDeliveredOrders === 0) {
    return null;
  }

  const ratio = metrics.onTimeDeliveredOrders / metrics.totalDeliveredOrders;

  // Arredonda para 2 casas decimais, como o SQL faz com `lateDeliveryRate`.
  return Math.round(ratio * 10_000) / 100;
}

/** Acrescenta às métricas do repositório os percentuais calculados em código. */
export function buildDeliveryAnalysisMetrics(metrics: DeliveryMetrics): DeliveryAnalysisMetrics {
  return {
    ...metrics,
    onTimeDeliveryRate: calculateOnTimeDeliveryRate(metrics),
  };
}
