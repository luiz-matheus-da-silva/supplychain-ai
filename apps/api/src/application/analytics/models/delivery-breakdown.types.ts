/** Eixos de comparação geográfica das entregas. */
export type DeliveryBreakdownDimension = 'customerState' | 'route';

/**
 * Agregado bruto de um grupo (uma UF do cliente ou uma rota), como o repositório o devolve.
 *
 * Só contagens: taxas, comparações e ordenação são feitas em código, na regra
 * `delivery-breakdown`, que é pura e testável sem banco.
 */
export interface DeliveryGroupRow {
  dimension: DeliveryBreakdownDimension;
  /** "AL" para `customerState`; "SP→AL" (UF do vendedor → UF do cliente) para `route`. */
  key: string;
  /** Pedidos com data real e estimada de entrega (os elegíveis). */
  totalDeliveredOrders: number;
  /** Entre os elegíveis, os entregues depois da data estimada. */
  lateDeliveredOrders: number;
}
