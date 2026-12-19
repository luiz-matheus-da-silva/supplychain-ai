import type { SellerListItem } from '../../sellers/models/seller.types.js';
import {
  AI_INTERPRETATION_NOT_COMPLETED,
  type AnalysisDegradation,
  type DegradedLogger,
} from '../degraded.js';
import type { SellerInsights } from '../seller-analysis/rules/seller-insights.js';
import type { SellerDataSufficiencyResult } from '../seller-analysis/rules/data-sufficiency.js';
import type { SellerAnalysisRequest } from '../seller-analysis/schemas/seller-analysis.request.schema.js';
import type { SellerAnalysis } from '../seller-analysis/schemas/seller-analysis.schema.js';
import type { createSellerAnalysisGraph } from '../seller-analysis/seller-analysis.graph.js';

/** O que o chamador (ex.: a rota HTTP) recebe ao final da análise. */
export interface SellerAnalysisReport {
  metrics: SellerListItem;
  /**
   * Comparação com os outros vendedores, notas e tendência, calculadas em código. `null` quando o
   * volume foi insuficiente (os insights nem são consultados); mantido quando a IA degrada.
   */
  insights: SellerInsights | null;
  /** Veredito sobre a amostra. Quando `limited`, leia a análise com as ressalvas. */
  sufficiency: SellerDataSufficiencyResult;
  /** `null` quando o volume foi insuficiente: o modelo não foi chamado. */
  analysis: SellerAnalysis | null;
  /** Preenchido quando o modelo falhou: `analysis` é `null`, mas os indicadores são válidos. */
  degraded: AnalysisDegradation | null;
}

/** Contrato do caso de uso: a rota depende dele, e não do LangGraph. */
export interface SellerAnalysisRunner {
  execute(request: SellerAnalysisRequest): Promise<SellerAnalysisReport>;
}

export type SellerAnalysisGraph = ReturnType<typeof createSellerAnalysisGraph>;

/** Executa o grafo e traduz o State interno (com `status`/`error`) para um resultado simples. */
export class RunSellerAnalysis implements SellerAnalysisRunner {
  constructor(
    private readonly graph: SellerAnalysisGraph,
    private readonly onDegraded: DegradedLogger = () => {},
  ) {}

  async execute(request: SellerAnalysisRequest): Promise<SellerAnalysisReport> {
    const state = await this.graph.invoke({ request });

    if (!state.metrics || !state.sufficiency) {
      throw new Error('O workflow terminou sem produzir métricas e suficiência.');
    }

    // Caminho sem IA: volume insuficiente é um resultado válido, não um erro.
    if (state.status === 'insufficient_data') {
      return {
        metrics: state.metrics,
        insights: null,
        sufficiency: state.sufficiency,
        analysis: null,
        degraded: null,
      };
    }

    // Falha do modelo (indisponível, saída inválida após as tentativas): resultado degradado.
    // Devolvemos os indicadores já calculados, sem inventar análise. O detalhe vai só para o log.
    if (state.status === 'failed') {
      this.onDegraded(state.error ?? 'O modelo não produziu resultado.');

      return {
        metrics: state.metrics,
        insights: state.insights,
        sufficiency: state.sufficiency,
        analysis: null,
        degraded: AI_INTERPRETATION_NOT_COMPLETED,
      };
    }

    if (!state.analysis) {
      throw new Error('O workflow terminou sem produzir a análise.');
    }

    return {
      metrics: state.metrics,
      insights: state.insights,
      sufficiency: state.sufficiency,
      analysis: state.analysis,
      degraded: null,
    };
  }
}
