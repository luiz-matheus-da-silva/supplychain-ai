import type { DeliveryAnalysisStateType } from '../delivery-analysis.state.js';
import { checkDataSufficiency } from '../rules/data-sufficiency.js';

/**
 * Fábrica do nó "check_data_sufficiency".
 *
 * Este nó não usa IA nem I/O: apenas aplica a regra determinística de suficiência
 * sobre as métricas que o nó anterior colocou no State. O resultado guiará a
 * aresta condicional do grafo (analisar com a IA ou encerrar sem ela).
 *
 * Não precisa de dependências, mas mantém a forma de fábrica dos outros nós.
 */
export function createCheckDataSufficiencyNode() {
  return function checkDataSufficiencyNode(state: DeliveryAnalysisStateType) {
    // Guarda defensiva: depende do nó de coleta ter preenchido `metrics`.
    if (!state.metrics) {
      throw new Error('Métricas ausentes para verificar suficiência.');
    }

    // Retorno parcial: o LangGraph mescla `sufficiency` no State.
    return { sufficiency: checkDataSufficiency(state.metrics) };
  };
}
