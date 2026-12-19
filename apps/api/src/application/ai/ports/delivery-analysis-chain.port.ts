import type { DeliveryAnalysis } from '../delivery-analysis/schemas/delivery-analysis.schema.js';

/**
 * Porta (contrato) da cadeia que gera a análise de entregas.
 *
 * O grafo depende desta interface, e não da implementação concreta
 * (LangChain + Ollama). Isso é o Princípio da Inversão de Dependência
 * (SOLID, letra D): a camada de aplicação define o que precisa, e a
 * infraestrutura fornece. Em testes, basta um objeto com `invoke`.
 *
 * A implementação deve lançar `InvalidDeliveryAnalysisOutputError` quando a saída do modelo
 * não passar no schema, para o nó de análise saber que vale tentar de novo.
 */
export interface DeliveryAnalysisChain {
  invoke(input: {
    /** Métricas do período, em JSON. */
    metrics: string;
    /** Recortes geográficos (UF do cliente e rota) e suas ressalvas, em JSON. */
    breakdowns: string;
    /** Ressalvas da verificação de suficiência, em texto. */
    limitations: string;
  }): Promise<DeliveryAnalysis>;
}
