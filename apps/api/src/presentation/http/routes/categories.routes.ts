import type { FastifyPluginAsync } from 'fastify';

import type { CategoryFilters } from '../../../application/categories/models/category.types.js';
import type { CategoriesRepository } from '../../../application/categories/ports/categories.repository.js';

import { ListCategories } from '../../../application/categories/use-cases/list-categories.js';

import { toAnalyticsDateFilter } from '../mappers/analytics-filter.mapper.js';
import { categoriesQuerySchema } from '../schemas/categories-query.schema.js';
import { parseRequest } from '../validation/parse-request.js';

export function createCategoriesRoutes(repository: CategoriesRepository): FastifyPluginAsync {
  const listCategories = new ListCategories(repository);

  return async (app) => {
    app.get('/categories', async (request) => {
      const query = parseRequest(categoriesQuerySchema, request.query, {
        code: 'INVALID_QUERY',
        message: 'Parâmetros de consulta inválidos.',
      });

      const filters: CategoryFilters = {
        page: query.page,
        limit: query.limit,
        ...toAnalyticsDateFilter(query),
        ...(query.search !== undefined && { search: query.search }),
        ...(query.sortBy !== undefined && { sortBy: query.sortBy }),
        ...(query.sortOrder !== undefined && { sortOrder: query.sortOrder }),
      };

      return listCategories.execute(filters);
    });
  };
}
