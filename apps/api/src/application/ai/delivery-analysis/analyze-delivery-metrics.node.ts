
import type { DeliveryAnalysis } from './delivery-analysis.schema.js';
import type { DeliveryAnalysisStateType } from './delivery-analysis.state.js';

type DeliveryAnalysisChain = {
  invoke(input: {
    metrics: string;
  }): Promise<DeliveryAnalysis>;
};

export function createAnalyzeDeliveryMetricsNode(
  chain: DeliveryAnalysisChain,
) {
  return async function analyzeDeliveryMetrics(
    state: DeliveryAnalysisStateType,
  ) {
    if (!state.metrics) {
      throw new Error(
        'Não existem métricas disponíveis para realizar a análise.',
      );
    }

    const analysis = await chain.invoke({
      metrics: JSON.stringify(state.metrics, null, 2),
    });

    return {
      analysis,
      status: 'completed' as const,
    };
  };
}
