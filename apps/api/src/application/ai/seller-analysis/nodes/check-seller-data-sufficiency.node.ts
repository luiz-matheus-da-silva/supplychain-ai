import { checkSellerDataSufficiency } from '../rules/data-sufficiency.js';
import type { SellerAnalysisStateType } from '../seller-analysis.state.js';

/**
 * Fábrica do nó "check_seller_data_sufficiency".
 *
 * Sem IA e sem I/O: aplica a regra determinística sobre as métricas do State. O veredito
 * guia a aresta condicional (analisar com a IA ou encerrar sem ela).
 */
export function createCheckSellerDataSufficiencyNode() {
  return function checkSellerDataSufficiencyNode(state: SellerAnalysisStateType) {
    if (!state.metrics) {
      throw new Error('Métricas ausentes para verificar suficiência.');
    }

    return { sufficiency: checkSellerDataSufficiency(state.metrics) };
  };
}
