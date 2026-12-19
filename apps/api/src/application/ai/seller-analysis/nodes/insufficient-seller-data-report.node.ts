import type { SellerAnalysisStateType } from '../seller-analysis.state.js';

/**
 * Fábrica do nó "insufficient_seller_data_report" (caminho sem IA).
 *
 * Só marca o status final: os motivos já estão em `state.sufficiency.reasons`. Não inventa
 * `analysis` nem um `performanceLevel` neutro.
 */
export function createInsufficientSellerDataReportNode() {
  return function insufficientSellerDataReportNode(_state: SellerAnalysisStateType) {
    return { status: 'insufficient_data' as const };
  };
}
