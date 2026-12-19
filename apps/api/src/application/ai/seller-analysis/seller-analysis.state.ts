import { Annotation } from '@langchain/langgraph';

import type { SellerListItem } from '../../sellers/models/seller.types.js';

import type { SellerDataSufficiencyResult } from './rules/data-sufficiency.js';
import type { SellerInsights } from './rules/seller-insights.js';
import type { SellerAnalysisRequest } from './schemas/seller-analysis.request.schema.js';
import type { SellerAnalysis } from './schemas/seller-analysis.schema.js';

export type SellerAnalysisStatus =
  | 'pending'
  | 'metrics_collected'
  | 'insights_collected'
  | 'analyzing_metrics'
  // Final do caminho sem IA: poucos pedidos e o modelo não foi chamado.
  | 'insufficient_data'
  | 'completed'
  | 'failed';

/**
 * State do grafo de análise de vendedor.
 *
 * Mesmo formato do grafo de entregas: cada campo é um canal com reducer de
 * substituição (`value: (_, next) => next`) e valor inicial em `default`.
 */
export const SellerAnalysisState = Annotation.Root({
  // O que o usuário pediu: vendedor e período.
  request: Annotation<SellerAnalysisRequest>(),

  // Indicadores do vendedor, vindos do repositório (preenchido pelo nó de coleta).
  metrics: Annotation<SellerListItem | null>({
    value: (_, next) => next,
    default: () => null,
  }),

  // Veredito sobre a amostra (preenchido pelo nó de suficiência). Decide o caminho.
  sufficiency: Annotation<SellerDataSufficiencyResult | null>({
    value: (_, next) => next,
    default: () => null,
  }),

  // Comparação com os outros vendedores, distribuição das notas, nota por prazo e tendência.
  // Calculados em código (preenchido pelo nó de insights; fica nulo no caminho sem IA).
  insights: Annotation<SellerInsights | null>({
    value: (_, next) => next,
    default: () => null,
  }),

  // Resultado estruturado da IA (preenchido pelo nó de análise).
  analysis: Annotation<SellerAnalysis | null>({
    value: (_, next) => next,
    default: () => null,
  }),

  status: Annotation<SellerAnalysisStatus>({
    value: (_, next) => next,
    default: () => 'pending',
  }),

  error: Annotation<string | null>({
    value: (_, next) => next,
    default: () => null,
  }),
});

export type SellerAnalysisStateType = typeof SellerAnalysisState.State;
