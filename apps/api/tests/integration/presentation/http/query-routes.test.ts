import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';

import { buildApp } from '#src/presentation/http/app.js';

import {
  createFakeOrdersRepository,
  createFakeProductsRepository,
  createFakeCategoriesRepository,
  createFakeSellersRepository,
  createFakeStatsRepository,
} from '../../../support/fakes/fake-repositories.js';

/**
 * Testa as rotas de consulta (pedidos, produtos, vendedores, analytics) pela API completa,
 * com repositórios falsos: valida contrato HTTP, validação de entrada e formato de erro
 * sem precisar de banco.
 */
function setup() {
  const orders = createFakeOrdersRepository();
  const products = createFakeProductsRepository();
  const sellers = createFakeSellersRepository();
  const categories = createFakeCategoriesRepository();
  const stats = createFakeStatsRepository();

  const app = buildApp({
    ordersRepository: orders.repository,
    productsRepository: products.repository,
    sellersRepository: sellers.repository,
    categoriesRepository: categories.repository,
    analyticsRepository: stats.repository,
  });

  return { app, orders, products, sellers, categories, stats };
}

let app: FastifyInstance;

afterEach(async () => {
  await app.close();
});

const VALID_ORDER_ID = 'e481f51cbdc54678b7cc49136f2d6af7';

describe('GET /api/orders', () => {
  it('usa paginação padrão quando nada é informado', async () => {
    const ctx = setup();
    app = ctx.app;

    const response = await app.inject({ method: 'GET', url: '/api/orders' });

    expect(response.statusCode).toBe(200);
    expect(ctx.orders.list).toHaveBeenCalledWith({ page: 1, limit: 20 });
  });

  it('repassa filtros, período (fim exclusivo) e ordenação ao caso de uso', async () => {
    const ctx = setup();
    app = ctx.app;

    await app.inject({
      method: 'GET',
      url: '/api/orders?page=2&limit=5&status=delivered&search=abc&from=2018-01-01&to=2018-01-31&sortBy=totalItemValue&sortOrder=desc',
    });

    expect(ctx.orders.list).toHaveBeenCalledWith({
      page: 2,
      limit: 5,
      status: 'delivered',
      search: 'abc',
      from: new Date('2018-01-01T00:00:00.000Z'),
      // O dia 31 entra inteiro: o limite é 00:00 do dia seguinte.
      to: new Date('2018-02-01T00:00:00.000Z'),
      sortBy: 'totalItemValue',
      sortOrder: 'desc',
    });
  });

  it.each([
    ['página zero', 'page=0'],
    ['limite acima do máximo', 'limit=101'],
    ['campo de ordenação fora da lista', 'sortBy=orderId;DROP TABLE orders'],
    ['direção inválida', 'sortOrder=sideways'],
    ['data impossível', 'from=2018-02-31'],
    ['período invertido', 'from=2018-02-01&to=2018-01-01'],
  ])('responde 400 para %s', async (_name, query) => {
    const ctx = setup();
    app = ctx.app;

    const response = await app.inject({ method: 'GET', url: `/api/orders?${query}` });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('INVALID_QUERY');
    expect(ctx.orders.list).not.toHaveBeenCalled();
  });

  it('lista os campos inválidos nos detalhes do erro', async () => {
    const ctx = setup();
    app = ctx.app;

    const response = await app.inject({ method: 'GET', url: '/api/orders?limit=500' });

    expect(response.json().error.details).toEqual([
      expect.objectContaining({ field: 'limit', message: expect.any(String) }),
    ]);
  });
});

describe('GET /api/orders/:id', () => {
  it('responde 404 quando o pedido não existe', async () => {
    const ctx = setup();
    app = ctx.app;

    const response = await app.inject({ method: 'GET', url: `/api/orders/${VALID_ORDER_ID}` });

    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe('ORDER_NOT_FOUND');
  });

  it('responde 400 para identificador mal formado, sem consultar o banco', async () => {
    const ctx = setup();
    app = ctx.app;

    const response = await app.inject({ method: 'GET', url: '/api/orders/nao-e-um-id' });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('INVALID_ORDER_ID');
    expect(ctx.orders.findById).not.toHaveBeenCalled();
  });
});

