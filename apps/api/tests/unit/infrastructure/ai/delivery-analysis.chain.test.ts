import type { ChatOllama } from '@langchain/ollama';
import type { ChatPromptValueInterface } from '@langchain/core/prompt_values';
import { RunnableLambda } from '@langchain/core/runnables';
import { describe, expect, it, vi } from 'vitest';

import { DeliveryAnalysisSchema } from '#src/application/ai/delivery-analysis/schemas/delivery-analysis.schema.js';
import { createDeliveryAnalysisChain } from '#src/infrastructure/ai/chains/delivery-analysis.chain.js';

import {
  deliveryAnalysis,
  deliveryMetrics,
} from '../../../support/fixtures/delivery-analysis.fixtures.js';

/**
 * Simula o "retorno do LangChain" sem chamar o Ollama.
 *
 * A cadeia real faz `model.withStructuredOutput(schema)` e liga o resultado ao
 * prompt com `.pipe`. Aqui trocamos o modelo por um objeto que tem só esse
 * método e devolve um Runnable simples. Assim testamos a montagem da cadeia
 * (prompt -> modelo -> saída), e não o modelo de linguagem.
 */
function createFakeModel() {
  // Guarda o que o "modelo" recebeu do prompt, para inspecionarmos depois.
  const receivedPrompts: ChatPromptValueInterface[] = [];

  const structuredModel = RunnableLambda.from(async (prompt: ChatPromptValueInterface) => {
    receivedPrompts.push(prompt);
    return deliveryAnalysis;
  });

  const withStructuredOutput = vi.fn().mockReturnValue(structuredModel);

  // `as unknown as` é aceitável em testes: o objeto só precisa se comportar
  // como o ChatOllama no trecho que a cadeia usa.
  const model = { withStructuredOutput } as unknown as ChatOllama;

  return { model, withStructuredOutput, receivedPrompts };
}

describe('createDeliveryAnalysisChain', () => {
  it('pede ao modelo uma saída estruturada no formato do schema', () => {
    const { model, withStructuredOutput } = createFakeModel();

    createDeliveryAnalysisChain(model);

    expect(withStructuredOutput).toHaveBeenCalledWith(DeliveryAnalysisSchema);
  });

  it('preenche o prompt com as métricas e devolve a análise do modelo', async () => {
    const { model, receivedPrompts } = createFakeModel();
    const chain = createDeliveryAnalysisChain(model);
    const metrics = JSON.stringify(deliveryMetrics, null, 2);

    const result = await chain.invoke({ metrics });

    // A saída do "modelo" atravessa a cadeia intacta.
    expect(result).toEqual(deliveryAnalysis);

    // O modelo recebeu duas mensagens: system (regras) e human (dados)...
    const messages = receivedPrompts[0]?.toChatMessages() ?? [];
    expect(messages.map((message) => message.getType())).toEqual(['system', 'human']);

    // ...e a variável {metrics} foi substituída pelo JSON das métricas.
    expect(messages[1]?.content).toContain(metrics);
    expect(messages[1]?.content).not.toContain('{metrics}');
  });
});
