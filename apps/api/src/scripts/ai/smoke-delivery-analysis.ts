import { createOllamaClient } from '../../infrastructure/ai/ollama.client.js';
import { createDeliveryAnalysisChain } from '../../infrastructure/ai/chains/delivery-analysis.chain.js';
import { buildDeliveryAnalysisMetrics } from '../../application/ai/delivery-analysis/rules/delivery-analysis.metrics.js';
import { buildDeliveryBreakdowns } from '../../application/ai/delivery-analysis/rules/delivery-breakdown.js';
import { DeliveryAnalysisSchema } from '../../application/ai/delivery-analysis/schemas/delivery-analysis.schema.js';
import { runCli } from '../shared/run-cli.js';

// Teste de fumaça: executa a cadeia real (Ollama) com métricas simuladas.
async function smokeDeliveryAnalysis(): Promise<void> {
  const model = createOllamaClient();

  const chain = createDeliveryAnalysisChain(model);

  // Métricas simuladas para validar o comportamento do modelo. Os percentuais
  // derivados (onTimeDeliveryRate) são calculados em código, como no workflow real.
  const metrics = buildDeliveryAnalysisMetrics({
    totalDeliveredOrders: 1000,
    onTimeDeliveredOrders: 780,
    lateDeliveredOrders: 220,
    lateDeliveryRate: 22,
    averageDeliveryDays: 12.4,
  });

  // Recortes simulados, passando pela mesma regra pura do workflow real.
  const breakdowns = buildDeliveryBreakdowns(
    [
      { dimension: 'customerState', key: 'AL', totalDeliveredOrders: 120, lateDeliveredOrders: 50 },
      { dimension: 'customerState', key: 'SP', totalDeliveredOrders: 500, lateDeliveredOrders: 70 },
      { dimension: 'route', key: 'SP→AL', totalDeliveredOrders: 100, lateDeliveredOrders: 42 },
    ],
    metrics,
  );

  console.log('Iniciando análise de entregas...\n');

  const result = await chain.invoke({
    metrics: JSON.stringify(metrics, null, 2),
    breakdowns: JSON.stringify(breakdowns, null, 2),
    limitations: 'Nenhuma ressalva de amostra.',
  });

  // Mesmo com saída estruturada, validamos de novo na borda do script.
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

void runCli('Erro ao executar a análise', smokeDeliveryAnalysis);
