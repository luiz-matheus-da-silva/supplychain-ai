import type { ChatOllama } from '@langchain/ollama';

import { DeliveryAnalysisSchema } from '../../../application/ai/delivery-analysis/schemas/delivery-analysis.schema.js';
import { deliveryAnalysisPrompt } from '../prompts/delivery-analysis.prompt.js';

/**
 * Monta a cadeia "prompt -> modelo -> saída estruturada".
 *
 * `withStructuredOutput` pede ao modelo uma resposta no formato do schema Zod.
 * O operador `.pipe` encadeia as etapas: o prompt gera as mensagens,
 * o modelo responde, e a saída já chega validada como `DeliveryAnalysis`.
 */
export function createDeliveryAnalysisChain(model: ChatOllama) {
  const structuredModel = model.withStructuredOutput(DeliveryAnalysisSchema);

  return deliveryAnalysisPrompt.pipe(structuredModel);
}
