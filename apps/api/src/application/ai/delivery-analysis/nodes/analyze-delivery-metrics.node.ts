import type { DeliveryAnalysisChain } from '../../ports/delivery-analysis-chain.port.js';
import type { DeliveryAnalysisStateType } from '../delivery-analysis.state.js';

/**
 * Fábrica do nó "analyze_delivery_metrics".
 *
 * Recebe a cadeia pela porta `DeliveryAnalysisChain`, sem conhecer
 * LangChain nem Ollama.
 */
export function createAnalyzeDeliveryMetricsNode(chain: DeliveryAnalysisChain) {
  return async function analyzeDeliveryMetrics(state: DeliveryAnalysisStateType) {
    // Guarda defensiva: este nó depende do nó anterior ter preenchido `metrics`.
    if (!state.metrics) {
      throw new Error('Não existem métricas disponíveis para realizar a análise.');
    }

    // Enviamos as métricas como texto JSON, que é o que o prompt espera.
    const analysis = await chain.invoke({
      metrics: JSON.stringify(state.metrics, null, 2),
    });

    return {
      analysis,
      status: 'completed' as const,
    };
  };
}
