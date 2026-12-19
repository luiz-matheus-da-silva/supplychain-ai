import { describe, expect, it } from 'vitest';

import {
  InvalidSellerAnalysisOutputError,
  SellerNotFoundError,
} from '#src/application/ai/errors.js';
import { createSellerAnalysisGraph } from '#src/application/ai/seller-analysis/seller-analysis.graph.js';

import { createFakeSellersRepository } from '../../../../support/fakes/fake-repositories.js';
import { createFakeSellerInsightsRepository } from '../../../../support/fakes/fake-seller-insights-repository.js';
import { createFakeSellerAnalysisChain } from '../../../../support/fakes/fake-seller-analysis-chain.js';
import {
  emptySellerInsights,
  sellerAnalysis,
  sellerMetrics,
  sellerRequest,
  smallSellerMetrics,
} from '../../../../support/fixtures/seller-analysis.fixtures.js';

const page = { page: 1, limit: 1, totalItems: 1, totalPages: 1 };

// Monta o grafo com dependências falsas; cada teste usa a sua própria montagem.
function setup(metrics = sellerMetrics) {
  const repo = createFakeSellersRepository();
  repo.list.mockResolvedValue({ data: [metrics], pagination: page });
  const insightsRepo = createFakeSellerInsightsRepository();
  const fakeChain = createFakeSellerAnalysisChain(sellerAnalysis);

  const graph = createSellerAnalysisGraph({
    sellersRepository: repo.repository,
    sellerInsightsRepository: insightsRepo.repository,
    chain: fakeChain.chain,
  });

  return { graph, repo, insightsRepo, fakeChain };
}

