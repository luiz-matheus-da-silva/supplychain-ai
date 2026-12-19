import type { DemandAnalysis } from '../demand-analysis/schemas/demand-analysis.schema.js';

/**
 * Porta (contrato) da cadeia que gera a análise de demanda.
 *
 * O grafo depende desta interface, e não do LangChain/Ollama. A implementação deve lançar
 * `InvalidDemandAnalysisOutputError` quando a saída do modelo não passar no schema, para o nó de
 * análise saber que vale tentar de novo.
 */
export interface DemandAnalysisChain {
  invoke(input: {
    /** Escopo da análise, em texto: "todas as categorias" ou "a categoria X". */
    scope: string;
    /** Totais, variações, ranking de categorias e contexto, em JSON compacto. */
    variations: string;
    /** Ressalvas determinísticas (suficiência e leitura), em texto. */
    limitations: string;
  }): Promise<DemandAnalysis>;
}
