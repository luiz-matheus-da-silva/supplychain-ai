import type { DeliveryBreakdownsRepository } from '../../../analytics/ports/delivery-breakdowns.repository.js';
import type { DeliveryAnalysisStateType } from '../delivery-analysis.state.js';
import { buildDeliveryBreakdowns } from '../rules/delivery-breakdown.js';

/**
 * Fábrica do nó "collect_delivery_breakdowns".
 *
 * Responsabilidade única: buscar os grupos geográficos e resumi-los em código (amostra
 * mínima, taxas, diferença para a média nacional, ordenação). Nenhuma IA aqui.
 *
 * Só roda quando a amostra nacional não é insuficiente (a aresta condicional manda o caminho
 * sem IA direto ao relatório), então esse caminho não paga a consulta extra.
 *
 * Um erro do banco sobe como na coleta nacional: banco indisponível é erro controlado da
 * aplicação, não "amostra insuficiente".
 */
export function createCollectDeliveryBreakdownsNode(repository: DeliveryBreakdownsRepository) {
  return async function collectDeliveryBreakdowns(state: DeliveryAnalysisStateType) {
    // Guarda defensiva: este nó depende do nó de coleta nacional ter preenchido `metrics`.
    if (!state.metrics) {
      throw new Error('As métricas nacionais são necessárias para montar os recortes.');
    }

    const rows = await repository.getDeliveryGroups(state.request);

    return {
      breakdowns: buildDeliveryBreakdowns(rows, state.metrics),
      status: 'breakdowns_collected' as const,
    };
  };
}
