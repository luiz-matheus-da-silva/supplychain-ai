import type { SellerInsightsFilters } from '../../../sellers/models/seller-insights.types.js';
import type { SellerInsightsRepository } from '../../../sellers/ports/seller-insights.repository.js';
import { buildSellerInsights } from '../rules/seller-insights.js';
import type { SellerAnalysisStateType } from '../seller-analysis.state.js';

/**
 * Fábrica do nó "collect_seller_insights".
 *
 * Responsabilidade única: buscar a base de pares e os pedidos do vendedor e resumi-los em código
 * (comparação, distribuição das notas, nota por prazo, tendência). Nenhuma IA aqui.
 *
 * Só roda quando a amostra do vendedor não é insuficiente (a aresta condicional manda o caminho
 * sem IA direto ao relatório), então esse caminho não paga a varredura de todos os vendedores.
 *
 * Um erro do banco sobe como na coleta de métricas: banco indisponível é erro controlado da
 * aplicação, não "amostra insuficiente".
 */
export function createCollectSellerInsightsNode(repository: SellerInsightsRepository) {
  return async function collectSellerInsights(state: SellerAnalysisStateType) {
    // Guarda defensiva: este nó depende do nó de coleta ter preenchido `metrics`.
    if (!state.metrics) {
      throw new Error('As métricas do vendedor são necessárias para montar os insights.');
    }

    const { sellerId, from, to } = state.request;

    const filters: SellerInsightsFilters = {};
    if (from) filters.from = from;
    if (to) filters.to = to;

    // As duas consultas são independentes: rodam em paralelo.
    const [peers, orderRows] = await Promise.all([
      repository.getPeerRows(filters),
      repository.getSellerOrderRows(sellerId, filters),
    ]);

    return {
      insights: buildSellerInsights(state.metrics, peers, orderRows),
      status: 'insights_collected' as const,
    };
  };
}
