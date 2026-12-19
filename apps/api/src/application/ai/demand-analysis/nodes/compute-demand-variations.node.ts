import type { DemandAnalysisStateType } from '../demand-analysis.state.js';
import { buildDemandVariations } from '../rules/demand-variations.js';

/**
 * Fábrica do nó "compute_demand_variations".
 *
 * Responsabilidade única: TODO o cálculo da análise (variações, ranking, participação, contexto e
 * limitações). É código puro: sem banco, sem IA. Fica num nó próprio, e não dentro da coleta nem
 * da análise, para o Studio mostrar o que foi calculado antes de o modelo ser chamado.
 */
export function createComputeDemandVariationsNode() {
  return function computeDemandVariations(state: DemandAnalysisStateType) {
    if (!state.monthRows) {
      throw new Error('As linhas por mês são necessárias para calcular as variações.');
    }

    const { current, comparison } = state.request;

    return {
      variations: buildDemandVariations(
        { current, comparison },
        state.monthRows,
        state.categoryRows,
      ),
      status: 'variations_computed' as const,
    };
  };
}
