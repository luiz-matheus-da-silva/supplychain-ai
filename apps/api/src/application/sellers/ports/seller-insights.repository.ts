import type {
  SellerInsightsFilters,
  SellerOrderReviewRow,
  SellerPeerRow,
} from '../models/seller-insights.types.js';

/**
 * Porta de leitura dos dados de comparação, distribuição de notas e tendência de um vendedor.
 *
 * Fica separada de `SellersRepository` (Interface Segregation): a listagem não precisa conhecer
 * a base de pares, e o nó de insights não precisa de paginação nem de ordenação.
 *
 * As duas consultas devolvem só contagens e fatos. Mediana, percentis, taxas e tendência são
 * calculados pela regra `seller-insights`, em código.
 */
export interface SellerInsightsRepository {
  /** Uma linha por vendedor com pedidos no período, inclusive o próprio vendedor analisado. */
  getPeerRows(filters: SellerInsightsFilters): Promise<SellerPeerRow[]>;

  /** Um par (pedido, avaliação) por linha, só do vendedor pedido. */
  getSellerOrderRows(
    sellerId: string,
    filters: SellerInsightsFilters,
  ): Promise<SellerOrderReviewRow[]>;
}
