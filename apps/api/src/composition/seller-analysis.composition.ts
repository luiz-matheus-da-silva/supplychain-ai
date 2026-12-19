import { createSellerAnalysisGraph } from '../application/ai/seller-analysis/seller-analysis.graph.js';
import {
  RunSellerAnalysis,
  type SellerAnalysisGraph,
  type SellerAnalysisRunner,
} from '../application/ai/use-cases/run-seller-analysis.js';
import type { SellersRepository } from '../application/sellers/ports/sellers.repository.js';

import { createSellerAnalysisChain } from '../infrastructure/ai/chains/seller-analysis.chain.js';
import { createOllamaClient } from '../infrastructure/ai/ollama.client.js';
import { PostgresSellersRepository } from '../infrastructure/sellers/repositories/postgres-sellers.repository.js';

/**
 * RAIZ DE COMPOSIÇÃO do workflow de análise de vendedor (mesmo papel da de entregas).
 *
 * Devolve o GRAFO COMPILADO, usado pelo caso de uso (endpoint HTTP) e pelo LangGraph Studio.
 */
export function createSellerAnalysisWorkflow(
  sellersRepository: SellersRepository = new PostgresSellersRepository(),
): SellerAnalysisGraph {
  // Lança AiServiceNotConfiguredError sem OLLAMA_MODEL.
  const model = createOllamaClient();
  const chain = createSellerAnalysisChain(model);

  return createSellerAnalysisGraph({ sellersRepository, chain });
}

export function createSellerAnalysisRunner(
  sellersRepository?: SellersRepository,
): SellerAnalysisRunner {
  return new RunSellerAnalysis(
    createSellerAnalysisWorkflow(sellersRepository),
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
): () => SellerAnalysisRunner {
  let runner: SellerAnalysisRunner | undefined;

  return () => {
    runner ??= createSellerAnalysisRunner(sellersRepository);
    return runner;
  };
}
