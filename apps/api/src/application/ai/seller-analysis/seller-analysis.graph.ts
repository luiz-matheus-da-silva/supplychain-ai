import { END, START, StateGraph } from '@langchain/langgraph';

import type { SellersRepository } from '../../sellers/ports/sellers.repository.js';
import type { SellerAnalysisChain } from '../ports/seller-analysis-chain.port.js';

import { createAnalyzeSellerMetricsNode } from './nodes/analyze-seller-metrics.node.js';
import { createCheckSellerDataSufficiencyNode } from './nodes/check-seller-data-sufficiency.node.js';
import { createCollectSellerMetricsNode } from './nodes/collect-seller-metrics.node.js';
import { createInsufficientSellerDataReportNode } from './nodes/insufficient-seller-data-report.node.js';
import { SellerAnalysisState, type SellerAnalysisStateType } from './seller-analysis.state.js';

export interface SellerAnalysisGraphDependencies {
  sellersRepository: SellersRepository;
  chain: SellerAnalysisChain;
}

/**
 * Roteador da aresta condicional. Só `insufficient` desvia o fluxo: `limited` ainda é
 * analisado pela IA, com as ressalvas de `sufficiency.reasons`.
 */
export function routeBySellerSufficiency(
  state: SellerAnalysisStateType,
): 'analyze' | 'insufficient' {
  return state.sufficiency?.status === 'insufficient' ? 'insufficient' : 'analyze';
}

/**
 * Monta e compila o grafo de análise de vendedor.
 *
 *   START -> collect_seller_metrics -> check_seller_data_sufficiency --(condicional)--+
 *
 *     suficiente ou limitada -> analyze_seller_metrics -> END
 *     insuficiente           -> insufficient_seller_data_report -> END  (sem chamar a IA)
 */
export function createSellerAnalysisGraph({
  sellersRepository,
  chain,
}: SellerAnalysisGraphDependencies) {
  return new StateGraph(SellerAnalysisState)
    .addNode('collect_seller_metrics', createCollectSellerMetricsNode(sellersRepository))
    .addNode('check_seller_data_sufficiency', createCheckSellerDataSufficiencyNode())
    .addNode('analyze_seller_metrics', createAnalyzeSellerMetricsNode(chain))
    .addNode('insufficient_seller_data_report', createInsufficientSellerDataReportNode())
    .addEdge(START, 'collect_seller_metrics')
    .addEdge('collect_seller_metrics', 'check_seller_data_sufficiency')
    .addConditionalEdges('check_seller_data_sufficiency', routeBySellerSufficiency, {
      analyze: 'analyze_seller_metrics',
      insufficient: 'insufficient_seller_data_report',
    })
    .addEdge('analyze_seller_metrics', END)
    .addEdge('insufficient_seller_data_report', END)
    .compile();
}
