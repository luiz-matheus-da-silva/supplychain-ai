import { Annotation } from '@langchain/langgraph';

import type { DemandCategoryRow, DemandMonthRow } from '../../demand/models/demand.types.js';

import type { DemandDataSufficiencyResult } from './rules/demand-sufficiency.js';
import type { DemandVariations, PeriodTotals } from './rules/demand-types.js';
import type { DemandAnalysisRequest } from './schemas/demand-analysis.request.schema.js';
import type { DemandAnalysis } from './schemas/demand-analysis.schema.js';

export type DemandAnalysisStatus =
  | 'pending'
  | 'totals_collected'
  | 'breakdown_collected'
  | 'variations_computed'
  | 'analyzing_variations'
  // Final do caminho sem IA: algum período sem volume e o modelo não foi chamado.
  | 'insufficient_data'
  | 'completed'
  | 'failed';

/** Totais dos dois períodos, na forma que a tela e a suficiência consomem. */
export interface DemandTotals {
  current: PeriodTotals;
  comparison: PeriodTotals;
}

/**
 * State do grafo de análise de demanda.
 *
 * Mesmo formato dos outros grafos: cada campo é um canal com reducer de substituição
 * (`value: (_, next) => next`) e valor inicial em `default`.
 */
export const DemandAnalysisState = Annotation.Root({
  // O que o usuário pediu: os dois períodos e, opcionalmente, a categoria.
  request: Annotation<DemandAnalysisRequest>(),

  // Linhas por mês dos dois períodos (preenchido pelo nó de totais).
  monthRows: Annotation<DemandMonthRow[] | null>({
    value: (_, next) => next,
    default: () => null,
  }),

  // Totais dos dois períodos, em código, a partir das linhas por mês.
  totals: Annotation<DemandTotals | null>({
    value: (_, next) => next,
    default: () => null,
  }),

  // Veredito sobre a amostra (preenchido pelo nó de suficiência). Decide o caminho.
  sufficiency: Annotation<DemandDataSufficiencyResult | null>({
    value: (_, next) => next,
    default: () => null,
  }),

  // Itens por categoria nos dois períodos (nulo com filtro de categoria ou sem amostra).
  categoryRows: Annotation<DemandCategoryRow[] | null>({
    value: (_, next) => next,
    default: () => null,
  }),

  // Variações, ranking, contexto e limitações, todos calculados em código.
  variations: Annotation<DemandVariations | null>({
    value: (_, next) => next,
    default: () => null,
  }),

  // Resultado estruturado da IA (preenchido pelo nó de análise).
  analysis: Annotation<DemandAnalysis | null>({
    value: (_, next) => next,
    default: () => null,
  }),

  status: Annotation<DemandAnalysisStatus>({
    value: (_, next) => next,
    default: () => 'pending',
  }),

  error: Annotation<string | null>({
    value: (_, next) => next,
    default: () => null,
  }),
});

export type DemandAnalysisStateType = typeof DemandAnalysisState.State;
