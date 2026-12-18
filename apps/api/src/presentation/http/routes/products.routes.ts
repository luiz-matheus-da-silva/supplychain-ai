import type { FastifyPluginAsync } from 'fastify';

import type { ProductFilters } from '../../../application/products/models/product.types.js';
import type { ProductsRepository } from '../../../application/products/ports/products.repository.js';

import { ListProducts } from '../../../application/products/use-cases/list-products.js';

import { productsQuerySchema } from '../schemas/products-query.schema.js';
import { parseRequest } from '../validation/parse-request.js';

export function createProductsRoutes(repository: ProductsRepository): FastifyPluginAsync {
  const listProducts = new ListProducts(repository);

  return async (app) => {
    app.get('/products', async (request) => {
      const query = parseRequest(productsQuerySchema, request.query, {
        code: 'INVALID_QUERY',
        message: 'Parâmetros de consulta inválidos.',
      });

      const filters: ProductFilters = {
        page: query.page,
        limit: query.limit,
        ...(query.search !== undefined && { search: query.search }),
        ...(query.category !== undefined && { category: query.category }),
        ...(query.sortBy !== undefined && { sortBy: query.sortBy }),
        ...(query.sortOrder !== undefined && { sortOrder: query.sortOrder }),
      };

      return listProducts.execute(filters);
    });
  };
}
