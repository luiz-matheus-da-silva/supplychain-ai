import { describe, expect, it } from 'vitest';

import type { AnalysisDetail } from '#src/application/ai/history/analysis-history.types.js';
import type { DeliveryAnalysisReport } from '#src/application/ai/use-cases/run-delivery-analysis.js';
import { buildApp } from '#src/presentation/http/app.js';

import { createFakeAnalysisHistoryRepository } from '../../../support/fakes/fake-analysis-history-repository.js';

const ID = '3f2b8c1e-9d4a-4e6b-8c7a-1b2c3d4e5f60';

const detail: AnalysisDetail = {
  id: ID,
  workflow: 'delivery',
  status: 'completed',
  startedAt: new Date('2018-03-01T10:00:00.000Z'),
  finishedAt: new Date('2018-03-01T10:00:30.000Z'),
  durationMs: 30_000,
  model: 'qwen2.5vl:7b',
  errorMessage: null,
  summary: 'Resumo.',
  request: {},
  result: { analysis: { summary: 'Resumo.' } },
};

function setup() {
  const history = createFakeAnalysisHistoryRepository();
  const app = buildApp({ analysisHistoryRepository: history });
  return { app, history };
}

describe('GET /api/ai/analyses', () => {
  it('lista com paginação e repassa os filtros', async () => {
    const { app, history } = setup();
    history.list.mockResolvedValue({
      data: [],
      pagination: { page: 2, limit: 5, totalItems: 0, totalPages: 0 },
    });

    const response = await app.inject({
      method: 'GET',
      url: '/api/ai/analyses?page=2&limit=5&workflow=seller&status=degraded',
    });

    expect(response.statusCode).toBe(200);
    expect(history.list).toHaveBeenCalledWith({
      page: 2,
      limit: 5,
      workflow: 'seller',
      status: 'degraded',
    });
    await app.close();
  });

  it.each(['workflow=outro', 'status=nope', 'page=0', 'limit=101'])(
    'responde 400 para %s',
    async (query) => {
      const { app, history } = setup();

      const response = await app.inject({ method: 'GET', url: `/api/ai/analyses?${query}` });

      expect(response.statusCode).toBe(400);
      expect(response.json().error.code).toBe('INVALID_QUERY');
      expect(history.list).not.toHaveBeenCalled();
      await app.close();
    },
  );
});

describe('GET /api/ai/analyses/:id', () => {
  it('abre uma análise anterior pelo identificador', async () => {
    const { app, history } = setup();
    history.findById.mockResolvedValue(detail);

    const response = await app.inject({ method: 'GET', url: `/api/ai/analyses/${ID}` });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({
      id: ID,
      status: 'completed',
      durationMs: 30_000,
      startedAt: '2018-03-01T10:00:00.000Z',
      result: { analysis: { summary: 'Resumo.' } },
    });
    await app.close();
  });

  it('responde 404 quando o identificador não existe', async () => {
    const { app, history } = setup();
    history.findById.mockResolvedValue(null);

    const response = await app.inject({ method: 'GET', url: `/api/ai/analyses/${ID}` });

    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe('ANALYSIS_NOT_FOUND');
    await app.close();
  });

  it('responde 400 para um identificador que não é UUID, sem consultar o banco', async () => {
    const { app, history } = setup();

    const response = await app.inject({ method: 'GET', url: '/api/ai/analyses/abc' });

    expect(response.statusCode).toBe(400);
    expect(history.findById).not.toHaveBeenCalled();
    await app.close();
  });
});

describe('gravação no histórico pelo POST de IA', () => {
  it('grava a execução quando o executor e o histórico são injetados', async () => {
    const history = createFakeAnalysisHistoryRepository();
    const report = {
      metrics: {},
      breakdowns: null,
      sufficiency: { status: 'sufficient', isSufficient: true, reasons: [] },
      analysis: { summary: 'ok' },
      degraded: null,
    } as unknown as DeliveryAnalysisReport;
    const app = buildApp({
      analysisHistoryRepository: history,
      deliveryAnalysisRunner: { execute: async () => report },
    });

    const response = await app.inject({
      method: 'POST',
      url: '/api/ai/delivery-analysis',
      payload: {},
    });

    expect(response.statusCode).toBe(200);
    expect(history.save).toHaveBeenCalledTimes(1);
    expect(history.save.mock.calls[0]?.[0]).toMatchObject({
      workflow: 'delivery',
      status: 'completed',
    });
    await app.close();
  });

  it('a resposta sai normalmente mesmo se o histórico falhar', async () => {
    const history = createFakeAnalysisHistoryRepository();
    history.save.mockRejectedValue(new Error('banco fora do ar'));
    const report = {
      sufficiency: { status: 'sufficient' },
      analysis: { summary: 'ok' },
      degraded: null,
    } as unknown as DeliveryAnalysisReport;
    const app = buildApp({
      analysisHistoryRepository: history,
      deliveryAnalysisRunner: { execute: async () => report },
    });

    const response = await app.inject({
      method: 'POST',
      url: '/api/ai/delivery-analysis',
      payload: {},
    });

    expect(response.statusCode).toBe(200);
    expect(response.json().analysis.summary).toBe('ok');
    await app.close();
  });
});
