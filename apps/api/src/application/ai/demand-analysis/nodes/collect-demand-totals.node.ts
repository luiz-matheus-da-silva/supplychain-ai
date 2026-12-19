import type { DemandInsightsRepository } from '../../../demand/ports/demand-insights.repository.js';
import type { DemandAnalysisStateType } from '../demand-analysis.state.js';
import { buildPeriodTotals } from '../rules/demand-totals.js';

/**
 * Fábrica do nó "collect_demand_totals".
 *
 * Responsabilidade única: buscar as linhas por mês dos dois períodos (uma consulta) e totalizá-las
 * em código. Não decide se a amostra basta (isso é do nó seguinte) e não consulta categorias.
 *
 * Um erro do banco sobe como nos outros grafos: banco indisponível é erro controlado da
 * aplicação, não "amostra insuficiente".
 */
export function createCollectDemandTotalsNode(repository: DemandInsightsRepository) {
  return async function collectDemandTotals(state: DemandAnalysisStateType) {
    const { current, comparison, category } = state.request;

    const monthRows = await repository.getMonthRows({
      periods: { current, comparison },
      ...(category ? { category } : {}),
    });

    const rowsOf = (key: 'current' | 'comparison') => monthRows.filter((row) => row.period === key);

    return {
      monthRows,
      totals: {
        current: buildPeriodTotals(current, rowsOf('current')),
        comparison: buildPeriodTotals(comparison, rowsOf('comparison')),
      },
      status: 'totals_collected' as const,
    };
  };
}
