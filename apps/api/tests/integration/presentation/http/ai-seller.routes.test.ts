import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AiServiceNotConfiguredError, SellerNotFoundError } from '#src/application/ai/errors.js';
import { AI_INTERPRETATION_NOT_COMPLETED } from '#src/application/ai/degraded.js';
import type {
  SellerAnalysisReport,
  SellerAnalysisRunner,
} from '#src/application/ai/use-cases/run-seller-analysis.js';
import { registerErrorHandling } from '#src/presentation/http/errors/error-handler.js';
import { createAiRoutes } from '#src/presentation/http/routes/ai.routes.js';

import {
  emptySellerInsights,
  sellerAnalysis,
  sellerMetrics,
  sellerSufficiency,
} from '../../../support/fixtures/seller-analysis.fixtures.js';

const report: SellerAnalysisReport = {
  metrics: sellerMetrics,
  insights: emptySellerInsights,
  sufficiency: sellerSufficiency,
  analysis: sellerAnalysis,
  degraded: null,
};

let app: FastifyInstance;

// Fastify mínimo com a rota de IA e um executor de vendedor falso (o de entregas não é usado aqui).
async function buildTestApp(execute: SellerAnalysisRunner['execute']) {
  app = Fastify();
  registerErrorHandling(app);

  await app.register(
    createAiRoutes(
      () => ({ execute: vi.fn() }),
      () => ({ execute }),
      () => ({ execute: vi.fn() }),
    ),
    { prefix: '/api' },
  );
  await app.ready();

  return app;
}

afterEach(async () => {
  await app.close();
});

describe('POST /api/ai/seller-analysis', () => {
  it('executa a análise do vendedor e converte o período (fim exclusivo)', async () => {
    const execute = vi.fn<SellerAnalysisRunner['execute']>().mockResolvedValue(report);
    await buildTestApp(execute);

    const response = await app.inject({
      method: 'POST',
      url: '/api/ai/seller-analysis',
      payload: { sellerId: 'seller-1', from: '2026-01-01', to: '2026-01-31' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(JSON.parse(JSON.stringify(report)));
    expect(execute).toHaveBeenCalledWith({
      sellerId: 'seller-1',
      from: new Date('2026-01-01T00:00:00.000Z'),
      to: new Date('2026-02-01T00:00:00.000Z'),
    });
  });

  it('aceita só o sellerId e analisa todo o período', async () => {
    const execute = vi.fn<SellerAnalysisRunner['execute']>().mockResolvedValue(report);
    await buildTestApp(execute);

    const response = await app.inject({
      method: 'POST',
      url: '/api/ai/seller-analysis',
      payload: { sellerId: 'seller-1' },
    });

    expect(response.statusCode).toBe(200);
    expect(execute).toHaveBeenCalledWith({ sellerId: 'seller-1' });
  });

  it('devolve 200 com analysis nulo quando o volume é insuficiente', async () => {
    const insufficient: SellerAnalysisReport = {
      metrics: { ...sellerMetrics, totalOrders: 0 },
      insights: null,
      sufficiency: {
        status: 'insufficient',
        isSufficient: false,
        reasons: ['Nenhum pedido do vendedor no período.'],
      },
      analysis: null,
      degraded: null,
    };
    await buildTestApp(vi.fn<SellerAnalysisRunner['execute']>().mockResolvedValue(insufficient));

    const response = await app.inject({
      method: 'POST',
      url: '/api/ai/seller-analysis',
      payload: { sellerId: 'seller-1' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().analysis).toBeNull();
  });

  it.each([
    ['sem corpo', undefined],
    ['sem sellerId', { from: '2026-01-01' }],
    ['com sellerId vazio', { sellerId: '  ' }],
    ['com data inválida', { sellerId: 'seller-1', from: '01/01/2026' }],
    ['com data inicial posterior à final', { sellerId: 's', from: '2026-02-01', to: '2026-01-01' }],
  ])('responde 400 e não executa o workflow %s', async (_label, payload) => {
    const execute = vi.fn<SellerAnalysisRunner['execute']>();
    await buildTestApp(execute);

    const response = await app.inject({
      method: 'POST',
      url: '/api/ai/seller-analysis',
      ...(payload !== undefined && { payload }),
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('INVALID_BODY');
    expect(execute).not.toHaveBeenCalled();
  });

  it('responde 404 quando o vendedor não existe', async () => {
    await buildTestApp(
      vi.fn<SellerAnalysisRunner['execute']>().mockRejectedValue(new SellerNotFoundError('x')),
    );

    const response = await app.inject({
      method: 'POST',
      url: '/api/ai/seller-analysis',
      payload: { sellerId: 'x' },
    });

    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe('SELLER_NOT_FOUND');
  });

  it('responde 503 quando o modelo não está configurado', async () => {
    await buildTestApp(
      vi
        .fn<SellerAnalysisRunner['execute']>()
        .mockRejectedValue(new AiServiceNotConfiguredError('OLLAMA_MODEL não foi configurado.')),
    );

    const response = await app.inject({
      method: 'POST',
      url: '/api/ai/seller-analysis',
      payload: { sellerId: 'seller-1' },
    });

    expect(response.statusCode).toBe(503);
    expect(response.json().error.code).toBe('AI_NOT_CONFIGURED');
  });

  it('devolve 200 com os indicadores e degraded quando o modelo falhou', async () => {
    const degradedReport: SellerAnalysisReport = {
      ...report,
      analysis: null,
      degraded: AI_INTERPRETATION_NOT_COMPLETED,
    };
    await buildTestApp(vi.fn<SellerAnalysisRunner['execute']>().mockResolvedValue(degradedReport));

    const response = await app.inject({
      method: 'POST',
      url: '/api/ai/seller-analysis',
      payload: { sellerId: 'seller-1' },
    });

    // Falha do modelo não é erro HTTP: as métricas determinísticas continuam úteis.
    expect(response.statusCode).toBe(200);
    expect(response.json().analysis).toBeNull();
    expect(response.json().degraded.reason).toContain('não foi concluída');
    expect(response.json().metrics.sellerId).toBe('seller-1');
  });

  it('responde 500 para erros inesperados', async () => {
    await buildTestApp(
      vi.fn<SellerAnalysisRunner['execute']>().mockRejectedValue(new Error('falha inesperada')),
    );

    const response = await app.inject({
      method: 'POST',
      url: '/api/ai/seller-analysis',
      payload: { sellerId: 'seller-1' },
    });

    expect(response.statusCode).toBe(500);
  });
});
