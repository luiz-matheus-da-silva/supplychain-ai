import { InvalidSellerAnalysisOutputError } from '../../errors.js';
import type { SellerAnalysisChain } from '../../ports/seller-analysis-chain.port.js';
import { findUnsupportedSellerPercentages } from '../rules/seller-analysis-numbers.js';
import type { SellerAnalysisStateType } from '../seller-analysis.state.js';

const MAX_ATTEMPTS = 2;

/**
 * Fábrica do nó "analyze_seller_metrics".
 *
 * Saída inválida do modelo é retentada até `MAX_ATTEMPTS`; qualquer outro erro (modelo
 * indisponível, rede) encerra na hora. Nos dois casos o nó devolve `status: 'failed'` em
 * vez de lançar, para o grafo terminar de forma controlada.
 *
 * O modelo recebe os indicadores SEM o identificador do vendedor (e sem o CEP): ele não
 * precisa deles para interpretar e o prompt proíbe identificar o vendedor.
 */
export function createAnalyzeSellerMetricsNode(chain: SellerAnalysisChain) {
  return async function analyzeSellerMetrics(state: SellerAnalysisStateType) {
    if (!state.metrics || !state.sufficiency || !state.insights) {
      throw new Error('Métricas, suficiência e insights são necessários para realizar a análise.');
    }

    const { sellerId: _sellerId, zipCodePrefix: _zipCodePrefix, ...indicators } = state.metrics;

    const input = {
      metrics: JSON.stringify(indicators, null, 2),
      // Compacto (sem indentação): são centenas de tokens a menos no contexto do modelo local.
      insights: JSON.stringify(state.insights),
      limitations:
        state.sufficiency.reasons.length > 0
          ? state.sufficiency.reasons.map((reason) => `- ${reason}`).join('\n')
          : 'Nenhuma ressalva de amostra.',
    };

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const analysis = await chain.invoke(input);

        // O prompt pede que o modelo copie os números; aqui a regra é conferida em código.
        const unsupported = findUnsupportedSellerPercentages(
          analysis,
          state.metrics,
          state.insights,
        );
        if (unsupported.length > 0) {
          throw new InvalidSellerAnalysisOutputError(
            `Percentuais fora dos indicadores calculados: ${unsupported.join(', ')}.`,
          );
        }

        return { analysis, status: 'completed' as const };
      } catch (error) {
        if (error instanceof InvalidSellerAnalysisOutputError) {
          if (attempt < MAX_ATTEMPTS) continue;

          return {
            status: 'failed' as const,
            error: `Saída inválida após ${MAX_ATTEMPTS} tentativas: ${error.message}`,
          };
        }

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
