import type { FastifyPluginAsync } from 'fastify';

import type { OrderFilters } from '../../../application/orders/models/order.types.js';
import type { OrdersRepository } from '../../../application/orders/ports/orders.repository.js';

import { ListOrders } from '../../../application/orders/use-cases/list-orders.js';
import { GetOrderDetails } from '../../../application/orders/use-cases/get-order-details.js';

import { NotFoundError } from '../errors/http-errors.js';
import { toAnalyticsDateFilter } from '../mappers/analytics-filter.mapper.js';
import { orderParamsSchema, ordersQuerySchema } from '../schemas/orders-query.schema.js';
import { parseRequest } from '../validation/parse-request.js';

export function createOrdersRoutes(repository: OrdersRepository): FastifyPluginAsync {
  const listOrders = new ListOrders(repository);
  const getOrderDetails = new GetOrderDetails(repository);

  return async (app) => {
    app.get('/orders', async (request) => {
      const query = parseRequest(ordersQuerySchema, request.query, {
        code: 'INVALID_QUERY',
        message: 'Parâmetros de consulta inválidos.',
      });

      // Só repassamos os campos informados (o tipo não aceita `undefined` explícito).
      const filters: OrderFilters = {
        page: query.page,
        limit: query.limit,
        ...toAnalyticsDateFilter(query),
        ...(query.search !== undefined && { search: query.search }),
        ...(query.status !== undefined && { status: query.status }),
        ...(query.sortBy !== undefined && { sortBy: query.sortBy }),
        ...(query.sortOrder !== undefined && { sortOrder: query.sortOrder }),
      };

      return listOrders.execute(filters);
    });

    app.get('/orders/:id', async (request) => {
      const params = parseRequest(orderParamsSchema, request.params, {
        code: 'INVALID_ORDER_ID',
        message: 'O identificador do pedido é inválido.',
      });

      const order = await getOrderDetails.execute(params.id);

      if (!order) {
        throw new NotFoundError('ORDER_NOT_FOUND', 'Pedido não encontrado.');
      }

      return { data: order };
    });
  };
}
