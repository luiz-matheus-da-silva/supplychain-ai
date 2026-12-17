import type { FastifyPluginAsync } from 'fastify';

import type { ProductsRepository } from '../../../application/products/ports/products.repository.js';

import { ListProducts } from '../../../application/products/use-cases/list-products.js';

import { productsQuerySchema } from '../schemas/products-query.schema.js';

export function createProductsRoutes(
  repository: ProductsRepository,
): FastifyPluginAsync {
  const listProducts = new ListProducts(repository);

  return async (app) => {
    app.get('/products', async (request, reply) => {
      const validation = productsQuerySchema.safeParse(request.query);

      if (!validation.success) {
        return reply.status(400).send({
          error: {
            code: 'INVALID_QUERY',
            message: 'Parâmetros de consulta inválidos.',
            details: validation.error.flatten().fieldErrors,
          },
        });
      }

      const query = validation.data;

      const result = await listProducts.execute({
        page: query.page,
        limit: query.limit,
        ...(query.search !== undefined && {
          search: query.search,
        }),
        ...(query.category !== undefined && {
          category: query.category,
        }),
      });

      return reply.status(200).send(result);
    });
  };
}