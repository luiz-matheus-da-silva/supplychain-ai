import type { ChatOllama } from '@langchain/ollama';
import type { ChatPromptValueInterface } from '@langchain/core/prompt_values';
import { OutputParserException } from '@langchain/core/output_parsers';
import { RunnableLambda } from '@langchain/core/runnables';
import { describe, expect, it, vi } from 'vitest';

import { InvalidDeliveryAnalysisOutputError } from '#src/application/ai/errors.js';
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
function createFakeModel(behavior: () => Promise<unknown> = async () => deliveryAnalysis) {
  // Guarda o que o "modelo" recebeu do prompt, para inspecionarmos depois.
  const receivedPrompts: ChatPromptValueInterface[] = [];

  const structuredModel = RunnableLambda.from(async (prompt: ChatPromptValueInterface) => {
    receivedPrompts.push(prompt);
    return behavior();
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

    const limitations = '- Amostra de 100 pedidos; o recomendado é 385.';

    const breakdowns = JSON.stringify({ customerState: { groups: [{ key: 'AL' }] } }, null, 2);

    const result = await chain.invoke({ metrics, breakdowns, limitations });

    // A saída do "modelo" atravessa a cadeia intacta.
    expect(result).toEqual(deliveryAnalysis);

    // O modelo recebeu duas mensagens: system (regras) e human (dados)...
    const messages = receivedPrompts[0]?.toChatMessages() ?? [];
    expect(messages.map((message) => message.getType())).toEqual(['system', 'human']);

    // ...e a variável {metrics} foi substituída pelo JSON das métricas.
    expect(messages[1]?.content).toContain(metrics);
    expect(messages[1]?.content).not.toContain('{metrics}');
    expect(messages[1]?.content).toContain(breakdowns);
    expect(messages[1]?.content).not.toContain('{breakdowns}');
    expect(messages[1]?.content).toContain(limitations);
    expect(messages[1]?.content).not.toContain('{limitations}');
  });

  it('instrui o modelo a falar em concentração de atrasos e nunca em causa', async () => {
    const { model, receivedPrompts } = createFakeModel();

    await createDeliveryAnalysisChain(model).invoke({
      metrics: '{}',
      breakdowns: '{}',
      limitations: '-',
    });

    const system = String(receivedPrompts[0]?.toChatMessages()[0]?.content);
    expect(system).toContain('concentração de atrasos');
    expect(system).toContain('nunca escreva "a causa é"');
    // O modelo não pode alegar falta de dados geográficos: eles são enviados em breakdowns.
    expect(system).toContain('Não diga que faltam informações geográficas');
    expect(system).toContain('shareOfLateOrders');
  });

  it('traduz saída fora do schema para InvalidDeliveryAnalysisOutputError', async () => {
    const { model } = createFakeModel(async () => {
      throw new OutputParserException('JSON inválido');
    });

    await expect(
      createDeliveryAnalysisChain(model).invoke({
        metrics: '{}',
        breakdowns: '{}',
        limitations: '-',
      }),
    ).rejects.toBeInstanceOf(InvalidDeliveryAnalysisOutputError);
  });

  it('deixa passar erros que não são de saída inválida (ex.: modelo indisponível)', async () => {
    const { model } = createFakeModel(async () => {
      throw new Error('connect ECONNREFUSED');
    });

    await expect(
      createDeliveryAnalysisChain(model).invoke({
        metrics: '{}',
        breakdowns: '{}',
        limitations: '-',
      }),
    ).rejects.toThrow('ECONNREFUSED');
  });
});
