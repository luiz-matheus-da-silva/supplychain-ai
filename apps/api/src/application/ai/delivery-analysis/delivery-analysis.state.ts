import { Annotation } from '@langchain/langgraph';

import type { AnalyticsDateFilter } from '../../analytics/models/analytics.types.js';

import type { DataSufficiencyResult } from './rules/data-sufficiency.js';
import type { DeliveryBreakdowns } from './rules/delivery-breakdown.js';
import type { DeliveryAnalysisMetrics } from './rules/delivery-analysis.metrics.js';
import type { DeliveryAnalysis } from './schemas/delivery-analysis.schema.js';

export type DeliveryAnalysisStatus =
  | 'pending'
  | 'collecting_metrics'
  | 'metrics_collected'
  | 'breakdowns_collected'
  | 'analyzing_metrics'
  // Final do caminho sem IA: a amostra era insuficiente e o modelo não foi chamado.
  | 'insufficient_data'
  | 'completed'
  | 'failed';

/**
 * O State é a "memória compartilhada" do grafo.
 *
 * Cada campo é um canal. Um nó lê o canal inteiro e devolve apenas
 * os campos que quer alterar.
 *
 * - `Annotation<T>()` sem opções: o campo é obrigatório na entrada (`request`).
 * - `default: () => null`: valor inicial quando o campo não foi informado.
 * - `value: (_, next) => next`: reducer. Define como o novo valor substitui
 *   o antigo. Aqui a substituição é direta; em outros casos poderia ser
 *   uma soma ou uma concatenação de listas.
 */
export const DeliveryAnalysisState = Annotation.Root({
  // Dados recebidos para executar a análise (o que o usuário pediu).
  request: Annotation<AnalyticsDateFilter>(),

  // Veredito sobre a amostra (preenchido pelo nó de verificação de suficiência).
  // Decide se o grafo chama a IA ou termina antes.
  sufficiency: Annotation<DataSufficiencyResult | null>({
    value: (_, next) => next,
    default: () => null,
  }),

  // Indicadores do repositório + percentuais derivados calculados em código
  // (preenchido pelo nó de coleta).
  metrics: Annotation<DeliveryAnalysisMetrics | null>({
    value: (_, next) => next,
    default: () => null,
  }),

  // Recortes geográficos (UF do cliente e rota), calculados em código. Ficam `null` no caminho
  // sem IA, porque a amostra insuficiente nem chega a consultá-los.
  breakdowns: Annotation<DeliveryBreakdowns | null>({
    value: (_, next) => next,
    default: () => null,
  }),

  // Resultado estruturado produzido pela IA (preenchido pelo nó de análise).
  analysis: Annotation<DeliveryAnalysis | null>({
    value: (_, next) => next,
    default: () => null,
  }),

  // Em qual etapa do workflow estamos.
  status: Annotation<DeliveryAnalysisStatus>({
    value: (_, next) => next,
    default: () => 'pending',
  }),

  // Mensagem de erro, caso alguma etapa falhe.
  error: Annotation<string | null>({
    value: (_, next) => next,
    default: () => null,
  }),
});

// Tipo derivado do próprio State: usamos nos nós para tipar `state`.
export type DeliveryAnalysisStateType = typeof DeliveryAnalysisState.State;
