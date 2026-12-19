import type {
  DemandCategoryRow,
  DemandFilters,
  DemandMonthRow,
  DemandPeriods,
} from '../models/demand.types.js';

/**
 * Porta de leitura da demanda histórica por período e categoria.
 *
 * Fica separada de `CategoriesRepository` (Interface Segregation): a listagem de categorias é
 * paginada e ordenável; a análise precisa de contagens por mês e por categoria nos DOIS períodos
 * de uma vez.
 *
 * Só contagens e somas saem do banco. Variação, ranking e comparação são código puro (regras em
 * `application/ai/demand-analysis/rules/`).
 *
 * Definição de demanda (a mesma de `GET /api/categories`, para os números baterem): itens e
 * pedidos pela DATA DA COMPRA, em todos os status; um pedido com itens de duas categorias conta
 * uma vez em cada.
 */
export interface DemandInsightsRepository {
  /**
   * Uma linha por (período, mês) com pedidos, itens, receita e dias ativos. Com `category`, os
   * pedidos, itens e receita são só dessa categoria; os dias ativos continuam sendo os do
   * dataset todo (cobertura de dados não depende de categoria).
   */
  getMonthRows(filters: DemandFilters): Promise<DemandMonthRow[]>;

  /**
   * Itens por categoria nos dois períodos, em UMA consulta. A linha com `category` nulo agrega
   * os itens de produtos sem categoria.
   */
  getCategoryRows(periods: DemandPeriods): Promise<DemandCategoryRow[]>;

  /** A categoria (nome original) existe em `products`? Usado para responder 404 antes do grafo. */
  categoryExists(category: string): Promise<boolean>;
}
