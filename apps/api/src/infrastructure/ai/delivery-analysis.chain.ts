import type { ChatOllama } from '@langchain/ollama';

import { deliveryAnalysisPrompt } from '../../application/ai/delivery-analysis/delivery-analysis.prompt.js';
import { DeliveryAnalysisSchema } from '../../application/ai/delivery-analysis/delivery-analysis.schema.js';

export function createDeliveryAnalysisChain(model: ChatOllama) {
  const structuredModel = model.withStructuredOutput(
    DeliveryAnalysisSchema,
  );

  return deliveryAnalysisPrompt.pipe(structuredModel);
}