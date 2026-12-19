import type { SellerListItem } from '../../sellers/models/seller.types.js';
import { AiAnalysisFailedError } from '../errors.js';
import type { SellerDataSufficiencyResult } from '../seller-analysis/rules/data-sufficiency.js';
import type { SellerAnalysisRequest } from '../seller-analysis/schemas/seller-analysis.request.schema.js';
import type { SellerAnalysis } from '../seller-analysis/schemas/seller-analysis.schema.js';
import type { createSellerAnalysisGraph } from '../seller-analysis/seller-analysis.graph.js';

/** O que o chamador (ex.: a rota HTTP) recebe ao final da análise. */
export interface SellerAnalysisReport {
  metrics: SellerListItem;
  /** Veredito sobre a amostra. Quando `limited`, leia a análise com as ressalvas. */
  sufficiency: SellerDataSufficiencyResult;
  /** `null` quando o volume foi insuficiente: o modelo não foi chamado. */
  analysis: SellerAnalysis | null;
}

/** Contrato do caso de uso: a rota depende dele, e não do LangGraph. */
export interface SellerAnalysisRunner {
  execute(request: SellerAnalysisRequest): Promise<SellerAnalysisReport>;
}

export type SellerAnalysisGraph = ReturnType<typeof createSellerAnalysisGraph>;

/** Executa o grafo e traduz o State interno (com `status`/`error`) para um resultado simples. */
export class RunSellerAnalysis implements SellerAnalysisRunner {
  constructor(private readonly graph: SellerAnalysisGraph) {}

  async execute(request: SellerAnalysisRequest): Promise<SellerAnalysisReport> {
    const state = await this.graph.invoke({ request });

    if (!state.metrics || !state.sufficiency) {
      throw new Error('O workflow terminou sem produzir métricas e suficiência.');
    }

    // Caminho sem IA: volume insuficiente é um resultado válido, não um erro.
    if (state.status === 'insufficient_data') {
      return { metrics: state.metrics, sufficiency: state.sufficiency, analysis: null };
    }

    // Falha do modelo (indisponível, saída inválida após retentativas): erro de disponibilidade.
    if (state.status === 'failed') {
      throw new AiAnalysisFailedError(state.error ?? 'O modelo não produziu resultado.');
    }

    if (!state.analysis) {
      throw new Error('O workflow terminou sem produzir a análise.');
    }

    return { metrics: state.metrics, sufficiency: state.sufficiency, analysis: state.analysis };
  }
}
