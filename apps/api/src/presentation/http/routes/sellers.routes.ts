import type { FastifyPluginAsync } from 'fastify';

import type { SellerFilters } from '../../../application/sellers/models/seller.types.js';
import type { SellersRepository } from '../../../application/sellers/ports/sellers.repository.js';

import { ListSellers } from '../../../application/sellers/use-cases/list-sellers.js';

import { toAnalyticsDateFilter } from '../mappers/analytics-filter.mapper.js';
import { sellersQuerySchema } from '../schemas/sellers-query.schema.js';
import { parseRequest } from '../validation/parse-request.js';

export function createSellersRoutes(repository: SellersRepository): FastifyPluginAsync {
  const listSellers = new ListSellers(repository);

  return async (app) => {
    app.get('/sellers', async (request) => {
      const query = parseRequest(sellersQuerySchema, request.query, {
        code: 'INVALID_QUERY',
        message: 'Parâmetros de consulta inválidos.',
      });

      const filters: SellerFilters = {
        page: query.page,
        limit: query.limit,
        ...toAnalyticsDateFilter(query),
        ...(query.search !== undefined && { search: query.search }),
        ...(query.sellerId !== undefined && { sellerId: query.sellerId }),
        ...(query.city !== undefined && { city: query.city }),
        ...(query.state !== undefined && { state: query.state }),
        ...(query.sortBy !== undefined && { sortBy: query.sortBy }),
        ...(query.sortOrder !== undefined && { sortOrder: query.sortOrder }),
      };

      return listSellers.execute(filters);
    });
  };
}
