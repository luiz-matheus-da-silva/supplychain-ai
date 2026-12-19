import type { AnalyticsDateFilter } from '../../analytics/models/analytics.types.js';
import {
  AI_INTERPRETATION_NOT_COMPLETED,
  type AnalysisDegradation,
  type DegradedLogger,
} from '../degraded.js';
import type { createDeliveryAnalysisGraph } from '../delivery-analysis/delivery-analysis.graph.js';
import type { DataSufficiencyResult } from '../delivery-analysis/rules/data-sufficiency.js';
import type { DeliveryBreakdowns } from '../delivery-analysis/rules/delivery-breakdown.js';
import type { DeliveryAnalysisMetrics } from '../delivery-analysis/rules/delivery-analysis.metrics.js';
import type { DeliveryAnalysis } from '../delivery-analysis/schemas/delivery-analysis.schema.js';

/** O que o chamador (ex.: a rota HTTP) recebe ao final da análise. */
export interface DeliveryAnalysisReport {
  metrics: DeliveryAnalysisMetrics;
  /**
   * Onde os atrasos se concentram (UF do cliente e rota), calculado em código. `null` só no
   * caminho de amostra insuficiente. Continua presente quando a IA degrada: a parte útil é
   * determinística e não depende do modelo.
   */
  breakdowns: DeliveryBreakdowns | null;
  /** Veredito sobre a amostra. Quando `limited`, a análise deve ser lida com ressalvas. */
  sufficiency: DataSufficiencyResult;
  /**
   * `null` quando a amostra foi insuficiente: o modelo não foi chamado e não há
   * diagnóstico. Os motivos estão em `sufficiency.reasons`.
   */
  analysis: DeliveryAnalysis | null;
  /**
   * Preenchido quando o modelo falhou (indisponível ou saída inválida): `analysis` é `null`,
   * mas `metrics` e `sufficiency` continuam válidas. `null` nos demais casos.
   */
  degraded: AnalysisDegradation | null;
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
  constructor(
    private readonly graph: DeliveryAnalysisGraph,
    private readonly onDegraded: DegradedLogger = () => {},
  ) {}

  async execute(filters: AnalyticsDateFilter = {}): Promise<DeliveryAnalysisReport> {
    // `invoke` roda o grafo até o END e devolve o State final. Há dois finais possíveis:
    // com análise da IA, ou sem ela quando a amostra é insuficiente.
    const state = await this.graph.invoke({ request: filters });

    // O TypeScript sabe que estes campos podem ser null (valor inicial).
    // Se o grafo terminou sem preenchê-los, algo está errado: falhamos explicitamente.
    if (!state.metrics || !state.sufficiency) {
      throw new Error('O workflow terminou sem produzir métricas e análise.');
    }

    // Caminho sem IA: amostra insuficiente é um resultado válido, não um erro.
    if (state.status === 'insufficient_data') {
      return {
        metrics: state.metrics,
        breakdowns: null,
        sufficiency: state.sufficiency,
        analysis: null,
        degraded: null,
      };
    }

    // Falha do modelo (indisponível, saída inválida após as tentativas): resultado degradado.
    // Devolvemos as métricas já calculadas, sem inventar análise. O detalhe vai só para o log.
    if (state.status === 'failed') {
      this.onDegraded(state.error ?? 'O modelo não produziu resultado.');

      return {
        metrics: state.metrics,
        breakdowns: state.breakdowns,
        sufficiency: state.sufficiency,
        analysis: null,
        degraded: AI_INTERPRETATION_NOT_COMPLETED,
      };
    }

    if (!state.analysis || !state.breakdowns) {
      throw new Error('O workflow terminou sem produzir métricas e análise.');
    }

    return {
      metrics: state.metrics,
      breakdowns: state.breakdowns,
      sufficiency: state.sufficiency,
      analysis: state.analysis,
      degraded: null,
    };
  }
}
