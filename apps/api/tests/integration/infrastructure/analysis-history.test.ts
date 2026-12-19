import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import type { AnalysisRecordInput } from '#src/application/ai/history/analysis-history.types.js';
import { PostgresAnalysisHistoryRepository } from '#src/infrastructure/ai/repositories/postgres-analysis-history.repository.js';
import { pool } from '#src/infrastructure/database/connection.js';

import { prepareTestDatabase, resetTestDatabase } from '../../support/database/test-database.js';

const databaseAvailable = await prepareTestDatabase();

const record = (overrides: Partial<AnalysisRecordInput> = {}): AnalysisRecordInput => ({
  workflow: 'delivery',
  status: 'completed',
  startedAt: new Date('2018-03-01T10:00:00.000Z'),
  finishedAt: new Date('2018-03-01T10:00:30.000Z'),
  durationMs: 30_000,
  model: 'qwen2.5vl:7b',
  errorMessage: null,
  request: { from: '2018-01-01T00:00:00.000Z' },
  result: { analysis: { summary: 'Resumo do modelo.' }, metrics: { lateDeliveryRate: 10 } },
  ...overrides,
});

describe.skipIf(!databaseAvailable)('histórico de análises (PostgreSQL)', () => {
  const repository = new PostgresAnalysisHistoryRepository();

  beforeEach(async () => {
    await resetTestDatabase(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  it('grava e reabre uma análise com pedido, relatório e horários exatos (UTC)', async () => {
    const id = await repository.save(record());

    const found = await repository.findById(id);

    expect(found).toMatchObject({
      id,
      workflow: 'delivery',
      status: 'completed',
      durationMs: 30_000,
      model: 'qwen2.5vl:7b',
      errorMessage: null,
      summary: 'Resumo do modelo.',
      request: { from: '2018-01-01T00:00:00.000Z' },
      result: { analysis: { summary: 'Resumo do modelo.' }, metrics: { lateDeliveryRate: 10 } },
    });
    // timestamptz: o instante volta idêntico, sem depender do fuso do servidor.
    expect(found?.startedAt.toISOString()).toBe('2018-03-01T10:00:00.000Z');
    expect(found?.finishedAt.toISOString()).toBe('2018-03-01T10:00:30.000Z');
  });

  it('execução falha fica só em workflow_executions, sem análise', async () => {
    const id = await repository.save(
      record({
        status: 'failed',
        errorMessage: 'A análise falhou por um erro inesperado.',
        result: null,
      }),
    );

    const found = await repository.findById(id);
    const analyses = await pool.query('SELECT COUNT(*)::int AS total FROM ai_analyses');

    expect(found).toMatchObject({ status: 'failed', result: null, summary: null });
    expect(analyses.rows[0].total).toBe(0);
  });

  it('devolve null para um identificador que não existe', async () => {
    expect(await repository.findById('00000000-0000-4000-8000-000000000000')).toBeNull();
  });

  it('lista da mais recente para a mais antiga, com paginação e filtros', async () => {
    await repository.save(record({ startedAt: new Date('2018-03-01T10:00:00Z') }));
    await repository.save(
      record({ workflow: 'seller', startedAt: new Date('2018-03-02T10:00:00Z') }),
    );
    await repository.save(
      record({
        workflow: 'demand',
        status: 'degraded',
        errorMessage: 'A interpretação por IA não foi concluída.',
        startedAt: new Date('2018-03-03T10:00:00Z'),
      }),
    );

    const all = await repository.list({ page: 1, limit: 2 });
    expect(all.data.map((item) => item.workflow)).toEqual(['demand', 'seller']);
    expect(all.pagination).toEqual({ page: 1, limit: 2, totalItems: 3, totalPages: 2 });

    const second = await repository.list({ page: 2, limit: 2 });
    expect(second.data.map((item) => item.workflow)).toEqual(['delivery']);

    const degraded = await repository.list({ page: 1, limit: 20, status: 'degraded' });
    expect(degraded.data).toHaveLength(1);
    expect(degraded.data[0]).toMatchObject({
      workflow: 'demand',
      errorMessage: 'A interpretação por IA não foi concluída.',
    });

    const sellers = await repository.list({ page: 1, limit: 20, workflow: 'seller' });
    expect(sellers.data).toHaveLength(1);
  });

  it('a listagem traz o resumo do modelo mas não o relatório inteiro', async () => {
    await repository.save(record());

    const [item] = (await repository.list({ page: 1, limit: 20 })).data;

    expect(item?.summary).toBe('Resumo do modelo.');
    expect(item).not.toHaveProperty('result');
  });
});
