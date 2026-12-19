import { describe, expect, it } from 'vitest';

import {
  createDemandAnalysisGraph,
  routeAfterDemandSufficiency,
} from '#src/application/ai/demand-analysis/demand-analysis.graph.js';
import { InvalidDemandAnalysisOutputError } from '#src/application/ai/errors.js';

import { createFakeDemandAnalysisChain } from '../../../../support/fakes/fake-demand-analysis-chain.js';
import { createFakeDemandInsightsRepository } from '../../../../support/fakes/fake-demand-insights-repository.js';
import {
  demandAnalysis,
  demandCategoryRows,
  demandMonthRows,
  demandRequest,
  smallComparisonMonthRows,
  thinCoverageMonthRows,
} from '../../../../support/fixtures/demand-analysis.fixtures.js';

// Monta o grafo com dependências falsas; cada teste usa a sua própria montagem.
function setup(monthRows = demandMonthRows) {
  const repo = createFakeDemandInsightsRepository(monthRows, demandCategoryRows);
  const fakeChain = createFakeDemandAnalysisChain(demandAnalysis);

  const graph = createDemandAnalysisGraph({
    demandRepository: repo.repository,
    chain: fakeChain.chain,
  });

  return { graph, repo, fakeChain };
}

describe('DemandAnalysisGraph', () => {
  it('coleta totais e categorias, calcula as variações em código, analisa e finaliza o State', async () => {
    const { graph, repo } = setup();

    const result = await graph.invoke({ request: demandRequest });

    expect(repo.getMonthRows).toHaveBeenCalledWith({
      periods: { current: demandRequest.current, comparison: demandRequest.comparison },
    });
    expect(repo.getCategoryRows).toHaveBeenCalledWith({
      current: demandRequest.current,
      comparison: demandRequest.comparison,
    });

    expect(result.totals?.current).toMatchObject({ orders: 300, items: 360, revenue: 36000 });
    expect(result.totals?.comparison).toMatchObject({ orders: 200, items: 240 });
    expect(result.sufficiency?.status).toBe('sufficient');
    expect(result.variations?.overall.items).toMatchObject({ change: 120, changePercent: 50 });
    expect(result.variations?.overall.direction).toBe('growth');
    expect(result.variations?.categories?.topGainers[0]?.category).toBe('cama_mesa_banho');
    expect(result.analysis).toEqual(demandAnalysis);
    expect(result.status).toBe('completed');
    expect(result.error).toBeNull();
  });

  it('envia ao modelo as variações SEM a série mensal e as ressalvas como lista', async () => {
    const { graph, fakeChain } = setup();

    await graph.invoke({ request: demandRequest });

    const input = fakeChain.invoke.mock.calls[0]?.[0];
    expect(input?.scope).toBe('todas as categorias');

    const sent = JSON.parse(input?.variations ?? '{}') as Record<string, unknown>;
    expect(sent).toHaveProperty('overall');
    expect(sent).toHaveProperty('categories');
    expect(sent).toHaveProperty('context');
    // A série é do gráfico da tela; as ressalvas vão em campo próprio.
    expect(sent).not.toHaveProperty('series');
    expect(sent).not.toHaveProperty('limitations');
    expect(input?.limitations).toMatch(/^- Análise histórica descreve o que aconteceu/);
    // Compacto: sem indentação.
    expect(input?.variations).not.toContain('\n');
  });

  it('com categoria filtrada, pula a coleta por categoria e não calcula ranking', async () => {
    const { graph, repo, fakeChain } = setup();

    const result = await graph.invoke({
      request: { ...demandRequest, category: 'cama_mesa_banho' },
    });

    expect(repo.getMonthRows).toHaveBeenCalledWith({
      periods: { current: demandRequest.current, comparison: demandRequest.comparison },
      category: 'cama_mesa_banho',
    });
    expect(repo.getCategoryRows).not.toHaveBeenCalled();
    expect(result.variations?.categories).toBeNull();
    expect(result.status).toBe('completed');
    expect(fakeChain.invoke.mock.calls[0]?.[0].scope).toBe('somente a categoria "cama_mesa_banho"');
  });

  it('com período sem volume, termina sem IA, sem consultar categorias e sem calcular variação', async () => {
    const { graph, repo, fakeChain } = setup(smallComparisonMonthRows);

    const result = await graph.invoke({ request: demandRequest });

    expect(result.sufficiency?.status).toBe('insufficient');
    expect(result.sufficiency?.reasons[0]).toMatch(/^Período de comparação: 12 itens vendidos/);
    expect(result.variations).toBeNull();
    expect(result.analysis).toBeNull();
    expect(result.status).toBe('insufficient_data');
    expect(fakeChain.invoke).not.toHaveBeenCalled();
    expect(repo.getCategoryRows).not.toHaveBeenCalled();
  });

  it('com cobertura incompleta ainda analisa, levando a ressalva ao modelo', async () => {
    const { graph, fakeChain } = setup(thinCoverageMonthRows);

    const result = await graph.invoke({ request: demandRequest });

    expect(result.sufficiency?.status).toBe('limited');
    expect(result.status).toBe('completed');
    expect(fakeChain.invoke.mock.calls[0]?.[0].limitations).toMatch(/só 20 de 31 dias têm pedidos/);
  });

  it('tenta de novo quando a saída é inválida e conclui na segunda tentativa', async () => {
    const { graph, fakeChain } = setup();
    fakeChain.invoke
      .mockRejectedValueOnce(new InvalidDemandAnalysisOutputError('JSON fora do schema'))
      .mockResolvedValueOnce(demandAnalysis);

    const result = await graph.invoke({ request: demandRequest });

    expect(fakeChain.invoke).toHaveBeenCalledTimes(2);
    expect(result.status).toBe('completed');
    expect(result.analysis).toEqual(demandAnalysis);
  });

  it('falha de forma controlada depois de duas saídas inválidas, mantendo as variações', async () => {
    const { graph, fakeChain } = setup();
    fakeChain.invoke.mockRejectedValue(new InvalidDemandAnalysisOutputError('inválido'));

    const result = await graph.invoke({ request: demandRequest });

    expect(fakeChain.invoke).toHaveBeenCalledTimes(2);
    expect(result.status).toBe('failed');
    expect(result.error).toMatch(/Saída inválida após 2 tentativas: inválido/);
    expect(result.analysis).toBeNull();
    expect(result.variations).not.toBeNull();
  });

  it('não tenta de novo quando o modelo está indisponível', async () => {
    const { graph, fakeChain } = setup();
    fakeChain.invoke.mockRejectedValue(new Error('connect ECONNREFUSED'));

    const result = await graph.invoke({ request: demandRequest });

    expect(fakeChain.invoke).toHaveBeenCalledTimes(1);
    expect(result.status).toBe('failed');
    expect(result.error).toMatch(/Falha na comunicação com o modelo: connect ECONNREFUSED/);
  });

  describe('validação da resposta do modelo', () => {
    const withText = (summary: string) => ({ ...demandAnalysis, summary });

    it('trata percentual inventado como saída inválida: tenta de novo e conclui com a resposta certa', async () => {
      const { graph, fakeChain } = setup();
      fakeChain.invoke
        .mockResolvedValueOnce(withText('Os itens cresceram 73,5%.'))
        .mockResolvedValueOnce(withText('Os itens cresceram 50%.'));

      const result = await graph.invoke({ request: demandRequest });

      expect(fakeChain.invoke).toHaveBeenCalledTimes(2);
      expect(result.status).toBe('completed');
      expect(result.analysis?.summary).toBe('Os itens cresceram 50%.');
    });

    it('degrada quando o modelo insiste em tom de previsão, e o motivo fica no erro', async () => {
      const { graph, fakeChain } = setup();
      fakeChain.invoke.mockResolvedValue(withText('A demanda vai crescer no próximo semestre.'));

      const result = await graph.invoke({ request: demandRequest });

      expect(fakeChain.invoke).toHaveBeenCalledTimes(2);
      expect(result.status).toBe('failed');
      expect(result.error).toMatch(/Tom de previsão/);
      expect(result.analysis).toBeNull();
    });

    it('rejeita quantidade inventada, como pedidos por categoria que a aplicação nunca calculou', async () => {
      const { graph, fakeChain } = setup();
      fakeChain.invoke.mockResolvedValue(withText('A categoria cresceu 4314 pedidos.'));

      const result = await graph.invoke({ request: demandRequest });

      expect(result.status).toBe('failed');
      expect(result.error).toMatch(/Quantidades fora dos números calculados: 4314 pedidos/);
    });

    it('rejeita categoria que não estava nos dados', async () => {
      const { graph, fakeChain } = setup();
      fakeChain.invoke.mockResolvedValue(withText('A categoria brinquedos_jogos explodiu.'));

      const result = await graph.invoke({ request: demandRequest });

      expect(result.status).toBe('failed');
      expect(result.error).toMatch(/Categorias que não estavam nos dados: brinquedos_jogos/);
    });
  });

  it('propaga o erro do banco, que não é "amostra insuficiente"', async () => {
    const { graph, repo } = setup();
    repo.getMonthRows.mockRejectedValue(new Error('banco fora do ar'));

    await expect(graph.invoke({ request: demandRequest })).rejects.toThrow('banco fora do ar');
  });
});

describe('routeAfterDemandSufficiency', () => {
  const stateOf = (status: 'sufficient' | 'limited' | 'insufficient', category?: string) =>
    ({
      request: { ...demandRequest, ...(category ? { category } : {}) },
      sufficiency: { status, isSufficient: status !== 'insufficient', reasons: [] },
    }) as unknown as Parameters<typeof routeAfterDemandSufficiency>[0];

  it('insuficiente vai ao relatório sem IA, com ou sem categoria', () => {
    expect(routeAfterDemandSufficiency(stateOf('insufficient'))).toBe('insufficient');
    expect(routeAfterDemandSufficiency(stateOf('insufficient', 'a'))).toBe('insufficient');
  });

  it('suficiente e limitada coletam categorias; com categoria filtrada pulam a coleta', () => {
    expect(routeAfterDemandSufficiency(stateOf('sufficient'))).toBe('breakdown');
    expect(routeAfterDemandSufficiency(stateOf('limited'))).toBe('breakdown');
    expect(routeAfterDemandSufficiency(stateOf('sufficient', 'a'))).toBe('compute');
  });
});
