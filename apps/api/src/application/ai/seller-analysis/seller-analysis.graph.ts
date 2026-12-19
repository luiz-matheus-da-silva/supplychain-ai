import { END, START, StateGraph } from '@langchain/langgraph';

import type { SellerInsightsRepository } from '../../sellers/ports/seller-insights.repository.js';
import type { SellersRepository } from '../../sellers/ports/sellers.repository.js';
import type { SellerAnalysisChain } from '../ports/seller-analysis-chain.port.js';

import { createAnalyzeSellerMetricsNode } from './nodes/analyze-seller-metrics.node.js';
import { createCheckSellerDataSufficiencyNode } from './nodes/check-seller-data-sufficiency.node.js';
import { createCollectSellerInsightsNode } from './nodes/collect-seller-insights.node.js';
import { createCollectSellerMetricsNode } from './nodes/collect-seller-metrics.node.js';
import { createInsufficientSellerDataReportNode } from './nodes/insufficient-seller-data-report.node.js';
import { SellerAnalysisState, type SellerAnalysisStateType } from './seller-analysis.state.js';

export interface SellerAnalysisGraphDependencies {
  sellersRepository: SellersRepository;
  sellerInsightsRepository: SellerInsightsRepository;
  chain: SellerAnalysisChain;
}

/**
 * Roteador da aresta condicional. Só `insufficient` desvia o fluxo: `limited` ainda é
 * analisado pela IA, com as ressalvas de `sufficiency.reasons`. A chave `continue` (e não
 * `analyze`) porque o próximo nó são os insights, e não a análise.
 */
export function routeBySellerSufficiency(
  state: SellerAnalysisStateType,
): 'continue' | 'insufficient' {
  return state.sufficiency?.status === 'insufficient' ? 'insufficient' : 'continue';
}

/**
 * Monta e compila o grafo de análise de vendedor.
 *
 *   START -> collect_seller_metrics -> check_seller_data_sufficiency --(condicional)--+
 *
 *     suficiente ou limitada -> collect_seller_insights -> analyze_seller_metrics -> END
 *     insuficiente           -> insufficient_seller_data_report -> END  (sem chamar a IA)
 */
export function createSellerAnalysisGraph({
  sellersRepository,
  sellerInsightsRepository,
  chain,
}: SellerAnalysisGraphDependencies) {
  return new StateGraph(SellerAnalysisState)
    .addNode('collect_seller_metrics', createCollectSellerMetricsNode(sellersRepository))
    .addNode('check_seller_data_sufficiency', createCheckSellerDataSufficiencyNode())
    .addNode('collect_seller_insights', createCollectSellerInsightsNode(sellerInsightsRepository))
    .addNode('analyze_seller_metrics', createAnalyzeSellerMetricsNode(chain))
    .addNode('insufficient_seller_data_report', createInsufficientSellerDataReportNode())
    .addEdge(START, 'collect_seller_metrics')
    .addEdge('collect_seller_metrics', 'check_seller_data_sufficiency')
    .addConditionalEdges('check_seller_data_sufficiency', routeBySellerSufficiency, {
      continue: 'collect_seller_insights',
      insufficient: 'insufficient_seller_data_report',
    })
    .addEdge('collect_seller_insights', 'analyze_seller_metrics')
    .addEdge('analyze_seller_metrics', END)
    .addEdge('insufficient_seller_data_report', END)
    .compile();
}
