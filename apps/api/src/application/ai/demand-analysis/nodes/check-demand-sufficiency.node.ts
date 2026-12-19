import type { DemandAnalysisStateType } from '../demand-analysis.state.js';
import { checkDemandSufficiency } from '../rules/demand-sufficiency.js';

/**
 * Fábrica do nó "check_demand_sufficiency".
 *
 * Aplica a regra pura de suficiência aos totais dos dois períodos. A decisão de seguir ou não para
 * a IA é determinística e não fica a cargo do modelo.
 */
export function createCheckDemandSufficiencyNode() {
  return function checkDemandSufficiencyNode(state: DemandAnalysisStateType) {
    if (!state.totals) {
      throw new Error('Os totais dos períodos são necessários para verificar a amostra.');
    }

    return { sufficiency: checkDemandSufficiency(state.totals.current, state.totals.comparison) };
  };
}
