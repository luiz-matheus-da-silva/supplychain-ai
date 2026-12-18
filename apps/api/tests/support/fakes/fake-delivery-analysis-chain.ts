import { vi } from 'vitest';

import type { DeliveryAnalysisChain } from '#src/application/ai/ports/delivery-analysis-chain.port.js';
import type { DeliveryAnalysis } from '#src/application/ai/delivery-analysis/schemas/delivery-analysis.schema.js';

/**
 * Cadeia falsa: não chama o Ollama, só devolve uma análise pronta.
 * `satisfies` garante, em tempo de compilação, que o objeto cumpre a porta.
 */
export function createFakeDeliveryAnalysisChain(analysis: DeliveryAnalysis) {
  const invoke = vi.fn<DeliveryAnalysisChain['invoke']>();
  invoke.mockResolvedValue(analysis);

  return { chain: { invoke } satisfies DeliveryAnalysisChain, invoke };
}
