import type { DeliveryAnalysisStateType } from '../delivery-analysis.state.js';

/**
 * Fábrica do nó "insufficient_data_report" (caminho sem IA).
 *
 * Quando a amostra é insuficiente, o grafo termina aqui em vez de chamar o modelo:
 * isso economiza tempo e evita uma conclusão inventada sobre poucos dados.
 *
 * O nó não gera texto nem `analysis`. Apenas marca o status final; os motivos já
 * estão em `state.sufficiency.reasons` e quem responde ao usuário (o caso de uso
 * e a rota HTTP) os repassa. Assim não inventamos um `riskLevel` neutro.
 */
export function createInsufficientDataReportNode() {
  return function insufficientDataReportNode(_state: DeliveryAnalysisStateType) {
    return { status: 'insufficient_data' as const };
  };
}
