import type { DeliveryAnalysisChain } from '../../ports/delivery-analysis-chain.port.js';
import { InvalidDeliveryAnalysisOutputError } from '../../errors.js';
import type { DeliveryAnalysisStateType } from '../delivery-analysis.state.js';

const MAX_ATTEMPTS = 2;

/**
 * Fábrica do nó "analyze_delivery_metrics".
 *
 * Recebe a cadeia pela porta `DeliveryAnalysisChain`, sem conhecer
 * LangChain nem Ollama.
 *
 * Erros de saída inválida são retentados até `MAX_ATTEMPTS`. Qualquer
 * outro erro (LLM indisponível, rede etc.) encerra imediatamente.
 * Em ambos os casos o nó termina com `status: 'failed'` em vez de
 * lançar exceção, para que o grafo finalize de forma controlada.
 */
export function createAnalyzeDeliveryMetricsNode(chain: DeliveryAnalysisChain) {
  return async function analyzeDeliveryMetrics(state: DeliveryAnalysisStateType) {
    // Guarda defensiva: este nó depende do nó anterior ter preenchido `metrics`.
    if (!state.metrics) {
      throw new Error('Não existem métricas disponíveis para realizar a análise.');
    }

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const analysis = await chain.invoke({
          metrics: JSON.stringify(state.metrics, null, 2),
        });

        return { analysis, status: 'completed' as const };
      } catch (error) {
        // Saída inválida: pode melhorar na próxima tentativa.
        if (error instanceof InvalidDeliveryAnalysisOutputError) {
          if (attempt < MAX_ATTEMPTS) continue;

          return {
            status: 'failed' as const,
            error: `Saída inválida após ${MAX_ATTEMPTS} tentativas: ${error.message}`,
          };
        }

        // Outro erro (LLM indisponível, rede etc.): não adianta repetir.
        const message = error instanceof Error ? error.message : String(error);
        return {
          status: 'failed' as const,
          error: `Falha na comunicação com o modelo: ${message}`,
        };
      }
    }

    return { status: 'failed' as const, error: 'Loop encerrado sem resultado.' };
  };
}
