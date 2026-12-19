import { END, START, StateGraph } from '@langchain/langgraph';

import type { AnalyticsRepository } from '../../analytics/ports/analytics.repository.js';
import type { DeliveryBreakdownsRepository } from '../../analytics/ports/delivery-breakdowns.repository.js';
import type { DeliveryAnalysisChain } from '../ports/delivery-analysis-chain.port.js';

import { createAnalyzeDeliveryMetricsNode } from './nodes/analyze-delivery-metrics.node.js';
import { createCheckDataSufficiencyNode } from './nodes/check-data-sufficiency.node.js';
import { createCollectDeliveryBreakdownsNode } from './nodes/collect-delivery-breakdowns.node.js';
import { createCollectDeliveryMetricsNode } from './nodes/collect-delivery-metrics.node.js';
import { createInsufficientDataReportNode } from './nodes/insufficient-data-report.node.js';
import {
  DeliveryAnalysisState,
  type DeliveryAnalysisStateType,
} from './delivery-analysis.state.js';

export interface DeliveryAnalysisGraphDependencies {
  analyticsRepository: AnalyticsRepository;
  deliveryBreakdownsRepository: DeliveryBreakdownsRepository;
  chain: DeliveryAnalysisChain;
}

/**
 * Roteador da aresta condicional: decide o próximo nó a partir do State.
 *
 * Só `insufficient` desvia o fluxo. `limited` ainda segue para os recortes e a análise da IA
 * (com as ressalvas registradas em `sufficiency.reasons`).
 *
 * Devolve uma CHAVE, que `addConditionalEdges` traduz para o nome de um nó. A chave é
 * `continue` (e não "analyze") porque o próximo nó são os recortes, não a análise.
 */
export function routeBySufficiency(state: DeliveryAnalysisStateType): 'continue' | 'insufficient' {
  return state.sufficiency?.status === 'insufficient' ? 'insufficient' : 'continue';
}

/**
 * Monta e compila o grafo de análise de entregas.
 *
 *   START -> collect_delivery_metrics -> check_data_sufficiency --(aresta condicional)--+
 *                                                                                       |
 *     suficiente ou limitada -> collect_delivery_breakdowns -> analyze_delivery_metrics -> END
 *     insuficiente           -> insufficient_data_report -> END  (sem recortes e sem IA)
 *
 * Passo a passo (ver docs/langgraph/README.md para o tutorial completo):
 *   1. Criamos os nós, já com suas dependências injetadas.
 *   2. Criamos um StateGraph usando o schema do State.
 *   3. Registramos os nós com `addNode`.
 *   4. Ligamos os nós com `addEdge` e, onde o caminho depende do State, com
 *      `addConditionalEdges`.
 *   5. `compile()` valida o grafo e devolve um objeto executável (`invoke`).
 */
export function createDeliveryAnalysisGraph({
  analyticsRepository,
  deliveryBreakdownsRepository,
  chain,
}: DeliveryAnalysisGraphDependencies) {
  const collectDeliveryMetrics = createCollectDeliveryMetricsNode(analyticsRepository);
  const checkDataSufficiency = createCheckDataSufficiencyNode();
  const collectDeliveryBreakdowns = createCollectDeliveryBreakdownsNode(
    deliveryBreakdownsRepository,
  );
  const analyzeDeliveryMetrics = createAnalyzeDeliveryMetricsNode(chain);
  const insufficientDataReport = createInsufficientDataReportNode();

  return new StateGraph(DeliveryAnalysisState)
    .addNode('collect_delivery_metrics', collectDeliveryMetrics)
    .addNode('check_data_sufficiency', checkDataSufficiency)
    .addNode('collect_delivery_breakdowns', collectDeliveryBreakdowns)
    .addNode('analyze_delivery_metrics', analyzeDeliveryMetrics)
    .addNode('insufficient_data_report', insufficientDataReport)
    .addEdge(START, 'collect_delivery_metrics')
    .addEdge('collect_delivery_metrics', 'check_data_sufficiency')
    .addConditionalEdges('check_data_sufficiency', routeBySufficiency, {
      continue: 'collect_delivery_breakdowns',
      insufficient: 'insufficient_data_report',
    })
    .addEdge('collect_delivery_breakdowns', 'analyze_delivery_metrics')
    .addEdge('analyze_delivery_metrics', END)
    .addEdge('insufficient_data_report', END)
    .compile();
}
