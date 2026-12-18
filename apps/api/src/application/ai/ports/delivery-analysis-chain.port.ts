import type { DeliveryAnalysis } from '../delivery-analysis/schemas/delivery-analysis.schema.js';

/**
 * Porta (contrato) da cadeia que gera a análise de entregas.
 *
 * O grafo depende desta interface, e não da implementação concreta
 * (LangChain + Ollama). Isso é o Princípio da Inversão de Dependência
 * (SOLID, letra D): a camada de aplicação define o que precisa, e a
 * infraestrutura fornece. Em testes, basta um objeto com `invoke`.
 */
export interface DeliveryAnalysisChain {
  invoke(input: { metrics: string }): Promise<DeliveryAnalysis>;
}
