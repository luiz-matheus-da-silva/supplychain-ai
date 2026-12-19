import { describe, expect, it, vi } from 'vitest';

import {
  AiServiceNotConfiguredError,
  DemandCategoryNotFoundError,
  SellerNotFoundError,
} from '#src/application/ai/errors.js';
import type { AnalysisRecordInput } from '#src/application/ai/history/analysis-history.types.js';
import {
  recordAnalysis,
  UNEXPECTED_FAILURE_MESSAGE,
} from '#src/application/ai/history/record-analysis.js';

interface Report {
  sufficiency: { status: string };
  analysis: { summary: string } | null;
  degraded: { reason: string } | null;
  note: string;
}

const completed: Report = {
  sufficiency: { status: 'sufficient' },
  analysis: { summary: 'ok' },
  degraded: null,
  note: 'x',
};

function setup(execute: (request: { from: Date }) => Promise<Report>) {
  const saved: AnalysisRecordInput[] = [];
  const save = vi.fn(async (record: AnalysisRecordInput) => {
    saved.push(record);
    return 'id-1';
  });
  const times = [new Date('2018-01-01T10:00:00Z'), new Date('2018-01-01T10:00:42Z')];
  const onError = vi.fn();
  const runner = recordAnalysis({
    workflow: 'delivery',
    runner: { execute },
    history: { save },
    model: 'qwen',
    onError,
    now: () => times.shift() ?? new Date('2018-01-01T10:01:00Z'),
  });

  return { runner, saved, save, onError };
}

describe('recordAnalysis', () => {
  it('grava a execução concluída com duração, modelo, pedido e relatório, e devolve o relatório', async () => {
    const { runner, saved } = setup(async () => completed);

    const result = await runner.execute({ from: new Date('2018-01-01T00:00:00Z') });

    expect(result).toBe(completed);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({
      workflow: 'delivery',
      status: 'completed',
      durationMs: 42_000,
      model: 'qwen',
      errorMessage: null,
      // Date vira texto ISO: JSON puro, como o banco guarda.
      request: { from: '2018-01-01T00:00:00.000Z' },
      result: completed,
    });
  });

  it('marca degraded com a mensagem controlada, mantendo o relatório', async () => {
    const degraded: Report = {
      ...completed,
      analysis: null,
      degraded: { reason: 'A interpretação por IA não foi concluída.' },
    };
    const { runner, saved } = setup(async () => degraded);

    await runner.execute({ from: new Date() });

    expect(saved[0]).toMatchObject({
      status: 'degraded',
      errorMessage: 'A interpretação por IA não foi concluída.',
      result: degraded,
    });
  });

  it('marca insufficient_data quando a amostra não bastou e o modelo não foi chamado', async () => {
    const { runner, saved } = setup(async () => ({
      ...completed,
      analysis: null,
      sufficiency: { status: 'insufficient' },
    }));

    await runner.execute({ from: new Date() });

    expect(saved[0]?.status).toBe('insufficient_data');
    expect(saved[0]?.errorMessage).toBeNull();
  });

  it('erro inesperado grava failed com mensagem genérica (sem o detalhe) e relança o original', async () => {
    const boom = new Error('connect ECONNREFUSED 10.0.0.5:5432 senha=segredo');
    const { runner, saved } = setup(async () => {
      throw boom;
    });

    await expect(runner.execute({ from: new Date() })).rejects.toBe(boom);

    expect(saved[0]).toMatchObject({
      status: 'failed',
      errorMessage: UNEXPECTED_FAILURE_MESSAGE,
      result: null,
    });
    expect(JSON.stringify(saved[0])).not.toContain('segredo');
  });

  it.each([
    ['IA não configurada', new AiServiceNotConfiguredError('sem modelo')],
    ['vendedor inexistente', new SellerNotFoundError('x')],
    ['categoria inexistente', new DemandCategoryNotFoundError('x')],
  ])('não registra erro de cliente ou de configuração (%s)', async (_label, error) => {
    const { runner, save } = setup(async () => {
      throw error;
    });

    await expect(runner.execute({ from: new Date() })).rejects.toBe(error);
    expect(save).not.toHaveBeenCalled();
  });

  it('falha ao gravar no histórico não muda a resposta: o erro vai só para o log', async () => {
    const { runner, save, onError } = setup(async () => completed);
    save.mockRejectedValueOnce(new Error('banco fora do ar'));

    await expect(runner.execute({ from: new Date() })).resolves.toBe(completed);
    expect(onError).toHaveBeenCalledWith('banco fora do ar');
  });
});
