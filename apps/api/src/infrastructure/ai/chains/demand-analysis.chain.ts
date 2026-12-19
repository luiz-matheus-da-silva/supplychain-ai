import { OutputParserException } from '@langchain/core/output_parsers';
import type { ChatOllama } from '@langchain/ollama';
import { ZodError } from 'zod';

import { DemandAnalysisSchema } from '../../../application/ai/demand-analysis/schemas/demand-analysis.schema.js';
import { InvalidDemandAnalysisOutputError } from '../../../application/ai/errors.js';
import type { DemandAnalysisChain } from '../../../application/ai/ports/demand-analysis-chain.port.js';
import { demandAnalysisPrompt } from '../prompts/demand-analysis.prompt.js';

/**
 * Monta a cadeia "prompt -> modelo -> saída estruturada" e a expõe pela porta
 * `DemandAnalysisChain`.
 *
 * Falhas de saída (JSON fora do schema) viram `InvalidDemandAnalysisOutputError`, que o nó de
 * análise sabe retentar. Qualquer outro erro (modelo fora do ar, rede) passa intacto.
 */
export function createDemandAnalysisChain(model: ChatOllama): DemandAnalysisChain {
  const runnable = demandAnalysisPrompt.pipe(model.withStructuredOutput(DemandAnalysisSchema));

  return {
    async invoke(input) {
      try {
        return await runnable.invoke(input);
      } catch (error) {
        if (error instanceof OutputParserException || error instanceof ZodError) {
          throw new InvalidDemandAnalysisOutputError(error.message, { cause: error });
        }

        throw error;
      }
    },
  };
}
