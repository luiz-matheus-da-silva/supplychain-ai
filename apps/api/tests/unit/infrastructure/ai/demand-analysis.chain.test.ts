import type { ChatOllama } from '@langchain/ollama';
import type { ChatPromptValueInterface } from '@langchain/core/prompt_values';
import { OutputParserException } from '@langchain/core/output_parsers';
import { RunnableLambda } from '@langchain/core/runnables';
import { describe, expect, it, vi } from 'vitest';

import { DemandAnalysisSchema } from '#src/application/ai/demand-analysis/schemas/demand-analysis.schema.js';
import { InvalidDemandAnalysisOutputError } from '#src/application/ai/errors.js';
import { createDemandAnalysisChain } from '#src/infrastructure/ai/chains/demand-analysis.chain.js';

import { demandAnalysis } from '../../../support/fixtures/demand-analysis.fixtures.js';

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
  scope: 'todas as categorias',
  variations: '{"overall":{"direction":"growth"}}',
  limitations: '- Análise histórica descreve o que aconteceu',
};

describe('createDemandAnalysisChain', () => {
  it('pede ao modelo uma saída estruturada no formato do schema', () => {
    const { model, withStructuredOutput } = createFakeModel(async () => demandAnalysis);

    createDemandAnalysisChain(model);

    expect(withStructuredOutput).toHaveBeenCalledWith(DemandAnalysisSchema);
  });

  it('preenche o prompt com escopo, variações e ressalvas e devolve a análise do modelo', async () => {
    const { model, receivedPrompts } = createFakeModel(async () => demandAnalysis);

    const result = await createDemandAnalysisChain(model).invoke(input);

    expect(result).toEqual(demandAnalysis);

    const messages = receivedPrompts[0]?.toChatMessages() ?? [];
    expect(messages.map((message) => message.getType())).toEqual(['system', 'human']);
    expect(messages[1]?.content).toContain(input.scope);
    expect(messages[1]?.content).toContain(input.variations);
    expect(messages[1]?.content).toContain(input.limitations);
    expect(messages[1]?.content).not.toContain('{scope}');
    expect(messages[1]?.content).not.toContain('{variations}');
    expect(messages[1]?.content).not.toContain('{limitations}');
  });

  it('o prompt de sistema proíbe previsão e diz como ler as variações', async () => {
    const { model, receivedPrompts } = createFakeModel(async () => demandAnalysis);

    await createDemandAnalysisChain(model).invoke(input);

    const system = String(receivedPrompts[0]?.toChatMessages()[0]?.content);
    expect(system).toMatch(/DESCREVA O PASSADO/);
    expect(system).toMatch(/nada de previsão/);
    expect(system).toMatch(/sameSeason for false/);
    expect(system).toMatch(/durationMismatch for true/);
    expect(system).toMatch(/changePercent vale null/);
  });

  it('traduz saída fora do schema para InvalidDemandAnalysisOutputError', async () => {
    const { model } = createFakeModel(async () => {
      throw new OutputParserException('JSON inválido');
    });

    await expect(createDemandAnalysisChain(model).invoke(input)).rejects.toBeInstanceOf(
      InvalidDemandAnalysisOutputError,
    );
  });

  it('deixa passar erros que não são de saída inválida (ex.: modelo indisponível)', async () => {
    const { model } = createFakeModel(async () => {
      throw new Error('connect ECONNREFUSED');
    });

    await expect(createDemandAnalysisChain(model).invoke(input)).rejects.toThrow('ECONNREFUSED');
  });
});