describe('GET /api/products', () => {
  it('repassa categoria e ordenação', async () => {
    const ctx = setup();
    app = ctx.app;

    await app.inject({
      method: 'GET',
      url: '/api/products?category=bed&sortBy=weightG&sortOrder=asc',
    });

    expect(ctx.products.list).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
      category: 'bed',
      sortBy: 'weightG',
      sortOrder: 'asc',
    });
  });

  it('responde 400 para campo de ordenação inexistente', async () => {
    const ctx = setup();
    app = ctx.app;

    const response = await app.inject({ method: 'GET', url: '/api/products?sortBy=password' });

    expect(response.statusCode).toBe(400);
  });
});

describe('GET /api/sellers', () => {
  it('normaliza o estado para maiúsculas e inclui metadados das métricas', async () => {
    const ctx = setup();
    app = ctx.app;

    const response = await app.inject({
      method: 'GET',
      url: '/api/sellers?state=sp&sortBy=totalItemRevenue&sortOrder=desc',
    });

    expect(response.statusCode).toBe(200);
    expect(ctx.sellers.list).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
      state: 'SP',
      sortBy: 'totalItemRevenue',
      sortOrder: 'desc',
    });
    expect(response.json().metadata.limitations).toEqual(expect.any(Array));
  });

  it('responde 400 para estado com tamanho inválido', async () => {
    const ctx = setup();
    app = ctx.app;

    const response = await app.inject({ method: 'GET', url: '/api/sellers?state=SPX' });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('INVALID_QUERY');
  });
});

describe('GET /api/categories', () => {
  it('repassa busca, período e ordenação e inclui metadados', async () => {
    const ctx = setup();
    app = ctx.app;

    const response = await app.inject({
      method: 'GET',
      url: '/api/categories?search=casa&from=2018-01-01&to=2018-01-31&sortBy=totalOrders&sortOrder=desc',
    });

    expect(response.statusCode).toBe(200);
    expect(ctx.categories.list).toHaveBeenCalledWith({
      page: 1,
      limit: 20,
      from: new Date('2018-01-01T00:00:00.000Z'),
      to: new Date('2018-02-01T00:00:00.000Z'),
      search: 'casa',
      sortBy: 'totalOrders',
      sortOrder: 'desc',
    });
    expect(response.json().metadata.period).toEqual({
      from: '2018-01-01',
      to: '2018-01-31',
      reference: 'order_purchase_timestamp',
    });
    expect(response.json().metadata.limitations).toEqual(expect.any(Array));
  });

  it.each(['sortBy=nome', 'from=ontem', 'from=2018-02-01&to=2018-01-01'])(
    'responde 400 para %s',
    async (query) => {
      const ctx = setup();
      app = ctx.app;

      const response = await app.inject({ method: 'GET', url: `/api/categories?${query}` });

      expect(response.statusCode).toBe(400);
      expect(response.json().error.code).toBe('INVALID_QUERY');
    },
  );
});

describe('endpoints de analytics', () => {
  it.each(['/api/dashboard/summary', '/api/deliveries/metrics'])(
    '%s aceita período e rejeita data inválida com o formato padrão de erro',
    async (url) => {
      const ctx = setup();
      app = ctx.app;

      const ok = await app.inject({ method: 'GET', url: `${url}?from=2018-01-01&to=2018-01-31` });
      expect(ok.statusCode).toBe(200);

      const bad = await app.inject({ method: 'GET', url: `${url}?from=ontem` });
      expect(bad.statusCode).toBe(400);
      expect(bad.json().error).toMatchObject({
        code: 'INVALID_QUERY',
        requestId: expect.any(String),
      });
    },
  );

  it('converte o período para o filtro da aplicação', async () => {
    const ctx = setup();
    app = ctx.app;

    await app.inject({
      method: 'GET',
      url: '/api/deliveries/metrics?from=2018-01-01&to=2018-01-31',
    });

    expect(ctx.stats.getDeliveryMetrics).toHaveBeenCalledWith({
      from: new Date('2018-01-01T00:00:00.000Z'),
      to: new Date('2018-02-01T00:00:00.000Z'),
    });
  });
});
