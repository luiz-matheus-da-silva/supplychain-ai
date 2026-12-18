import { ChatOllama } from "@langchain/ollama";
import { env } from '../config/env.js';

export function createOllamaClient(): ChatOllama {
    if (!env.OLLAMA_MODEL) {
        throw new Error('OLLAMA_MODEL não foi configurado.');
    }

    return new ChatOllama({
        model: env.OLLAMA_MODEL,
        baseUrl: env.OLLAMA_BASE_URL,
        temperature: 0.1
    });
}