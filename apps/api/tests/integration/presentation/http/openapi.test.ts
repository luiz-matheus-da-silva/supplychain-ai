import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';

import { buildApp } from '#src/presentation/http/app.js';
import { openApiDocument } from '#src/presentation/http/openapi/openapi.document.js';

import {
  createFakeCategoriesRepository,
  createFakeOrdersRepository,
  createFakeProductsRepository,
  createFakeSellersRepository,
  createFakeStatsRepository,
} from '../../../support/fakes/fake-repositories.js';

let app: FastifyInstance;

afterEach(async () => {
  await app.close();
});

function buildTestApp() {
  app = buildApp({
    ordersRepository: createFakeOrdersRepository().repository,
    productsRepository: createFakeProductsRepository().repository,
    sellersRepository: createFakeSellersRepository().repository,
    categoriesRepository: createFakeCategoriesRepository().repository,
    analyticsRepository: createFakeStatsRepository().repository,
  });

  return app;
}

/** Converte `/api/orders/:id` em `/api/orders/{id}`, o formato do OpenAPI. */
const toOpenApiPath = (url: string) => url.replace(/:([A-Za-z]+)/g, '{$1}');

describe('contrato OpenAPI', () => {
  it('documenta TODA rota de negócio registrada na API (a doc não pode ficar para trás)', async () => {
    buildTestApp();

    // Coleta as rotas registradas. O hook precisa ser adicionado antes do `ready()`.
    const registered: { method: string; path: string }[] = [];
    app.addHook('onRoute', (route) => {
      const methods = Array.isArray(route.method) ? route.method : [route.method];

      for (const method of methods) {
        if (method === 'HEAD' || method === 'OPTIONS') continue;
        registered.push({ method: method.toLowerCase(), path: toOpenApiPath(route.url) });
      }
    });
    await app.ready();

    // O hook só enxerga rotas registradas depois dele; `/health` é registrada na criação
    // do app, então entra na lista manualmente. Ignoramos as rotas da própria documentação.
    const businessRoutes = [
      { method: 'get', path: '/health' },
      ...registered.filter(({ path }) => !path.startsWith('/docs')),
    ];
    expect(businessRoutes.length).toBeGreaterThanOrEqual(8);

    const documented = openApiDocument.paths as Record<string, Record<string, unknown>>;

    for (const { method, path } of businessRoutes) {
      expect(
        documented[path],
        `rota ${method.toUpperCase()} ${path} sem documentação`,
      ).toBeDefined();
      expect(
        documented[path]?.[method],
        `método ${method.toUpperCase()} ${path} sem documentação`,
      ).toBeDefined();
    }
  });

  it('não documenta rotas que não existem mais na API', async () => {
    buildTestApp();
    await app.ready();

    const documented = openApiDocument.paths as Record<string, Record<string, unknown>>;

    for (const [path, operations] of Object.entries(documented)) {
      for (const method of Object.keys(operations)) {
        // Volta de `{id}` para `:id`, o formato do Fastify.
        const url = path.replace(/\{(\w+)\}/g, ':$1');

        expect(
          app.hasRoute({ method: method.toUpperCase() as 'GET' | 'POST', url }),
          `${method.toUpperCase()} ${path} documentada, mas não existe`,
        ).toBe(true);
      }
    }
  });

  it('serve o documento em /docs/json', async () => {
    buildTestApp();

    const response = await app.inject({ method: 'GET', url: '/docs/json' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      openapi: '3.0.3',
      info: { title: 'SupplyChain AI API' },
    });
  });

  it('serve a interface Swagger UI em /docs', async () => {
    buildTestApp();

    const response = await app.inject({ method: 'GET', url: '/docs/' });

    expect(response.statusCode).toBe(200);
    expect(response.headers['content-type']).toContain('text/html');
  });

  it('gera os parâmetros de query a partir dos schemas de validação', () => {
    const orders = openApiDocument.paths['/api/orders'].get;
    const names = orders.parameters.map((parameter) => parameter.name);

    expect(names).toEqual(
      expect.arrayContaining([
        'page',
        'limit',
        'from',
        'to',
        'search',
        'status',
        'sortBy',
        'sortOrder',
      ]),
    );

    const sortBy = orders.parameters.find((parameter) => parameter.name === 'sortBy');
    expect(sortBy?.schema).toMatchObject({
      enum: ['purchaseTimestamp', 'totalItemValue', 'totalFreight'],
    });
  });

  it('toda resposta documentada referencia schemas que existem', () => {
    const schemas = Object.keys(openApiDocument.components.schemas);
    const referenced = [
      ...JSON.stringify(openApiDocument).matchAll(/#\/components\/schemas\/(\w+)/g),
    ];

    for (const match of referenced) {
      expect(schemas, `schema ${match[1]} referenciado mas não definido`).toContain(match[1]);
    }
  });

  it('documenta os recortes geográficos da análise de entregas e suas referências existem', () => {
    const schemas = openApiDocument.components.schemas as Record<
      string,
      { properties?: Record<string, unknown> }
    >;

    expect(Object.keys(schemas.DeliveryAnalysisReport?.properties ?? {})).toContain('breakdowns');
    expect(Object.keys(schemas.DeliveryBreakdowns?.properties ?? {})).toEqual([
      'customerState',
      'route',
      'limitations',
    ]);
    expect(Object.keys(schemas.DeliveryGroup?.properties ?? {})).toEqual(
      expect.arrayContaining([
        'key',
        'lateDeliveryRate',
        'differenceVsNationalPp',
        'shareOfLateOrders',
      ]),
    );
    expect(schemas.DeliveryBreakdown).toBeDefined();
  });

  it('documenta os insights da análise de vendedor e suas referências existem', () => {
    const schemas = openApiDocument.components.schemas as Record<
      string,
      { properties?: Record<string, unknown> }
    >;

    expect(Object.keys(schemas.SellerAnalysisReport?.properties ?? {})).toContain('insights');
    expect(Object.keys(schemas.SellerInsights?.properties ?? {})).toEqual([
      'benchmark',
      'scoreDistribution',
      'scoreByPunctuality',
      'trend',
      'limitations',
    ]);
    expect(Object.keys(schemas.PeerComparison?.properties ?? {})).toEqual(
      expect.arrayContaining(['peerMedian', 'differenceVsMedian', 'betterThanPeersPercent']),
    );
    expect(schemas.ScoreDistribution).toBeDefined();
    expect(schemas.ScoreByPunctuality).toBeDefined();
    expect(schemas.QuarterPoint).toBeDefined();
  });

  it('documenta a análise de demanda: corpo com os dois períodos e resposta com variações', () => {
    const schemas = openApiDocument.components.schemas as Record<
      string,
      { properties?: Record<string, unknown> }
    >;
    const operation = openApiDocument.paths['/api/ai/demand-analysis'].post;

    expect(
      Object.keys(
        (operation.requestBody.content['application/json'].schema.properties ?? {}) as object,
      ),
    ).toEqual(['current', 'comparison', 'category']);
    expect(Object.keys(operation.responses)).toEqual(['200', '400', '404', '503']);
    expect(Object.keys(schemas.DemandAnalysisReport?.properties ?? {})).toEqual([
      'category',
      'totals',
      'variations',
      'sufficiency',
      'analysis',
      'degraded',
    ]);
    expect(Object.keys(schemas.DemandVariations?.properties ?? {})).toEqual([
      'current',
      'comparison',
      'overall',
      'categories',
      'series',
      'context',
      'limitations',
    ]);
    expect(schemas.DemandCategoryMove).toBeDefined();
    expect(schemas.DemandSeriesPoint).toBeDefined();
  });
});