describe('SellerAnalysisGraph', () => {
  it('coleta os indicadores, verifica a amostra, analisa e finaliza o State', async () => {
    const { graph, repo } = setup();

    const result = await graph.invoke({ request: sellerRequest });

    // Reaproveita a listagem de vendedores, filtrada por um único vendedor e pelo período.
    expect(repo.list).toHaveBeenCalledWith({
      page: 1,
      limit: 1,
      sellerId: 'seller-1',
      from: sellerRequest.from,
      to: sellerRequest.to,
    });

    expect(result.metrics).toEqual(sellerMetrics);
    expect(result.sufficiency?.status).toBe('sufficient');
    expect(result.insights).toEqual(emptySellerInsights);
    expect(result.analysis).toEqual(sellerAnalysis);
    expect(result.status).toBe('completed');
    expect(result.error).toBeNull();
  });

  it('não envia o período ao repositório quando ele não é informado', async () => {
    const { graph, repo } = setup();

    await graph.invoke({ request: { sellerId: 'seller-1' } });

    expect(repo.list).toHaveBeenCalledWith({ page: 1, limit: 1, sellerId: 'seller-1' });
  });

  it('envia ao modelo os indicadores sem identificar o vendedor, mais as ressalvas', async () => {
    const { graph, fakeChain } = setup(smallSellerMetrics);

    await graph.invoke({ request: sellerRequest });

    const input = fakeChain.invoke.mock.calls[0]?.[0];
    const sent = JSON.parse(input?.metrics ?? '{}');

    expect(sent.totalOrders).toBe(20);
    expect(sent).not.toHaveProperty('sellerId');
    expect(sent).not.toHaveProperty('zipCodePrefix');
    // Amostra limitada: as ressalvas determinísticas acompanham os indicadores.
    expect(input?.limitations).toContain('- Volume de 20 pedidos');
  });

  it('informa ao modelo que não há ressalvas quando a amostra é suficiente', async () => {
    const { graph, fakeChain } = setup();

    await graph.invoke({ request: sellerRequest });

    expect(fakeChain.invoke.mock.calls[0]?.[0].limitations).toBe('Nenhuma ressalva de amostra.');
  });

  it('analisa amostra limitada, mantendo as ressalvas no State', async () => {
    const { graph, fakeChain } = setup(smallSellerMetrics);
    // O texto precisa citar a taxa DESTE vendedor (11,11%), senão o validador de percentuais barra.
    fakeChain.invoke.mockResolvedValue({
      ...sellerAnalysis,
      findings: [{ title: 't', description: 'd', evidence: '2 atrasos (11,11%).' }],
      recommendations: [{ priority: 'low', action: 'a', rationale: 'Taxa de 11,11%.' }],
    });

    const result = await graph.invoke({ request: sellerRequest });

    expect(fakeChain.invoke).toHaveBeenCalledOnce();
    expect(result.sufficiency?.status).toBe('limited');
    expect(result.status).toBe('completed');
  });

  it('não chama a IA quando o volume é insuficiente e termina em insufficient_data', async () => {
    const { graph, fakeChain } = setup({ ...sellerMetrics, totalOrders: 3 });

    const result = await graph.invoke({ request: sellerRequest });

    expect(fakeChain.invoke).not.toHaveBeenCalled();
    expect(result.sufficiency?.status).toBe('insufficient');
    expect(result.analysis).toBeNull();
    expect(result.insights).toBeNull();
    expect(result.status).toBe('insufficient_data');
  });

  it('lança SellerNotFoundError quando o vendedor não existe', async () => {
    const { graph, repo, fakeChain } = setup();
    repo.list.mockResolvedValue({ data: [], pagination: { ...page, totalItems: 0 } });

    await expect(graph.invoke({ request: sellerRequest })).rejects.toBeInstanceOf(
      SellerNotFoundError,
    );
    expect(fakeChain.invoke).not.toHaveBeenCalled();
  });

  it('tenta de novo quando a saída do modelo é inválida e conclui se a 2ª tentativa passa', async () => {
    const { graph, fakeChain } = setup();
    fakeChain.invoke
      .mockRejectedValueOnce(new InvalidSellerAnalysisOutputError('fora do schema'))
      .mockResolvedValueOnce(sellerAnalysis);

    const result = await graph.invoke({ request: sellerRequest });

    expect(fakeChain.invoke).toHaveBeenCalledTimes(2);
    expect(result.status).toBe('completed');
    expect(result.analysis).toEqual(sellerAnalysis);
  });

  it('termina em failed após esgotar as tentativas com saída inválida', async () => {
    const { graph, fakeChain } = setup();
    fakeChain.invoke.mockRejectedValue(new InvalidSellerAnalysisOutputError('fora do schema'));

    const result = await graph.invoke({ request: sellerRequest });

    expect(fakeChain.invoke).toHaveBeenCalledTimes(2);
    expect(result.status).toBe('failed');
    expect(result.error).toContain('Saída inválida após 2 tentativas');
    expect(result.analysis).toBeNull();
  });

  it('não repete quando o modelo está indisponível e termina em failed', async () => {
    const { graph, fakeChain } = setup();
    fakeChain.invoke.mockRejectedValue(new Error('connect ECONNREFUSED'));

    const result = await graph.invoke({ request: sellerRequest });

    expect(fakeChain.invoke).toHaveBeenCalledOnce();
    expect(result.status).toBe('failed');
    expect(result.error).toContain('ECONNREFUSED');
  });

  it('consulta os insights do vendedor com o período do pedido e em paralelo', async () => {
    const { graph, insightsRepo } = setup();

    await graph.invoke({ request: sellerRequest });

    const period = { from: sellerRequest.from, to: sellerRequest.to };
    expect(insightsRepo.getPeerRows).toHaveBeenCalledWith(period);
    expect(insightsRepo.getSellerOrderRows).toHaveBeenCalledWith('seller-1', period);
  });

  it('não envia o período aos insights quando ele não é informado', async () => {
    const { graph, insightsRepo } = setup();

    await graph.invoke({ request: { sellerId: 'seller-1' } });

    expect(insightsRepo.getPeerRows).toHaveBeenCalledWith({});
    expect(insightsRepo.getSellerOrderRows).toHaveBeenCalledWith('seller-1', {});
  });

  it('envia os insights ao modelo em JSON compacto', async () => {
    const { graph, fakeChain } = setup();

    await graph.invoke({ request: sellerRequest });

    const input = fakeChain.invoke.mock.calls[0]?.[0];
    expect(input?.insights).toBe(JSON.stringify(emptySellerInsights));
    expect(input?.insights).not.toContain('\n');
  });

  it('não consulta pares nem pedidos no caminho sem IA (volume insuficiente)', async () => {
    const { graph, insightsRepo } = setup({ ...sellerMetrics, totalOrders: 3 });

    await graph.invoke({ request: sellerRequest });

    expect(insightsRepo.getPeerRows).not.toHaveBeenCalled();
    expect(insightsRepo.getSellerOrderRows).not.toHaveBeenCalled();
  });

  it('mantém os insights no State quando a IA falha', async () => {
    const { graph, fakeChain } = setup();
    fakeChain.invoke.mockRejectedValue(new Error('connect ECONNREFUSED'));

    const result = await graph.invoke({ request: sellerRequest });

    expect(result.status).toBe('failed');
    expect(result.insights).toEqual(emptySellerInsights);
  });

  it('propaga o erro do banco na coleta dos insights, sem chamar o modelo', async () => {
    const { graph, insightsRepo, fakeChain } = setup();
    insightsRepo.getPeerRows.mockRejectedValue(new Error('connection refused'));

    await expect(graph.invoke({ request: sellerRequest })).rejects.toThrow('connection refused');
    expect(fakeChain.invoke).not.toHaveBeenCalled();
  });

  it('trata percentual inventado como saída inválida, tenta de novo e conclui se o 2º passa', async () => {
    const { graph, fakeChain } = setup();
    fakeChain.invoke
      .mockResolvedValueOnce({ ...sellerAnalysis, summary: 'Atraso de 77%.' })
      .mockResolvedValueOnce(sellerAnalysis);

    const result = await graph.invoke({ request: sellerRequest });

    expect(fakeChain.invoke).toHaveBeenCalledTimes(2);
    expect(result.status).toBe('completed');
  });

  it('degrada quando o modelo insiste em percentual fora dos indicadores', async () => {
    const { graph, fakeChain } = setup();
    fakeChain.invoke.mockResolvedValue({ ...sellerAnalysis, summary: 'Atraso de 77%.' });

    const result = await graph.invoke({ request: sellerRequest });

    expect(result.status).toBe('failed');
    expect(result.error).toContain('77%');
  });
});
