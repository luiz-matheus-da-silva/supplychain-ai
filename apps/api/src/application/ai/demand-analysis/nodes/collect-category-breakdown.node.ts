import type { DemandInsightsRepository } from '../../../demand/ports/demand-insights.repository.js';
import type { DemandAnalysisStateType } from '../demand-analysis.state.js';

/**
 * Fábrica do nó "collect_category_breakdown".
 *
 * Responsabilidade única: buscar os itens por categoria nos dois períodos, em UMA consulta. Não
 * calcula variação nem ranking (isso é do nó `compute_demand_variations`).
 *
 * Só roda quando a amostra não é insuficiente e a análise não é de uma categoria só: nos outros
 * casos a aresta condicional pula este nó, e a consulta não é paga.
 */
export function createCollectCategoryBreakdownNode(repository: DemandInsightsRepository) {
  return async function collectCategoryBreakdown(state: DemandAnalysisStateType) {
    const { current, comparison } = state.request;

    return {
      categoryRows: await repository.getCategoryRows({ current, comparison }),
      status: 'breakdown_collected' as const,
    };
  };
}
