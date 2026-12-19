import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AiServiceNotConfiguredError } from '#src/application/ai/errors.js';
import { AI_INTERPRETATION_NOT_COMPLETED } from '#src/application/ai/degraded.js';
import type {
  DeliveryAnalysisReport,
  DeliveryAnalysisRunner,
} from '#src/application/ai/use-cases/run-delivery-analysis.js';
import { registerErrorHandling } from '#src/presentation/http/errors/error-handler.js';
import { createAiRoutes } from '#src/presentation/http/routes/ai.routes.js';

import {
  deliveryAnalysis,
  deliveryAnalysisMetrics,
  deliverySufficiency,
  emptyDeliveryBreakdowns,
} from '../../../support/fixtures/delivery-analysis.fixtures.js';

const report: DeliveryAnalysisReport = {
  metrics: deliveryAnalysisMetrics,
  breakdowns: emptyDeliveryBreakdowns,
  sufficiency: deliverySufficiency,
  analysis: deliveryAnalysis,
  degraded: null,
};

let app: FastifyInstance;

// Monta um Fastify mínimo só com a rota de IA, o tratamento central de erros e um executor falso.
// `inject` simula a requisição HTTP em memória: sem porta, sem banco, sem Ollama.
async function buildTestApp(execute: DeliveryAnalysisRunner['execute']) {
  app = Fastify();
  registerErrorHandling(app);

  await app.register(
    createAiRoutes(
      () => ({ execute }),
      () => ({ execute: vi.fn() }),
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

describe('POST /api/ai/delivery-analysis', () => {
  it('executa a análise com o período informado e devolve métricas e análise', async () => {
    const execute = vi.fn<DeliveryAnalysisRunner['execute']>().mockResolvedValue(report);
    await buildTestApp(execute);

    const response = await app.inject({
      method: 'POST',
      url: '/api/ai/delivery-analysis',
      payload: { from: '2026-01-01', to: '2026-01-31' },
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(JSON.parse(JSON.stringify(report)));

    // `from` é inclusivo; `to` vira o início do dia seguinte (limite final exclusivo).
    expect(execute).toHaveBeenCalledWith({
      from: new Date('2026-01-01T00:00:00.000Z'),
      to: new Date('2026-02-01T00:00:00.000Z'),
    });
  });

  it('devolve 200 com analysis nulo e os motivos quando a amostra é insuficiente', async () => {
    const insufficientReport: DeliveryAnalysisReport = {
      metrics: { ...deliveryAnalysisMetrics, totalDeliveredOrders: 0, onTimeDeliveryRate: null },
      breakdowns: null,
      sufficiency: {
        status: 'insufficient',
        isSufficient: false,
        reasons: ['Nenhum pedido entregue no período.'],
      },
      analysis: null,
      degraded: null,
    };
    await buildTestApp(
      vi.fn<DeliveryAnalysisRunner['execute']>().mockResolvedValue(insufficientReport),
    );

    const response = await app.inject({ method: 'POST', url: '/api/ai/delivery-analysis' });

    // Amostra insuficiente é um resultado válido do workflow, não um erro (nada de 4xx/5xx).
    expect(response.statusCode).toBe(200);
    expect(response.json().analysis).toBeNull();
    expect(response.json().sufficiency.reasons).toEqual(['Nenhum pedido entregue no período.']);
  });

  it('aceita requisição sem corpo e analisa todo o período', async () => {
    const execute = vi.fn<DeliveryAnalysisRunner['execute']>().mockResolvedValue(report);
    await buildTestApp(execute);

    const response = await app.inject({ method: 'POST', url: '/api/ai/delivery-analysis' });

    expect(response.statusCode).toBe(200);
    expect(execute).toHaveBeenCalledWith({});
  });

  it('responde 400 e não executa o workflow quando a data é inválida', async () => {
    const execute = vi.fn<DeliveryAnalysisRunner['execute']>();
    await buildTestApp(execute);

    const response = await app.inject({
      method: 'POST',
      url: '/api/ai/delivery-analysis',
      payload: { from: '01/01/2026' },
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('INVALID_BODY');
    expect(execute).not.toHaveBeenCalled();
  });

  it('responde 400 quando a data inicial é posterior à final', async () => {
    const execute = vi.fn<DeliveryAnalysisRunner['execute']>();
    await buildTestApp(execute);

    const response = await app.inject({
      method: 'POST',
      url: '/api/ai/delivery-analysis',
      payload: { from: '2026-02-01', to: '2026-01-01' },
    });

    expect(response.statusCode).toBe(400);
    expect(execute).not.toHaveBeenCalled();
  });

  it('responde 503 quando o modelo de IA não está configurado', async () => {
    const execute = vi
      .fn<DeliveryAnalysisRunner['execute']>()
      .mockRejectedValue(new AiServiceNotConfiguredError('OLLAMA_MODEL não foi configurado.'));
    await buildTestApp(execute);

    const response = await app.inject({ method: 'POST', url: '/api/ai/delivery-analysis' });

    expect(response.statusCode).toBe(503);
    // `requestId` acompanha todo erro da API; aqui só conferimos o que importa ao caso.
    expect(response.json().error).toMatchObject({
      code: 'AI_NOT_CONFIGURED',
      message: 'OLLAMA_MODEL não foi configurado.',
    });
  });

  it('devolve 200 com as métricas e degraded quando o modelo falhou', async () => {
    const degradedReport: DeliveryAnalysisReport = {
      ...report,
      analysis: null,
      degraded: AI_INTERPRETATION_NOT_COMPLETED,
    };
    await buildTestApp(
      vi.fn<DeliveryAnalysisRunner['execute']>().mockResolvedValue(degradedReport),
    );

    const response = await app.inject({ method: 'POST', url: '/api/ai/delivery-analysis' });

    expect(response.statusCode).toBe(200);
    expect(response.json().analysis).toBeNull();
    expect(response.json().degraded.reason).toContain('não foi concluída');
    expect(response.json().metrics.totalDeliveredOrders).toBe(100);
  });

  it('responde 500 para erros inesperados', async () => {
    const execute = vi
      .fn<DeliveryAnalysisRunner['execute']>()
      .mockRejectedValue(new Error('falha inesperada'));
    await buildTestApp(execute);

    const response = await app.inject({ method: 'POST', url: '/api/ai/delivery-analysis' });

    expect(response.statusCode).toBe(500);
  });
});
