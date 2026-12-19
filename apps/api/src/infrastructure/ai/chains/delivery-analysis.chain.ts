import { OutputParserException } from '@langchain/core/output_parsers';
import type { ChatOllama } from '@langchain/ollama';
import { ZodError } from 'zod';

import { InvalidDeliveryAnalysisOutputError } from '../../../application/ai/errors.js';
import type { DeliveryAnalysisChain } from '../../../application/ai/ports/delivery-analysis-chain.port.js';
import { DeliveryAnalysisSchema } from '../../../application/ai/delivery-analysis/schemas/delivery-analysis.schema.js';
import { deliveryAnalysisPrompt } from '../prompts/delivery-analysis.prompt.js';

/**
 * Monta a cadeia "prompt -> modelo -> saída estruturada" e a expõe pela porta
 * `DeliveryAnalysisChain`.
 *
 * `withStructuredOutput` pede ao modelo uma resposta no formato do schema Zod. Falhas de
 * saída (JSON fora do schema) viram `InvalidDeliveryAnalysisOutputError`, que o nó de análise
 * sabe retentar. Qualquer outro erro (modelo fora do ar, rede) passa intacto.
 */
export function createDeliveryAnalysisChain(model: ChatOllama): DeliveryAnalysisChain {
  const runnable = deliveryAnalysisPrompt.pipe(model.withStructuredOutput(DeliveryAnalysisSchema));

  return {
    async invoke(input) {
      try {
        return await runnable.invoke(input);
      } catch (error) {
        if (error instanceof OutputParserException || error instanceof ZodError) {
          throw new InvalidDeliveryAnalysisOutputError(error.message, { cause: error });
        }

        throw error;
      }
    },
  };
}
