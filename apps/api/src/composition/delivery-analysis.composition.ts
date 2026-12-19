import type { DeliveryBreakdownsRepository } from '../application/analytics/ports/delivery-breakdowns.repository.js';
import type { AnalyticsRepository } from '../application/analytics/ports/analytics.repository.js';
import { createDeliveryAnalysisGraph } from '../application/ai/delivery-analysis/delivery-analysis.graph.js';
import {
  RunDeliveryAnalysis,
  type DeliveryAnalysisGraph,
  type DeliveryAnalysisRunner,
} from '../application/ai/use-cases/run-delivery-analysis.js';

import { PostgresAnalyticsRepository } from '../infrastructure/analytics/repositories/postgres-analytics.repository.js';
import { PostgresDeliveryBreakdownsRepository } from '../infrastructure/analytics/repositories/postgres-delivery-breakdowns.repository.js';
import { createDeliveryAnalysisChain } from '../infrastructure/ai/chains/delivery-analysis.chain.js';
import { createOllamaClient } from '../infrastructure/ai/ollama.client.js';

/**
 * RAIZ DE COMPOSIÇÃO do workflow de análise de entregas.
 *
 * É o único lugar que conhece as implementações concretas e as liga:
 *
 *   PostgresAnalyticsRepository ──────────┐
 *   PostgresDeliveryBreakdownsRepository ─┼─► createDeliveryAnalysisGraph ─► grafo compilado
 *   Ollama ─► chain LangChain ────────────┘
 *
 * O resto do código depende apenas de interfaces (portas).
 *
 * Devolve o GRAFO COMPILADO. Ele é usado em dois lugares:
 *   - pelo caso de uso `RunDeliveryAnalysis` (endpoint HTTP);
 *   - pelo LangGraph Studio (ver `src/studio/delivery-analysis.studio.ts`).
 */
export function createDeliveryAnalysisWorkflow(
  analyticsRepository: AnalyticsRepository = new PostgresAnalyticsRepository(),
  deliveryBreakdownsRepository: DeliveryBreakdownsRepository = new PostgresDeliveryBreakdownsRepository(),
): DeliveryAnalysisGraph {
  // 1. Cliente do modelo local. Lança AiServiceNotConfiguredError sem OLLAMA_MODEL.
  const model = createOllamaClient();

  // 2. Cadeia LangChain: prompt -> modelo -> saída estruturada.
  const chain = createDeliveryAnalysisChain(model);

  // 3. Grafo LangGraph, recebendo as dependências por injeção.
  return createDeliveryAnalysisGraph({ analyticsRepository, deliveryBreakdownsRepository, chain });
}

/** Monta o caso de uso que a camada HTTP chama (grafo + tradução do resultado). */
export function createDeliveryAnalysisRunner(
  analyticsRepository?: AnalyticsRepository,
  deliveryBreakdownsRepository?: DeliveryBreakdownsRepository,
): DeliveryAnalysisRunner {
  return new RunDeliveryAnalysis(
    createDeliveryAnalysisWorkflow(analyticsRepository, deliveryBreakdownsRepository),
    // Detalhe técnico da falha só no log; a resposta HTTP leva uma mensagem controlada.
    (detail) => console.warn('[ai] delivery-analysis degradada:', detail),
  );
}

/**
 * Versão "preguiçosa" (lazy): só monta o workflow na primeira chamada e reaproveita
 * depois (singleton).
 *
 * Por que isso importa: se montássemos tudo na inicialização, uma API sem Ollama
 * configurado nem subiria. Assim, só o endpoint de IA falha, e com erro claro.
 */
export function createLazyDeliveryAnalysisRunner(
  analyticsRepository?: AnalyticsRepository,
  deliveryBreakdownsRepository?: DeliveryBreakdownsRepository,
): () => DeliveryAnalysisRunner {
  let runner: DeliveryAnalysisRunner | undefined;

  return () => {
    runner ??= createDeliveryAnalysisRunner(analyticsRepository, deliveryBreakdownsRepository);
    return runner;
  };
}
