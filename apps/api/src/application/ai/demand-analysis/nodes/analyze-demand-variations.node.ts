import { InvalidDemandAnalysisOutputError } from '../../errors.js';
import type { DemandAnalysisChain } from '../../ports/demand-analysis-chain.port.js';
import type { DemandAnalysisStateType } from '../demand-analysis.state.js';
import { findDemandAnalysisProblems } from '../rules/demand-analysis-numbers.js';

const MAX_ATTEMPTS = 2;

/**
 * Fábrica do nó "analyze_demand_variations".
 *
 * Saída inválida do modelo é retentada até `MAX_ATTEMPTS`; qualquer outro erro (modelo
 * indisponível, rede) encerra na hora. Nos dois casos o nó devolve `status: 'failed'` em vez de
 * lançar, para o grafo terminar de forma controlada.
 *
 * O modelo recebe as variações SEM a série mensal: ela existe para o gráfico da tela, e cada mês
 * a mais é contexto gasto no modelo local sem ajudar a interpretação.
 */
export function createAnalyzeDemandVariationsNode(chain: DemandAnalysisChain) {
  return async function analyzeDemandVariations(state: DemandAnalysisStateType) {
    if (!state.variations || !state.sufficiency) {
      throw new Error('Variações e suficiência são necessárias para realizar a análise.');
    }

    const { series: _series, limitations: calculated, ...forModel } = state.variations;

    const limitations = [...state.sufficiency.reasons, ...calculated];

    const input = {
      scope: state.request.category
        ? `somente a categoria "${state.request.category}"`
        : 'todas as categorias',
      // Compacto (sem indentação): são centenas de tokens a menos no contexto do modelo local.
      variations: JSON.stringify(forModel),
      limitations: limitations.map((reason) => `- ${reason}`).join('\n'),
    };

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const analysis = await chain.invoke(input);

        // O prompt pede que o modelo copie os números, cite só categorias recebidas e descreva o
        // passado; aqui as três regras são conferidas em código (percentual, categoria, previsão).
        const problems = findDemandAnalysisProblems(
          analysis,
          state.variations,
          state.request.category,
          limitations,
        );
        if (problems.length > 0) {
          throw new InvalidDemandAnalysisOutputError(problems.join(' '));
        }

        return { analysis, status: 'completed' as const };
      } catch (error) {
        if (error instanceof InvalidDemandAnalysisOutputError) {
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
