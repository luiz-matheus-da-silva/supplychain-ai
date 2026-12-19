import type { SellerAnalysis } from '../seller-analysis/schemas/seller-analysis.schema.js';

/**
 * Porta (contrato) da cadeia que gera a análise de um vendedor.
 *
 * O grafo depende desta interface, e não do LangChain/Ollama. A implementação deve lançar
 * `InvalidSellerAnalysisOutputError` quando a saída do modelo não passar no schema, para
 * o nó de análise saber que vale tentar de novo.
 */
export interface SellerAnalysisChain {
  invoke(input: {
    /** Indicadores do vendedor, em JSON. */
    metrics: string;
    /** Comparação, distribuição das notas, nota por prazo e tendência, em JSON compacto. */
    insights: string;
    /** Ressalvas da verificação de suficiência, em texto. */
    limitations: string;
  }): Promise<SellerAnalysis>;
}
