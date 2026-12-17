import type { FastifyPluginAsync } from 'fastify';

import type {
  SellerFilters,
} from '../../../application/sellers/models/seller.types.js';

import type {
  SellersRepository,
} from '../../../application/sellers/ports/sellers.repository.js';

import { ListSellers } from '../../../application/sellers/use-cases/list-sellers.js';

import { sellersQuerySchema } from '../schemas/sellers-query.schema.js';

export function createSellersRoutes(
  repository: SellersRepository,
): FastifyPluginAsync {
  return async (app) => {
    const listSellers = new ListSellers(repository);

    app.get('/sellers', async (request, reply) => {
      const parsed = sellersQuerySchema.safeParse(request.query);

      if (!parsed.success) {
        return reply.code(400).send({
          error: 'INVALID_QUERY',
          message: 'Parâmetros de consulta inválidos.',
          details: parsed.error.flatten(),
        });
      }

      const query = parsed.data;

      const from = query.from
        ? new Date(`${query.from}T00:00:00.000Z`)
        : undefined;

      const to = query.to
        ? new Date(
            new Date(`${query.to}T00:00:00.000Z`).getTime()
            + 24 * 60 * 60 * 1000,
          )
        : undefined;

      const filters: SellerFilters = {
        page: query.page,
        limit: query.limit,

        ...(query.search !== undefined && {
          search: query.search,
        }),

        ...(query.sellerId !== undefined && {
          sellerId: query.sellerId,
        }),

        ...(query.city !== undefined && {
          city: query.city,
        }),

        ...(query.state !== undefined && {
          state: query.state,
        }),

        ...(from !== undefined && { from }),

        ...(to !== undefined && { to }),
      };

      const result = await listSellers.execute(filters);

      return reply.code(200).send(result);
    });
  };
}