import { END, START, StateGraph } from '@langchain/langgraph';

import type { AnalyticsRepository } from '../../analytics/ports/analytics.repository.js';
import type { DeliveryAnalysisChain } from '../ports/delivery-analysis-chain.port.js';

import { createCollectDeliveryMetricsNode } from './nodes/collect-delivery-metrics.node.js';
import { createAnalyzeDeliveryMetricsNode } from './nodes/analyze-delivery-metrics.node.js';
import { DeliveryAnalysisState } from './delivery-analysis.state.js';

export interface DeliveryAnalysisGraphDependencies {
  analyticsRepository: AnalyticsRepository;
  chain: DeliveryAnalysisChain;
}

/**
 * Monta e compila o grafo de análise de entregas.
 *
 * Passo a passo (ver docs/langgraph/README.md para o tutorial completo):
 *   1. Criamos os nós, já com suas dependências injetadas.
 *   2. Criamos um StateGraph usando o schema do State.
 *   3. Registramos os nós com `addNode`.
 *   4. Ligamos os nós com `addEdge` (START -> nó 1 -> nó 2 -> END).
 *   5. `compile()` valida o grafo e devolve um objeto executável (`invoke`).
 */
export function createDeliveryAnalysisGraph({
  analyticsRepository,
  chain,
}: DeliveryAnalysisGraphDependencies) {
  const collectDeliveryMetrics = createCollectDeliveryMetricsNode(analyticsRepository);
  const analyzeDeliveryMetrics = createAnalyzeDeliveryMetricsNode(chain);

  return new StateGraph(DeliveryAnalysisState)
    .addNode('collect_delivery_metrics', collectDeliveryMetrics)
    .addNode('analyze_delivery_metrics', analyzeDeliveryMetrics)
    .addEdge(START, 'collect_delivery_metrics')
    .addEdge('collect_delivery_metrics', 'analyze_delivery_metrics')
    .addEdge('analyze_delivery_metrics', END)
    .compile();
}
