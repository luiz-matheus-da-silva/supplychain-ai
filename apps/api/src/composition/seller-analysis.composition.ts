import { createSellerAnalysisGraph } from '../application/ai/seller-analysis/seller-analysis.graph.js';
import {
  RunSellerAnalysis,
  type SellerAnalysisGraph,
  type SellerAnalysisRunner,
} from '../application/ai/use-cases/run-seller-analysis.js';
import type { SellerInsightsRepository } from '../application/sellers/ports/seller-insights.repository.js';
import type { SellersRepository } from '../application/sellers/ports/sellers.repository.js';

import { createSellerAnalysisChain } from '../infrastructure/ai/chains/seller-analysis.chain.js';
import { createOllamaClient } from '../infrastructure/ai/ollama.client.js';
import { PostgresSellerInsightsRepository } from '../infrastructure/sellers/repositories/postgres-seller-insights.repository.js';
import { PostgresSellersRepository } from '../infrastructure/sellers/repositories/postgres-sellers.repository.js';

/**
 * RAIZ DE COMPOSIÇÃO do workflow de análise de vendedor (mesmo papel da de entregas).
 *
 * Devolve o GRAFO COMPILADO, usado pelo caso de uso (endpoint HTTP) e pelo LangGraph Studio.
 */
export function createSellerAnalysisWorkflow(
  sellersRepository: SellersRepository = new PostgresSellersRepository(),
  sellerInsightsRepository: SellerInsightsRepository = new PostgresSellerInsightsRepository(),
): SellerAnalysisGraph {
  // Lança AiServiceNotConfiguredError sem OLLAMA_MODEL.
  const model = createOllamaClient();
  const chain = createSellerAnalysisChain(model);

  return createSellerAnalysisGraph({ sellersRepository, sellerInsightsRepository, chain });
}

export function createSellerAnalysisRunner(
  sellersRepository?: SellersRepository,
  sellerInsightsRepository?: SellerInsightsRepository,
): SellerAnalysisRunner {
  return new RunSellerAnalysis(
    createSellerAnalysisWorkflow(sellersRepository, sellerInsightsRepository),
    // Detalhe técnico da falha só no log; a resposta HTTP leva uma mensagem controlada.
    (detail) => console.warn('[ai] seller-analysis degradada:', detail),
  );
}

/**
 * Versão preguiçosa: só monta o workflow na primeira chamada. Assim, uma API sem Ollama
 * configurado ainda sobe; apenas o endpoint de IA falha, com erro claro.
 */
export function createLazySellerAnalysisRunner(
  sellersRepository?: SellersRepository,
  sellerInsightsRepository?: SellerInsightsRepository,
): () => SellerAnalysisRunner {
  let runner: SellerAnalysisRunner | undefined;

  return () => {
    runner ??= createSellerAnalysisRunner(sellersRepository, sellerInsightsRepository);
    return runner;
  };
}
