import type {
    SellerFilters,
    SellerListResponse,
  } from '../models/seller.types.js';
  
  import type { SellersRepository } from '../ports/sellers.repository.js';
  
  export class ListSellers {
    constructor(
      private readonly repository: SellersRepository,
    ) {}
  
    async execute(
      filters: SellerFilters,
    ): Promise<SellerListResponse> {
      const result = await this.repository.list(filters);
  
      return {
        ...result,
  
        metadata: {
          period: {
            from: filters.from
              ? filters.from.toISOString().slice(0, 10)
              : null,
  
            to: filters.to
              ? new Date(
                  filters.to.getTime() - 24 * 60 * 60 * 1000,
                )
                  .toISOString()
                  .slice(0, 10)
              : null,
  
            reference: 'order_purchase_timestamp',
          },
  
          metricDefinitions: {
            totalOrders:
              'Quantidade de pedidos distintos associados ao vendedor no período.',
  
            totalItems:
              'Quantidade de itens associados ao vendedor nos pedidos do período.',
  
            totalItemRevenue:
              'Soma dos valores de price dos itens associados ao vendedor.',
  
            totalFreight:
              'Soma dos valores de freight_value dos itens associados ao vendedor.',
  
            eligibleDeliveredOrders:
              'Pedidos entregues que possuem data real e data estimada de entrega.',
  
            lateDeliveredOrders:
              'Pedidos entregues após a data estimada, considerando apenas pedidos com ambas as datas disponíveis.',
  
            lateDeliveryRate:
              'Quantidade de pedidos entregues com atraso dividida pela quantidade de pedidos elegíveis, multiplicada por 100. Retorna null quando não há pedidos elegíveis.',
  
            averageReviewScore:
              'Média das notas das avaliações associadas aos pedidos que contêm itens do vendedor.',
  
            reviewCount:
              'Quantidade de avaliações associadas aos pedidos que contêm itens do vendedor.',
          },
  
          limitations: [
            'As avaliações são relacionadas aos pedidos, não diretamente aos vendedores. Em pedidos com vários vendedores, a mesma avaliação pode ser considerada para cada vendedor participante.',
            'Pedidos sem data real ou estimada de entrega não participam do cálculo da taxa de atraso.',
            'O dataset representa um histórico de operações e não informações em tempo real.',
          ],
        },
      };
    }
  }