import { describe, expect, it, vi } from 'vitest';

import { AI_INTERPRETATION_NOT_COMPLETED } from '#src/application/ai/degraded.js';
import { createDemandAnalysisGraph } from '#src/application/ai/demand-analysis/demand-analysis.graph.js';
import {
  DemandCategoryNotFoundError,
  InvalidDemandAnalysisOutputError,
} from '#src/application/ai/errors.js';
import { RunDemandAnalysis } from '#src/application/ai/use-cases/run-demand-analysis.js';

import { createFakeDemandAnalysisChain } from '../../../../support/fakes/fake-demand-analysis-chain.js';
import { createFakeDemandInsightsRepository } from '../../../../support/fakes/fake-demand-insights-repository.js';
import {
  demandAnalysis,
  demandCategoryRows,
  demandMonthRows,
  demandRequest,
  smallComparisonMonthRows,
} from '../../../../support/fixtures/demand-analysis.fixtures.js';

// Usa o grafo REAL com dependências falsas: testa o caso de uso de ponta a ponta.
function setup(monthRows = demandMonthRows, onDegraded?: (detail: string) => void) {
  const repo = createFakeDemandInsightsRepository(monthRows, demandCategoryRows);
  const fakeChain = createFakeDemandAnalysisChain(demandAnalysis);
  const graph = createDemandAnalysisGraph({
    demandRepository: repo.repository,
    chain: fakeChain.chain,
  });

  return { runner: new RunDemandAnalysis(graph, repo.repository, onDegraded), repo, fakeChain };
}

describe('RunDemandAnalysis', () => {
  it('devolve totais, variações, suficiência e análise, sem campos de controle do State', async () => {
    const { runner } = setup();

    const report = await runner.execute(demandRequest);

    expect(Object.keys(report).sort()).toEqual([
      'analysis',
      'category',
      'degraded',
      'sufficiency',
      'totals',
      'variations',
    ]);
    expect(report.category).toBeNull();
    expect(report.totals.current.items).toBe(360);
    expect(report.variations?.overall.direction).toBe('growth');
    expect(report.sufficiency.status).toBe('sufficient');
    expect(report.analysis).toEqual(demandAnalysis);
    expect(report.degraded).toBeNull();
  });

  it('com volume insuficiente devolve os totais, sem variações nem análise, e sem chamar o modelo', async () => {
    const { runner, fakeChain } = setup(smallComparisonMonthRows);

    const report = await runner.execute(demandRequest);

    expect(report.sufficiency.status).toBe('insufficient');
    expect(report.totals.comparison.items).toBe(12);
    expect(report.variations).toBeNull();
    expect(report.analysis).toBeNull();
    expect(report.degraded).toBeNull();
    expect(fakeChain.invoke).not.toHaveBeenCalled();
  });

  it('quando o modelo falha devolve 200 degradado, mantém as variações e registra o detalhe só no log', async () => {
    const onDegraded = vi.fn();
    const { runner, fakeChain } = setup(demandMonthRows, onDegraded);
    fakeChain.invoke.mockRejectedValue(new InvalidDemandAnalysisOutputError('JSON quebrado'));

    const report = await runner.execute(demandRequest);

    expect(report.analysis).toBeNull();
    expect(report.degraded).toEqual(AI_INTERPRETATION_NOT_COMPLETED);
    expect(report.variations?.overall.items.change).toBe(120);
    expect(onDegraded).toHaveBeenCalledWith(expect.stringContaining('JSON quebrado'));
    // O detalhe técnico nunca vai na resposta.
    expect(JSON.stringify(report)).not.toContain('JSON quebrado');
  });

  it('confere a categoria antes do grafo: inexistente é erro, e nada é consultado', async () => {
    const { runner, repo, fakeChain } = setup();
    repo.categoryExists.mockResolvedValue(false);

    await expect(
      runner.execute({ ...demandRequest, category: 'nao_existe' }),
    ).rejects.toBeInstanceOf(DemandCategoryNotFoundError);

    expect(repo.categoryExists).toHaveBeenCalledWith('nao_existe');
    expect(repo.getMonthRows).not.toHaveBeenCalled();
    expect(fakeChain.invoke).not.toHaveBeenCalled();
  });

  it('com categoria existente analisa só ela e a devolve no relatório', async () => {
    const { runner, repo } = setup();

    const report = await runner.execute({ ...demandRequest, category: 'cama_mesa_banho' });

    expect(repo.categoryExists).toHaveBeenCalledWith('cama_mesa_banho');
    expect(report.category).toBe('cama_mesa_banho');
    expect(report.variations?.categories).toBeNull();
  });

  it('sem categoria nem consulta a existência', async () => {
    const { runner, repo } = setup();

    await runner.execute(demandRequest);

    expect(repo.categoryExists).not.toHaveBeenCalled();
  });
});
