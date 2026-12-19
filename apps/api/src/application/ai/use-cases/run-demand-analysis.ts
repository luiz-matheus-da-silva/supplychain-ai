import type { DemandInsightsRepository } from '../../demand/ports/demand-insights.repository.js';
import {
  AI_INTERPRETATION_NOT_COMPLETED,
  type AnalysisDegradation,
  type DegradedLogger,
} from '../degraded.js';
import type { DemandTotals } from '../demand-analysis/demand-analysis.state.js';
import type { createDemandAnalysisGraph } from '../demand-analysis/demand-analysis.graph.js';
import type { DemandDataSufficiencyResult } from '../demand-analysis/rules/demand-sufficiency.js';
import type { DemandVariations } from '../demand-analysis/rules/demand-types.js';
import type { DemandAnalysisRequest } from '../demand-analysis/schemas/demand-analysis.request.schema.js';
import type { DemandAnalysis } from '../demand-analysis/schemas/demand-analysis.schema.js';
import { DemandCategoryNotFoundError } from '../errors.js';

/** O que o chamador (ex.: a rota HTTP) recebe ao final da análise. */
export interface DemandAnalysisReport {
  /** Categoria analisada, ou `null` quando a análise cobre todas. */
  category: string | null;
  /** Totais dos dois períodos. Sempre presentes: mostram o volume mesmo quando a amostra falha. */
  totals: DemandTotals;
  /**
   * Variações, ranking de categorias, série e contexto, calculados em código. `null` quando algum
   * período não tem volume (nada é calculado sobre base vazia); mantido quando a IA degrada.
   */
  variations: DemandVariations | null;
  /** Veredito sobre a amostra. Quando `limited`, leia a análise com as ressalvas. */
  sufficiency: DemandDataSufficiencyResult;
  /** `null` quando o volume foi insuficiente: o modelo não foi chamado. */
  analysis: DemandAnalysis | null;
  /** Preenchido quando o modelo falhou: `analysis` é `null`, mas os números são válidos. */
  degraded: AnalysisDegradation | null;
}

/** Contrato do caso de uso: a rota depende dele, e não do LangGraph. */
export interface DemandAnalysisRunner {
  execute(request: DemandAnalysisRequest): Promise<DemandAnalysisReport>;
}

export type DemandAnalysisGraph = ReturnType<typeof createDemandAnalysisGraph>;

/**
 * Executa o grafo e traduz o State interno (com `status`/`error`) para um resultado simples.
 *
 * A categoria é conferida ANTES do grafo: categoria inexistente é erro do cliente (404), e não uma
 * "análise vazia". Por isso o caso de uso depende só de `categoryExists` (Interface Segregation).
 */
export class RunDemandAnalysis implements DemandAnalysisRunner {
  constructor(
    private readonly graph: DemandAnalysisGraph,
    private readonly categories: Pick<DemandInsightsRepository, 'categoryExists'>,
    private readonly onDegraded: DegradedLogger = () => {},
  ) {}

  async execute(request: DemandAnalysisRequest): Promise<DemandAnalysisReport> {
    if (request.category && !(await this.categories.categoryExists(request.category))) {
      throw new DemandCategoryNotFoundError(request.category);
    }

    const state = await this.graph.invoke({ request });

    if (!state.totals || !state.sufficiency) {
      throw new Error('O workflow terminou sem produzir totais e suficiência.');
    }

    const base = {
      category: request.category ?? null,
      totals: state.totals,
      sufficiency: state.sufficiency,
    };

    // Caminho sem IA: volume insuficiente é um resultado válido, não um erro.
    if (state.status === 'insufficient_data') {
      return { ...base, variations: null, analysis: null, degraded: null };
    }

    // Falha do modelo (indisponível, saída inválida após as tentativas): resultado degradado.
    // Devolvemos os números já calculados, sem inventar análise. O detalhe vai só para o log.
    if (state.status === 'failed') {
      this.onDegraded(state.error ?? 'O modelo não produziu resultado.');

      return {
        ...base,
        variations: state.variations,
        analysis: null,
        degraded: AI_INTERPRETATION_NOT_COMPLETED,
      };
    }

    if (!state.analysis) {
      throw new Error('O workflow terminou sem produzir a análise.');
    }

    return { ...base, variations: state.variations, analysis: state.analysis, degraded: null };
  }
}
