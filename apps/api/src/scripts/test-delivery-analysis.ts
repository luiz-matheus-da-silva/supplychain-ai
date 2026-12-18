import { createOllamaClient } from '../infrastructure/ai/ollama.client.js';
import { createDeliveryAnalysisChain } from '../infrastructure/ai/chains/delivery-analysis.chain.js';
import { DeliveryAnalysisSchema } from '../application/ai/delivery-analysis/delivery-analysis.schema.js';

async function main() {
  const model = createOllamaClient();

  const chain = createDeliveryAnalysisChain(model);

  // Métricas simuladas para validar o comportamento do modelo.
  const metrics = {
    totalDeliveredOrders: 1000,
    onTimeDeliveredOrders: 780,
    lateDeliveredOrders: 220,
    lateDeliveryRate: 22,
  };

  console.log('Iniciando análise de entregas...\n');

  const result = await chain.invoke({
    metrics: JSON.stringify(metrics, null, 2),
  });

  // Validação adicional da resposta recebida.
  const validation = DeliveryAnalysisSchema.safeParse(result);

  if (!validation.success) {
    console.error('A resposta do modelo não passou na validação:');
    console.error(validation.error.format());
    process.exitCode = 1;
    return;
  }

  console.log('Análise gerada com sucesso:\n');
  console.log(JSON.stringify(validation.data, null, 2));
}

main().catch((error: unknown) => {
  console.error('Erro ao executar a análise:', error);
  process.exitCode = 1;
});
