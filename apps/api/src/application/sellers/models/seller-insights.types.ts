/**
 * Linhas cruas (só contagens e fatos) que o repositório devolve para a regra
 * `seller-insights`. Taxas, medianas e tendências NÃO vêm do banco: são calculadas em código.
 */

/** Um vendedor da base de comparação: contagens do período, sem taxa pronta. */
export interface SellerPeerRow {
  sellerId: string;
  /** Pedidos entregues com data real e estimada (base da taxa de atraso). */
  eligibleDeliveredOrders: number;
  lateDeliveredOrders: number;
  /** Avaliações dos pedidos do vendedor (mesmo critério da listagem de vendedores). */
  reviewCount: number;
  /** Soma das notas; a média é `scoreSum / reviewCount`, calculada em código. */
  scoreSum: number;
}

/**
 * Um par (pedido, avaliação) do vendedor. Pedido sem avaliação aparece uma vez, com `score`
 * nulo; pedido com várias avaliações aparece uma vez por avaliação.
 */
export interface SellerOrderReviewRow {
  orderId: string;
  /** Data de compra, que define o período e o trimestre. */
  purchasedAt: Date;
  /** Tem data real e estimada de entrega. */
  eligible: boolean;
  /** Entregue depois da data estimada. Só faz sentido quando `eligible`. */
  late: boolean;
  score: number | null;
}

export interface SellerInsightsFilters {
  from?: Date;
  to?: Date;
}
