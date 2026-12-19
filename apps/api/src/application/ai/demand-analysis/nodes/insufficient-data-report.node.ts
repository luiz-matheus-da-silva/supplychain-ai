import type { DemandAnalysisStateType } from '../demand-analysis.state.js';

/**
 * Fábrica do nó "insufficient_demand_data_report" (caminho sem IA).
 *
 * Só marca o status final: os motivos já estão em `state.sufficiency.reasons`. Não inventa
 * `analysis` nem calcula variação sobre uma base sem volume.
 */
export function createInsufficientDemandDataReportNode() {
  return function insufficientDemandDataReportNode(_state: DemandAnalysisStateType) {
    return { status: 'insufficient_data' as const };
  };
}
