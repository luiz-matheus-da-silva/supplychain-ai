import { OutputParserException } from '@langchain/core/output_parsers';
import type { ChatOllama } from '@langchain/ollama';
import { ZodError } from 'zod';

import { InvalidSellerAnalysisOutputError } from '../../../application/ai/errors.js';
import type { SellerAnalysisChain } from '../../../application/ai/ports/seller-analysis-chain.port.js';
import { SellerAnalysisSchema } from '../../../application/ai/seller-analysis/schemas/seller-analysis.schema.js';
import { sellerAnalysisPrompt } from '../prompts/seller-analysis.prompt.js';

/**
 * Monta a cadeia "prompt -> modelo -> saída estruturada" e a expõe pela porta
 * `SellerAnalysisChain`.
 *
 * Falhas de saída (JSON fora do schema) viram `InvalidSellerAnalysisOutputError`, que o nó
 * de análise sabe retentar. Qualquer outro erro (modelo fora do ar, rede) passa intacto.
 */
export function createSellerAnalysisChain(model: ChatOllama): SellerAnalysisChain {
  const runnable = sellerAnalysisPrompt.pipe(model.withStructuredOutput(SellerAnalysisSchema));

  return {
    async invoke(input) {
      try {
        return await runnable.invoke(input);
      } catch (error) {
        if (error instanceof OutputParserException || error instanceof ZodError) {
          throw new InvalidSellerAnalysisOutputError(error.message, { cause: error });
        }

        throw error;
      }
    },
  };
}
