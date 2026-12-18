
import { createOllamaClient } from '../infrastructure/ai/ollama.client.js';

async function main() {
  const model = createOllamaClient();

  const response = await model.invoke(
    'Explique em português, em uma frase, o que é análise de atrasos logísticos.',
  );

  console.log('Resposta do modelo:');
  console.log(response.content);
}

main().catch((error) => {
  console.error('Erro ao comunicar com Ollama:', error);
  process.exit(1);
});
