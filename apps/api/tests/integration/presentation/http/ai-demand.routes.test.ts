import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  AiServiceNotConfiguredError,
  DemandCategoryNotFoundError,
} from '#src/application/ai/errors.js';
import { AI_INTERPRETATION_NOT_COMPLETED } from '#src/application/ai/degraded.js';
import type {
  DemandAnalysisReport,
  DemandAnalysisRunner,
} from '#src/application/ai/use-cases/run-demand-analysis.js';
import { registerErrorHandling } from '#src/presentation/http/errors/error-handler.js';
import { createAiRoutes } from '#src/presentation/http/routes/ai.routes.js';

import { demandAnalysis } from '../../../support/fixtures/demand-analysis.fixtures.js';

const payload = {
  current: { from: '2018-01-01', to: '2018-01-31' },
  comparison: { from: '2017-01-01', to: '2017-01-31' },
};

const report = {
  category: null,
  totals: {},
  variations: null,
  sufficiency: { status: 'sufficient', isSufficient: true, reasons: [] },
  analysis: demandAnalysis,
  degraded: null,
} as unknown as DemandAnalysisReport;

let app: FastifyInstance;

// Fastify mínimo com a rota de IA e um executor de demanda falso (os outros não são usados aqui).
async function buildTestApp(execute: DemandAnalysisRunner['execute']) {
  app = Fastify();
  registerErrorHandling(app);

  await app.register(
    createAiRoutes(
      () => ({ execute: vi.fn() }),
      () => ({ execute: vi.fn() }),
      () => ({ execute }),
    ),
    { prefix: '/api' },
  );
  await app.ready();

  return app;
}

afterEach(async () => {
  await app.close();
});

const post = (body?: unknown) =>
  app.inject({
    method: 'POST',
    url: '/api/ai/demand-analysis',
    ...(body !== undefined && { payload: body as object }),
  });

describe('POST /api/ai/demand-analysis', () => {
  it('executa a análise e converte os dois períodos (fim exclusivo)', async () => {
    const execute = vi.fn<DemandAnalysisRunner['execute']>().mockResolvedValue(report);
    await buildTestApp(execute);

    const response = await post(payload);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual(JSON.parse(JSON.stringify(report)));
    expect(execute).toHaveBeenCalledWith({
      current: {
        from: new Date('2018-01-01T00:00:00.000Z'),
        to: new Date('2018-02-01T00:00:00.000Z'),
      },
      comparison: {
        from: new Date('2017-01-01T00:00:00.000Z'),
        to: new Date('2017-02-01T00:00:00.000Z'),
      },
    });
  });

  it('repassa a categoria quando ela vem no corpo', async () => {
    const execute = vi.fn<DemandAnalysisRunner['execute']>().mockResolvedValue(report);
    await buildTestApp(execute);

    await post({ ...payload, category: 'cama_mesa_banho' });

    expect(execute).toHaveBeenCalledWith(expect.objectContaining({ category: 'cama_mesa_banho' }));
  });

  it.each([
    ['sem corpo', undefined],
    ['sem o período de comparação', { current: payload.current }],
    ['com data inválida', { ...payload, current: { from: '01/01/2018', to: '2018-01-31' } }],
    [
      'com data inicial posterior à final',
      { ...payload, current: { from: '2018-02-01', to: '2018-01-01' } },
    ],
    [
      'com período menor que o mínimo',
      { ...payload, current: { from: '2018-01-01', to: '2018-01-03' } },
    ],
    [
      'com períodos sobrepostos',
      { ...payload, comparison: { from: '2018-01-15', to: '2018-02-20' } },
    ],
    ['com categoria vazia', { ...payload, category: '  ' }],
  ])('responde 400 e não executa o workflow %s', async (_label, body) => {
    const execute = vi.fn<DemandAnalysisRunner['execute']>();
    await buildTestApp(execute);

    const response = await post(body);

    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe('INVALID_BODY');
    expect(execute).not.toHaveBeenCalled();
  });

  it('responde 404 CATEGORY_NOT_FOUND quando a categoria não existe', async () => {
    await buildTestApp(
      vi
        .fn<DemandAnalysisRunner['execute']>()
        .mockRejectedValue(new DemandCategoryNotFoundError('inexistente')),
    );

    const response = await post({ ...payload, category: 'inexistente' });

    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe('CATEGORY_NOT_FOUND');
  });

  it('responde 503 quando o modelo não está configurado', async () => {
    await buildTestApp(
      vi
        .fn<DemandAnalysisRunner['execute']>()
        .mockRejectedValue(new AiServiceNotConfiguredError('OLLAMA_MODEL não foi configurado.')),
    );

    const response = await post(payload);

    expect(response.statusCode).toBe(503);
    expect(response.json().error.code).toBe('AI_NOT_CONFIGURED');
  });

  it('devolve 200 com analysis nulo e degraded quando o modelo falhou', async () => {
    const degraded = { ...report, analysis: null, degraded: AI_INTERPRETATION_NOT_COMPLETED };
    await buildTestApp(vi.fn<DemandAnalysisRunner['execute']>().mockResolvedValue(degraded));

    const response = await post(payload);

    expect(response.statusCode).toBe(200);
    expect(response.json().analysis).toBeNull();
    expect(response.json().degraded.reason).toContain('não foi concluída');
  });

  it('responde 500 para erros inesperados', async () => {
    await buildTestApp(
      vi.fn<DemandAnalysisRunner['execute']>().mockRejectedValue(new Error('falha inesperada')),
    );

    expect((await post(payload)).statusCode).toBe(500);
  });
});
