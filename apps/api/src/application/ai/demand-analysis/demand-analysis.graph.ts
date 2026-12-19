import { END, START, StateGraph } from '@langchain/langgraph';

import type { DemandInsightsRepository } from '../../demand/ports/demand-insights.repository.js';
import type { DemandAnalysisChain } from '../ports/demand-analysis-chain.port.js';

import { DemandAnalysisState, type DemandAnalysisStateType } from './demand-analysis.state.js';
import { createAnalyzeDemandVariationsNode } from './nodes/analyze-demand-variations.node.js';
import { createCheckDemandSufficiencyNode } from './nodes/check-demand-sufficiency.node.js';
import { createCollectCategoryBreakdownNode } from './nodes/collect-category-breakdown.node.js';
import { createCollectDemandTotalsNode } from './nodes/collect-demand-totals.node.js';
import { createComputeDemandVariationsNode } from './nodes/compute-demand-variations.node.js';
import { createInsufficientDemandDataReportNode } from './nodes/insufficient-data-report.node.js';

export interface DemandAnalysisGraphDependencies {
  demandRepository: DemandInsightsRepository;
  chain: DemandAnalysisChain;
}

/**
 * Roteador da aresta condicional depois da verificação de suficiência. Três destinos:
 *
 * - `insufficient`: algum período sem volume; termina sem IA e sem a consulta por categoria.
 * - `compute`: análise de UMA categoria; não há ranking dentro dela, então pula a coleta por
 *   categoria.
 * - `breakdown`: caminho completo, com o ranking de categorias.
 *
 * `limited` (cobertura de dados incompleta) ainda é analisado: a ressalva viaja com os dados.
 */
export function routeAfterDemandSufficiency(
  state: DemandAnalysisStateType,
): 'insufficient' | 'breakdown' | 'compute' {
  if (state.sufficiency?.status === 'insufficient') return 'insufficient';

  return state.request.category ? 'compute' : 'breakdown';
}

/**
 * Monta e compila o grafo de análise de demanda.
 *
 *   START -> collect_demand_totals -> check_demand_sufficiency --(condicional)--+
 *
 *     insuficiente          -> insufficient_demand_data_report -> END  (sem chamar a IA)
 *     com categoria         -> compute_demand_variations ------+
 *     sem categoria         -> collect_category_breakdown -----+-> compute_demand_variations
 *                                                                   -> analyze_demand_variations -> END
 */
export function createDemandAnalysisGraph({
  demandRepository,
  chain,
}: DemandAnalysisGraphDependencies) {
  return new StateGraph(DemandAnalysisState)
    .addNode('collect_demand_totals', createCollectDemandTotalsNode(demandRepository))
    .addNode('check_demand_sufficiency', createCheckDemandSufficiencyNode())
    .addNode('collect_category_breakdown', createCollectCategoryBreakdownNode(demandRepository))
    .addNode('compute_demand_variations', createComputeDemandVariationsNode())
    .addNode('analyze_demand_variations', createAnalyzeDemandVariationsNode(chain))
    .addNode('insufficient_demand_data_report', createInsufficientDemandDataReportNode())
    .addEdge(START, 'collect_demand_totals')
    .addEdge('collect_demand_totals', 'check_demand_sufficiency')
    .addConditionalEdges('check_demand_sufficiency', routeAfterDemandSufficiency, {
      insufficient: 'insufficient_demand_data_report',
      breakdown: 'collect_category_breakdown',
      compute: 'compute_demand_variations',
    })
    .addEdge('collect_category_breakdown', 'compute_demand_variations')
    .addEdge('compute_demand_variations', 'analyze_demand_variations')
    .addEdge('analyze_demand_variations', END)
    .addEdge('insufficient_demand_data_report', END)
    .compile();
}
