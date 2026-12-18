import { ChatOllama } from '@langchain/ollama';

import { AiServiceNotConfiguredError } from '../../application/ai/errors.js';
import { env } from '../config/env.js';

/**
 * Cria o cliente de modelo local (Ollama) usado pelas cadeias de IA.
 *
 * - `temperature` baixa (0.1) deixa a resposta mais previsível,
 *   o que é desejável para análises e saídas estruturadas.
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
  });
}
