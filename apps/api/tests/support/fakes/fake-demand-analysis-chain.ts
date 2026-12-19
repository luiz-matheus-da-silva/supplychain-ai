import { vi } from 'vitest';

import type { DemandAnalysisChain } from '#src/application/ai/ports/demand-analysis-chain.port.js';
import type { DemandAnalysis } from '#src/application/ai/demand-analysis/schemas/demand-analysis.schema.js';

/** Cadeia falsa: não chama o Ollama, só devolve uma análise pronta. */
export function createFakeDemandAnalysisChain(analysis: DemandAnalysis) {
  const invoke = vi.fn<DemandAnalysisChain['invoke']>();
  invoke.mockResolvedValue(analysis);

  return { chain: { invoke } satisfies DemandAnalysisChain, invoke };
}
