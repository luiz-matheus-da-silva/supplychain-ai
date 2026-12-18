import type { AnalyticsDateFilter } from '../../analytics/models/analytics.types.js';
import type { createDeliveryAnalysisGraph } from '../delivery-analysis/delivery-analysis.graph.js';
import type { DeliveryAnalysisMetrics } from '../delivery-analysis/rules/delivery-analysis.metrics.js';
import type { DeliveryAnalysis } from '../delivery-analysis/schemas/delivery-analysis.schema.js';

/** O que o chamador (ex.: a rota HTTP) recebe ao final da análise. */
export interface DeliveryAnalysisReport {
  metrics: DeliveryAnalysisMetrics;
  analysis: DeliveryAnalysis;
}

/**
 * Contrato do caso de uso. A rota HTTP depende desta interface, e não do
 * LangGraph: assim ela pode ser testada com um objeto falso.
 */
export interface DeliveryAnalysisRunner {
  execute(filters?: AnalyticsDateFilter): Promise<DeliveryAnalysisReport>;
}

// Tipo do grafo compilado, derivado da própria fábrica (sem duplicar tipos).
export type DeliveryAnalysisGraph = ReturnType<typeof createDeliveryAnalysisGraph>;

/**
 * Caso de uso: executa o grafo de análise de entregas.
 *
 * Ele traduz o "State" interno do LangGraph (que tem campos de controle como
 * `status` e `error`) para um resultado simples para quem o chama.
 */
export class RunDeliveryAnalysis implements DeliveryAnalysisRunner {
  constructor(private readonly graph: DeliveryAnalysisGraph) {}

  async execute(filters: AnalyticsDateFilter = {}): Promise<DeliveryAnalysisReport> {
    // `invoke` roda START -> collect -> analyze -> END e devolve o State final.
    const state = await this.graph.invoke({ request: filters });

    // O TypeScript sabe que `metrics` e `analysis` podem ser null (valor inicial).
    // Se o grafo terminou sem preenchê-los, algo está errado: falhamos explicitamente.
    if (!state.metrics || !state.analysis) {
      throw new Error('O workflow terminou sem produzir métricas e análise.');
    }

    return { metrics: state.metrics, analysis: state.analysis };
  }
}
