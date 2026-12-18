
import { Annotation } from '@langchain/langgraph';

import type {
  AnalyticsDateFilter,
  DeliveryMetrics,
} from '../../analytics/models/analytics.types.js';

import type { DeliveryAnalysis } from './delivery-analysis.schema.js';

export type DeliveryAnalysisStatus =
  | 'pending'
  | 'collecting_metrics'
  | 'metrics_collected'
  | 'analyzing_metrics'
  | 'completed'
  | 'failed';

export const DeliveryAnalysisState = Annotation.Root({
  // Dados recebidos para executar a análise.
  request: Annotation<AnalyticsDateFilter>(),

  // Indicadores calculados pelo repositório.
  metrics: Annotation<DeliveryMetrics | null>({
    value: (_, next) => next,
    default: () => null,
  }),

  // Resultado estruturado produzido pela IA.
  analysis: Annotation<DeliveryAnalysis | null>({
    value: (_, next) => next,
    default: () => null,
  }),

  // Controle da execução do workflow.
  status: Annotation<DeliveryAnalysisStatus>({
    value: (_, next) => next,
    default: () => 'pending',
  }),

  // Erro ocorrido durante o processamento.
  error: Annotation<string | null>({
    value: (_, next) => next,
    default: () => null,
  }),
});

export type DeliveryAnalysisStateType =
  typeof DeliveryAnalysisState.State;
