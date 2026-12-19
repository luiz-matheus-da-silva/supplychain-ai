import { vi } from 'vitest';

import type { SellerAnalysisChain } from '#src/application/ai/ports/seller-analysis-chain.port.js';
import type { SellerAnalysis } from '#src/application/ai/seller-analysis/schemas/seller-analysis.schema.js';

/** Cadeia falsa: não chama o Ollama, só devolve uma análise pronta. */
export function createFakeSellerAnalysisChain(analysis: SellerAnalysis) {
  const invoke = vi.fn<SellerAnalysisChain['invoke']>();
  invoke.mockResolvedValue(analysis);

  return { chain: { invoke } satisfies SellerAnalysisChain, invoke };
}
