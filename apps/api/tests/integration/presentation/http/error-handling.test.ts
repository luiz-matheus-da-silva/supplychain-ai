import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';

import { buildApp } from '#src/presentation/http/app.js';

import {
  createFakeOrdersRepository,
  createFakeProductsRepository,
  createFakeSellersRepository,
  createFakeStatsRepository,
} from '../../../support/fakes/fake-repositories.js';

let app: FastifyInstance;

afterEach(async () => {
  await app.close();
});

function buildTestApp(overrides: Parameters<typeof buildApp>[0] = {}) {
  app = buildApp({
    ordersRepository: createFakeOrdersRepository().repository,
    productsRepository: createFakeProductsRepository().repository,
    sellersRepository: createFakeSellersRepository().repository,
    analyticsRepository: createFakeStatsRepository().repository,
    ...overrides,
  });

  return app;
}

describe('tratamento central de erros', () => {
  it('não expõe mensagem interna nem stack trace em erros inesperados', async () => {
    const stats = createFakeStatsRepository();
    stats.getDashboardSummary.mockRejectedValue(
      new Error('connection to server at "10.0.0.5" failed: password authentication'),
    );
    buildTestApp({ analyticsRepository: stats.repository });

    const response = await app.inject({ method: 'GET', url: '/api/dashboard/summary' });

    expect(response.statusCode).toBe(500);
    expect(response.json().error).toMatchObject({
      code: 'INTERNAL_ERROR',
      message: 'Erro interno do servidor.',
    });

    // Nada do erro original (host, senha, stack) pode vazar para o cliente.
    expect(response.body).not.toContain('10.0.0.5');
    expect(response.body).not.toContain('password');
    expect(response.body).not.toContain('at ');
    expect(response.body).not.toContain('stack');
  });

  it('responde 404 no formato padrão para rotas inexistentes', async () => {
    buildTestApp();

    const response = await app.inject({ method: 'GET', url: '/api/nao-existe' });

    expect(response.statusCode).toBe(404);
    expect(response.json().error).toMatchObject({ code: 'ROUTE_NOT_FOUND' });
  });

  it('responde 400 genérico para JSON malformado', async () => {
    buildTestApp();

    const response = await app.inject({
      method: 'POST',
      url: '/api/ai/delivery-analysis',
      headers: { 'content-type': 'application/json' },
      payload: '{ isto não é json',
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error).toMatchObject({ code: 'BAD_REQUEST' });
  });

  it('inclui no erro o mesmo requestId devolvido no cabeçalho', async () => {
    buildTestApp();

    const response = await app.inject({ method: 'GET', url: '/api/orders?page=0' });

    expect(response.json().error.requestId).toBe(response.headers['x-request-id']);
  });
});

describe('correlation ID (x-request-id)', () => {
  it('gera um id quando o cliente não envia', async () => {
    buildTestApp();

    const response = await app.inject({ method: 'GET', url: '/health' });

    expect(response.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('reaproveita o id enviado pelo cliente', async () => {
    buildTestApp();

    const response = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-request-id': 'frontend-abc.123' },
    });

    expect(response.headers['x-request-id']).toBe('frontend-abc.123');
  });

  it('descarta ids suspeitos (evita injeção de texto nos logs) e gera outro', async () => {
    buildTestApp();

    const response = await app.inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-request-id': 'x\nINJECTED {"level":60}' },
    });

    expect(response.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('o id aparece nos logs estruturados da requisição', async () => {
    const lines: string[] = [];
    const stream = { write: (line: string) => void lines.push(line) };

    // Logger real do pino gravando num array, para inspecionar o JSON emitido.
    const { default: pino } = await import('pino');
    buildTestApp({ loggerInstance: pino({ level: 'info' }, stream) });

    await app.inject({ method: 'GET', url: '/health', headers: { 'x-request-id': 'trace-42' } });

    const entries = lines.map((line) => JSON.parse(line) as { reqId?: string; msg?: string });
    expect(entries.some((entry) => entry.reqId === 'trace-42')).toBe(true);
  });
});
