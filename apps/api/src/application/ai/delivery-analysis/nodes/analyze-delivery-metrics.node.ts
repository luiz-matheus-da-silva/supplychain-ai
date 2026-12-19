import type { DeliveryAnalysisChain } from '../../ports/delivery-analysis-chain.port.js';
import { InvalidDeliveryAnalysisOutputError } from '../../errors.js';
import type { DeliveryAnalysisStateType } from '../delivery-analysis.state.js';
import { findUnsupportedPercentages } from '../rules/analysis-numbers.js';

const MAX_ATTEMPTS = 2;

/**
 * Fábrica do nó "analyze_delivery_metrics".
 *
 * Recebe a cadeia pela porta `DeliveryAnalysisChain`, sem conhecer
 * LangChain nem Ollama.
 *
 * A saída também é validada em código: percentuais citados no texto precisam ser os que a
 * aplicação calculou (taxas nacionais e números dos grupos dos recortes). Divergência conta como saída inválida (retentada).
 *
 * Erros de saída inválida são retentados até `MAX_ATTEMPTS`. Qualquer
 * outro erro (LLM indisponível, rede etc.) encerra imediatamente.
 * Em ambos os casos o nó termina com `status: 'failed'` em vez de
 * lançar exceção, para que o grafo finalize de forma controlada.
 */
export function createAnalyzeDeliveryMetricsNode(chain: DeliveryAnalysisChain) {
  return async function analyzeDeliveryMetrics(state: DeliveryAnalysisStateType) {
    // Guarda defensiva: este nó depende do nó anterior ter preenchido `metrics`.
    if (!state.metrics || !state.sufficiency || !state.breakdowns) {
      throw new Error('Métricas, suficiência e recortes são necessários para realizar a análise.');
    }

    const input = {
      metrics: JSON.stringify(state.metrics, null, 2),
      // Compacto (sem indentação): são centenas de tokens a menos no contexto do modelo local.
      breakdowns: JSON.stringify(state.breakdowns),
      limitations:
        state.sufficiency.reasons.length > 0
          ? state.sufficiency.reasons.map((reason) => `- ${reason}`).join('\n')
          : 'Nenhuma ressalva de amostra.',
    };

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const analysis = await chain.invoke(input);

        const unsupported = findUnsupportedPercentages(analysis, state.metrics, state.breakdowns);
        if (unsupported.length > 0) {
          throw new InvalidDeliveryAnalysisOutputError(
            `Percentuais fora das métricas calculadas: ${unsupported.join(', ')}.`,
          );
        }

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
