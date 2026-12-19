import type { CategoryFilters, CategoryListResponse } from '../models/category.types.js';
import type { CategoriesRepository } from '../ports/categories.repository.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export class ListCategories {
  constructor(private readonly repository: CategoriesRepository) {}

  async execute(filters: CategoryFilters): Promise<CategoryListResponse> {
    const result = await this.repository.list(filters);

    return {
      ...result,
      metadata: {
        period: {
          from: filters.from ? filters.from.toISOString().slice(0, 10) : null,
          // `to` é exclusivo na consulta; devolve o último dia incluído.
          to: filters.to
            ? new Date(filters.to.getTime() - DAY_MS).toISOString().slice(0, 10)
            : null,
          reference: 'order_purchase_timestamp',
        },
        metricDefinitions: {
          productCount: 'Produtos cadastrados na categoria, independente do período.',
          totalOrders: 'Pedidos distintos com ao menos um item da categoria no período.',
          totalItems: 'Itens da categoria nos pedidos do período.',
          totalItemRevenue: 'Soma de price dos itens da categoria.',
          eligibleDeliveredOrders:
            'Pedidos com itens da categoria, com data real e estimada de entrega.',
          lateDeliveredOrders: 'Pedidos elegíveis entregues após a data estimada.',
          lateDeliveryRate:
            'Pedidos com atraso ÷ pedidos elegíveis × 100. É null quando não há pedidos elegíveis.',
        },
        limitations: [
          'Produtos sem categoria não aparecem nesta listagem.',
          'Um pedido com itens de várias categorias conta uma vez em cada categoria; somar as categorias não dá o total de pedidos.',
          'O dataset representa um histórico de operações e não informações em tempo real.',
        ],
      },
    };
  }
}
