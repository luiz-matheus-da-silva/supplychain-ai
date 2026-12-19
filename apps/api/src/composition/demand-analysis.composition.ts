import { createDemandAnalysisGraph } from '../application/ai/demand-analysis/demand-analysis.graph.js';
import {
  type DemandAnalysisGraph,
  type DemandAnalysisRunner,
  RunDemandAnalysis,
} from '../application/ai/use-cases/run-demand-analysis.js';
import type { DemandInsightsRepository } from '../application/demand/ports/demand-insights.repository.js';

import { createDemandAnalysisChain } from '../infrastructure/ai/chains/demand-analysis.chain.js';
import { createOllamaClient } from '../infrastructure/ai/ollama.client.js';
import { PostgresDemandInsightsRepository } from '../infrastructure/demand/repositories/postgres-demand-insights.repository.js';

/**
 * RAIZ DE COMPOSIÇÃO do workflow de análise de demanda (mesmo papel das de entregas e vendedor).
 *
 * Devolve o GRAFO COMPILADO, usado pelo caso de uso (endpoint HTTP) e pelo LangGraph Studio.
 */
export function createDemandAnalysisWorkflow(
  demandRepository: DemandInsightsRepository = new PostgresDemandInsightsRepository(),
): DemandAnalysisGraph {
  // Lança AiServiceNotConfiguredError sem OLLAMA_MODEL.
  const model = createOllamaClient();
  const chain = createDemandAnalysisChain(model);

  return createDemandAnalysisGraph({ demandRepository, chain });
}

export function createDemandAnalysisRunner(
  demandRepository: DemandInsightsRepository = new PostgresDemandInsightsRepository(),
): DemandAnalysisRunner {
  return new RunDemandAnalysis(
    createDemandAnalysisWorkflow(demandRepository),
    demandRepository,
    // Detalhe técnico da falha só no log; a resposta HTTP leva uma mensagem controlada.
    (detail) => console.warn('[ai] demand-analysis degradada:', detail),
  );
}

/**
 * Versão preguiçosa: só monta o workflow na primeira chamada. Assim, uma API sem Ollama
 * configurado ainda sobe; apenas o endpoint de IA falha, com erro claro.
 */
export function createLazyDemandAnalysisRunner(
  demandRepository?: DemandInsightsRepository,
): () => DemandAnalysisRunner {
  let runner: DemandAnalysisRunner | undefined;

  return () => {
    runner ??= createDemandAnalysisRunner(demandRepository);
    return runner;
  };
}
