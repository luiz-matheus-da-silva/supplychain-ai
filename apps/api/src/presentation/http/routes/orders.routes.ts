
import type { FastifyPluginAsync } from 'fastify';

import type { OrdersRepository } from '../../../application/orders/ports/orders.repository.js';

import { ListOrders } from '../../../application/orders/use-cases/list-orders.js';
import { GetOrderDetails } from '../../../application/orders/use-cases/get-order-details.js';

import {
  orderParamsSchema,
  ordersQuerySchema,
} from '../schemas/orders-query.schema.js';

export function createOrdersRoutes(
  repository: OrdersRepository,
): FastifyPluginAsync {
  const listOrders = new ListOrders(repository);
  const getOrderDetails = new GetOrderDetails(repository);

  return async (app) => {
    app.get('/orders', async (request, reply) => {
      const validation = ordersQuerySchema.safeParse(request.query);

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

      const from = query.from
        ? new Date(`${query.from}T00:00:00.000Z`)
        : undefined;

      // O limite final é exclusivo e inclui todo o dia informado em "to".
      const to = query.to
        ? new Date(`${query.to}T00:00:00.000Z`)
        : undefined;

      if (to) {
        to.setUTCDate(to.getUTCDate() + 1);
      }

      const result = await listOrders.execute({
        page: query.page,
        limit: query.limit,
        ...(query.search !== undefined && {
          search: query.search,
        }),
        ...(query.status !== undefined && {
          status: query.status,
        }),
        ...(from !== undefined && {
          from,
        }),
        ...(to !== undefined && {
          to,
        }),
      });

      return reply.status(200).send(result);
    });

    app.get('/orders/:id', async (request, reply) => {
      const validation = orderParamsSchema.safeParse(request.params);

      if (!validation.success) {
        return reply.status(400).send({
          error: {
            code: 'INVALID_ORDER_ID',
            message: 'O identificador do pedido é inválido.',
          },
        });
      }

      const order = await getOrderDetails.execute(validation.data.id);

      if (!order) {
        return reply.status(404).send({
          error: {
            code: 'ORDER_NOT_FOUND',
            message: 'Pedido não encontrado.',
          },
        });
      }

      return reply.status(200).send({
        data: order,
      });
    });
  };
}
