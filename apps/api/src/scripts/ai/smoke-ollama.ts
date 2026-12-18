import { createOllamaClient } from '../../infrastructure/ai/ollama.client.js';
import { runCli } from '../shared/run-cli.js';

// Teste de fumaça: confirma que o Ollama responde a uma pergunta simples.
async function smokeOllama(): Promise<void> {
  const model = createOllamaClient();

  const response = await model.invoke(
    'Explique em português, em uma frase, o que é análise de atrasos logísticos.',
  );

  console.log('Resposta do modelo:');
  console.log(response.content);
}

void runCli('Erro ao comunicar com Ollama', smokeOllama);
