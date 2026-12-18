import type { AnalyticsRepository } from '../../../analytics/ports/analytics.repository.js';
import type { DeliveryAnalysisStateType } from '../delivery-analysis.state.js';

/**
 * Fábrica do nó "collect_delivery_metrics".
 *
 * Um nó do LangGraph é apenas uma função: recebe o State atual e devolve
 * um objeto parcial com os campos que devem ser atualizados.
 *
 * A dependência (o repositório) é injetada pela fábrica, então o nó
 * não sabe se os dados vêm do PostgreSQL ou de um teste em memória.
 */
export function createCollectDeliveryMetricsNode(analyticsRepository: AnalyticsRepository) {
  return async function collectDeliveryMetrics(state: DeliveryAnalysisStateType) {
    // Consulta as métricas usando o período pedido no State.
    const metrics = await analyticsRepository.getDeliveryMetrics(state.request);

    // Retorno parcial: o LangGraph mescla estes campos no State.
    // `as const` mantém o literal 'metrics_collected' para o tipo do status.
    return {
      metrics,
      status: 'metrics_collected' as const,
    };
  };
}
