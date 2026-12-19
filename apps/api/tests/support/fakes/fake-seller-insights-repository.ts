import { vi } from 'vitest';

import type {
  SellerOrderReviewRow,
  SellerPeerRow,
} from '#src/application/sellers/models/seller-insights.types.js';
import type { SellerInsightsRepository } from '#src/application/sellers/ports/seller-insights.repository.js';

/**
 * Repositório de insights falso: não acessa o banco, só devolve as linhas informadas.
 * Sem argumentos, devolve listas vazias (sem pares e sem pedidos).
 */
export function createFakeSellerInsightsRepository(
  peers: SellerPeerRow[] = [],
  orderRows: SellerOrderReviewRow[] = [],
) {
  const getPeerRows = vi.fn<SellerInsightsRepository['getPeerRows']>();
  const getSellerOrderRows = vi.fn<SellerInsightsRepository['getSellerOrderRows']>();
  getPeerRows.mockResolvedValue(peers);
  getSellerOrderRows.mockResolvedValue(orderRows);

  const repository: SellerInsightsRepository = { getPeerRows, getSellerOrderRows };

  return { repository, getPeerRows, getSellerOrderRows };
}
