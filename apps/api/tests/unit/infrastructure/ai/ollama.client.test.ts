import { describe, expect, it, vi } from 'vitest';

describe('createOllamaClient', () => {
  it('pede uma janela de contexto maior que o padrão do Ollama e limita a resposta', async () => {
    // O `env` é lido na importação: define o modelo antes de carregar o módulo.
    vi.stubEnv('OLLAMA_MODEL', 'modelo-de-teste');
    vi.resetModules();
    const { createOllamaClient, MODEL_CONTEXT_TOKENS, MAX_RESPONSE_TOKENS } = await import(
      '#src/infrastructure/ai/ollama.client.js'
    );

    const client = createOllamaClient();

    // Com o padrão (4096) a análise com recortes saía cortada no meio do JSON e degradava.
    expect(MODEL_CONTEXT_TOKENS).toBeGreaterThan(4096);
    expect(client.numCtx).toBe(MODEL_CONTEXT_TOKENS);
    expect(client.numPredict).toBe(MAX_RESPONSE_TOKENS);
    expect(client.temperature).toBe(0.1);

    vi.unstubAllEnvs();
  });
});
