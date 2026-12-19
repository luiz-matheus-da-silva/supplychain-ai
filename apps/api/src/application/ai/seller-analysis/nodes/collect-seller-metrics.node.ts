import { SellerNotFoundError } from '../../errors.js';
import type { SellersRepository } from '../../../sellers/ports/sellers.repository.js';
import type { SellerFilters } from '../../../sellers/models/seller.types.js';
import type { SellerAnalysisStateType } from '../seller-analysis.state.js';

/**
 * Fábrica do nó "collect_seller_metrics".
 *
 * Reaproveita `SellersRepository.list` filtrando por um único `sellerId`: assim a análise
 * usa exatamente as mesmas métricas oficiais da listagem de vendedores.
 *
 * Vendedor inexistente é erro de entrada (`SellerNotFoundError`), e não "dados insuficientes":
 * um vendedor que existe mas não vendeu no período volta com zeros e segue para a suficiência.
 */
export function createCollectSellerMetricsNode(sellersRepository: SellersRepository) {
  return async function collectSellerMetrics(state: SellerAnalysisStateType) {
    const { sellerId, from, to } = state.request;

    const filters: SellerFilters = { page: 1, limit: 1, sellerId };
    if (from) filters.from = from;
    if (to) filters.to = to;

    const { data } = await sellersRepository.list(filters);
    const metrics = data[0];

    if (!metrics) {
      throw new SellerNotFoundError(sellerId);
    }

    return { metrics, status: 'metrics_collected' as const };
  };
}
