import type { ChatOllama } from '@langchain/ollama';
import type { ChatPromptValueInterface } from '@langchain/core/prompt_values';
import { OutputParserException } from '@langchain/core/output_parsers';
import { RunnableLambda } from '@langchain/core/runnables';
import { describe, expect, it, vi } from 'vitest';

import { InvalidSellerAnalysisOutputError } from '#src/application/ai/errors.js';
import { SellerAnalysisSchema } from '#src/application/ai/seller-analysis/schemas/seller-analysis.schema.js';
import { createSellerAnalysisChain } from '#src/infrastructure/ai/chains/seller-analysis.chain.js';

import { sellerAnalysis } from '../../../support/fixtures/seller-analysis.fixtures.js';

// Troca o modelo por um Runnable simples: testa a montagem da cadeia, não o LLM.
function createFakeModel(behavior: (prompt: ChatPromptValueInterface) => Promise<unknown>) {
  const receivedPrompts: ChatPromptValueInterface[] = [];

  const structuredModel = RunnableLambda.from(async (prompt: ChatPromptValueInterface) => {
    receivedPrompts.push(prompt);
    return behavior(prompt);
  });

  const withStructuredOutput = vi.fn().mockReturnValue(structuredModel);
  const model = { withStructuredOutput } as unknown as ChatOllama;

  return { model, withStructuredOutput, receivedPrompts };
}

const input = {
  metrics: '{"totalOrders": 120}',
  insights: '{"benchmark":{"lateDeliveryRate":null}}',
  limitations: '- Volume de 20 pedidos',
};

describe('createSellerAnalysisChain', () => {
  it('pede ao modelo uma saída estruturada no formato do schema', () => {
    const { model, withStructuredOutput } = createFakeModel(async () => sellerAnalysis);

    createSellerAnalysisChain(model);

    expect(withStructuredOutput).toHaveBeenCalledWith(SellerAnalysisSchema);
  });

  it('preenche o prompt com indicadores e ressalvas e devolve a análise do modelo', async () => {
    const { model, receivedPrompts } = createFakeModel(async () => sellerAnalysis);

    const result = await createSellerAnalysisChain(model).invoke(input);

    expect(result).toEqual(sellerAnalysis);

    const messages = receivedPrompts[0]?.toChatMessages() ?? [];
    expect(messages.map((message) => message.getType())).toEqual(['system', 'human']);
    expect(messages[1]?.content).toContain(input.metrics);
    expect(messages[1]?.content).toContain(input.insights);
    expect(messages[1]?.content).toContain(input.limitations);
    expect(messages[1]?.content).not.toContain('{insights}');
    expect(messages[1]?.content).not.toContain('{metrics}');
    expect(messages[1]?.content).not.toContain('{limitations}');
  });

  it('traduz saída fora do schema para InvalidSellerAnalysisOutputError', async () => {
    const { model } = createFakeModel(async () => {
      throw new OutputParserException('JSON inválido');
    });

    await expect(createSellerAnalysisChain(model).invoke(input)).rejects.toBeInstanceOf(
      InvalidSellerAnalysisOutputError,
    );
  });

  it('deixa passar erros que não são de saída inválida (ex.: modelo indisponível)', async () => {
    const { model } = createFakeModel(async () => {
      throw new Error('connect ECONNREFUSED');
    });

    await expect(createSellerAnalysisChain(model).invoke(input)).rejects.toThrow('ECONNREFUSED');
  });
});
