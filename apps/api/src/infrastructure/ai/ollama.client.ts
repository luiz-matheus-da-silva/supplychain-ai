import { ChatOllama } from '@langchain/ollama';

import { AiServiceNotConfiguredError } from '../../application/ai/errors.js';
import { env } from '../config/env.js';

/** Janela de contexto pedida ao modelo (prompt + resposta), em tokens. */
export const MODEL_CONTEXT_TOKENS = 8192;

/** Teto da resposta, em tokens. O relatório estruturado usa cerca de 1.000. */
export const MAX_RESPONSE_TOKENS = 2048;

/**
 * Cria o cliente de modelo local (Ollama) usado pelas cadeias de IA.
 *
 * - `temperature` baixa (0.1) deixa a resposta mais previsível,
 *   o que é desejável para análises e saídas estruturadas.
 * - `numCtx` é a janela de contexto (prompt + resposta). O padrão do Ollama é 4096 tokens e a
 *   análise com recortes geográficos passa disso: a resposta saía cortada no meio do JSON
 *   ("Unterminated string") e o workflow degradava. 8192 cobre com folga e custa pouca memória
 *   num 7B. `numPredict` limita a resposta e evita geração sem fim.
 * - A validação de OLLAMA_MODEL acontece aqui, para falhar cedo
 *   com uma mensagem clara, em vez de um erro obscuro depois.
 */
export function createOllamaClient(): ChatOllama {
  if (!env.OLLAMA_MODEL) {
    throw new AiServiceNotConfiguredError('OLLAMA_MODEL não foi configurado.');
  }

  return new ChatOllama({
    model: env.OLLAMA_MODEL,
    baseUrl: env.OLLAMA_BASE_URL,
    temperature: 0.1,
    numCtx: MODEL_CONTEXT_TOKENS,
    numPredict: MAX_RESPONSE_TOKENS,
  });
}
