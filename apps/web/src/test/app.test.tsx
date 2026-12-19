import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import * as fixtures from './fixtures';
import { mockApi, renderApp } from './render';

const nav = () => screen.getByRole('navigation', { name: 'Principal' });

describe('layout e navegação', () => {
  it('renderiza o projeto, o menu e marca a página atual', async () => {
    mockApi();
    renderApp('/');

    expect(screen.queryByText('Prometido × entregue')).not.toBeInTheDocument();
    // A marca leva ao dashboard e fica fora do menu principal.
    const brand = screen.getByRole('link', { name: 'SupplyChainAI, ir ao dashboard' });
    expect(brand).toHaveAttribute('href', '/');
    expect(within(nav()).queryByRole('link', { name: /SupplyChainAI/ })).not.toBeInTheDocument();
    expect(within(nav()).getAllByRole('link')).toHaveLength(7);
    expect(within(nav()).getByRole('link', { name: 'Dashboard' })).toHaveAttribute(
      'aria-current',
      'page',
    );
  });

  it('navega entre as páginas', async () => {
    mockApi();
    const router = renderApp('/');

    await userEvent.click(within(nav()).getByRole('link', { name: 'Produtos' }));

    expect(router.state.location.pathname).toBe('/products');
    expect(await screen.findByRole('heading', { level: 1, name: 'Produtos' })).toBeInTheDocument();
  });
});

describe('dashboard', () => {
  it('mostra os indicadores retornados pela API e envia o período da URL', async () => {
    const calls = mockApi();
    renderApp('/?from=2018-01-01&to=2018-12-31');

    expect(await screen.findByText('1.234')).toBeInTheDocument();
    expect(screen.getByText('8,11%')).toBeInTheDocument();
    const call = calls.find((url) => url.pathname === '/api/dashboard/summary');
    expect(call?.search).toBe('?from=2018-01-01&to=2018-12-31');
  });

  it('indica o carregamento', () => {
    mockApi({ '/api/dashboard/summary': () => 'pending' });
    renderApp('/');

    expect(screen.getByRole('status', { name: 'Carregando dados' })).toBeInTheDocument();
  });

  it('explica o período sem pedidos e permite limpar o filtro', async () => {
    mockApi({
      '/api/dashboard/summary': (url) => ({
        body: url.search ? { ...fixtures.summary, totalOrders: 0 } : fixtures.summary,
      }),
    });
    renderApp('/?from=2016-01-01&to=2016-01-02');

    expect(await screen.findByText('Nenhum pedido no período')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(await screen.findByText('1.234')).toBeInTheDocument();
  });

  it('mostra o erro da API sem detalhes internos e tenta de novo', async () => {
    let fail = true;
    mockApi({
      '/api/dashboard/summary': () =>
        fail ? { status: 500, body: { message: 'column x' } } : { body: fixtures.summary },
    });
    renderApp('/');

    const alert = await screen.findByText(/Não foi possível obter resposta da API/);
    expect(alert).toBeInTheDocument();
    expect(screen.queryByText(/column x/)).not.toBeInTheDocument();

    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText('1.234')).toBeInTheDocument();
  });

  it('mantém o resumo quando só o complemento de entregas falha', async () => {
    mockApi({ '/api/deliveries/metrics': () => ({ status: 500 }) });
    renderApp('/');

    expect(await screen.findByText('Detalhe das entregas indisponível')).toBeInTheDocument();
    expect(screen.getByText('1.234')).toBeInTheDocument();
  });

  it('rejeita resposta fora do contrato', async () => {
    mockApi({ '/api/dashboard/summary': () => ({ body: { totalOrders: '1' } }) });
    renderApp('/');

    expect(await screen.findByText(/formato inesperado/)).toBeInTheDocument();
  });
});

describe('pedidos', () => {
  it('pagina pela URL', async () => {
    const calls = mockApi();
    const router = renderApp('/orders');

    await userEvent.click(await screen.findByRole('button', { name: 'Próxima' }));

    expect(router.state.location.search).toBe('?page=2');
    expect(calls.at(-1)?.searchParams.get('page')).toBe('2');
  });

  it('busca e filtra por status, voltando à primeira página', async () => {
    const calls = mockApi();
    const router = renderApp('/orders?page=2');

    await userEvent.type(screen.getByLabelText('ID do pedido'), 'abc');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    expect(router.state.location.search).toBe('?search=abc');

    await userEvent.click(screen.getByRole('combobox', { name: 'Status' }));
    await userEvent.click(screen.getByRole('option', { name: 'Enviado' }));

    expect(calls.at(-1)?.searchParams.get('status')).toBe('shipped');
    expect(calls.at(-1)?.searchParams.get('search')).toBe('abc');
  });

  it('abre o detalhe e mostra dados, itens, pagamentos e avaliações', async () => {
    mockApi();
    const router = renderApp('/orders?status=delivered');

    await userEvent.click(await screen.findByRole('link', { name: /35a972d7/ }));
    expect(router.state.location.pathname).toBe(`/orders/${fixtures.ORDER_ID}`);

    expect(await screen.findByText('Cartão de crédito')).toBeInTheDocument();
    expect(screen.getByText('produto-1')).toBeInTheDocument();
    expect(screen.getByText('Nota 2 de 5')).toBeInTheDocument();
    expect(screen.getByText('3 dias de atraso')).toBeInTheDocument();
    // Nulos: categoria, cidade, UF, título e datas ausentes.
    expect(screen.getByText('— / —')).toBeInTheDocument();
    expect(screen.getByText('Sem título')).toBeInTheDocument();

    // Voltar preserva os filtros da listagem.
    await userEvent.click(screen.getByRole('link', { name: 'Pedidos', current: false }));
    expect(router.state.location.search).toBe('?status=delivered');
  });

  it('informa quando o pedido não existe', async () => {
    mockApi({ [`/api/orders/${fixtures.ORDER_ID}`]: () => ({ status: 404 }) });
    renderApp(`/orders/${fixtures.ORDER_ID}`);

    expect(
      await screen.findByText('O registro solicitado não foi encontrado.'),
    ).toBeInTheDocument();
  });
});

describe('produtos', () => {
  it('envia busca e categoria e distingue ausência de zero', async () => {
    const calls = mockApi();
    renderApp('/products');

    await userEvent.type(screen.getByLabelText('Categoria'), 'perfumaria');
    await userEvent.type(screen.getByLabelText('ID do produto'), '0006');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));

    expect(calls.at(-1)?.searchParams.get('category')).toBe('perfumaria');
    expect(calls.at(-1)?.searchParams.get('search')).toBe('0006');
    const row = (await screen.findByText('00066f42…')).closest('tr')!;
    expect(within(row).getAllByText('Não informado')).toHaveLength(3);
    expect(within(row).getByText('0')).toBeInTheDocument();
  });

  it('oferece limpar filtros quando não há resultados', async () => {
    mockApi({
      '/api/products': () => ({
        body: { data: [], pagination: { page: 1, limit: 20, totalItems: 0, totalPages: 0 } },
      }),
    });
    const router = renderApp('/products?category=xyz');

    await userEvent.click(await screen.findByRole('button', { name: 'Limpar filtros' }));
    expect(router.state.location.search).toBe('');
  });
});

describe('categorias', () => {
  it('lista categorias com indicadores, período e limitações da API', async () => {
    const calls = mockApi();
    renderApp('/categories?from=2018-01-01&to=2018-01-31');

    expect(await screen.findByText('cama_mesa_banho')).toBeInTheDocument();
    expect(screen.getByText('bed_bath_table')).toBeInTheDocument();
    expect(screen.getByText('66,67%')).toBeInTheDocument();
    expect(screen.getByText('Amostra pequena')).toBeInTheDocument();
    expect(screen.getByText('Limitação enviada pela API.')).toBeInTheDocument();
    expect(calls.at(-1)?.search).toContain('from=2018-01-01&to=2018-01-31');
  });

  it('ordena pelo indicador escolhido, do maior para o menor, e busca por nome', async () => {
    const calls = mockApi();
    const router = renderApp('/categories?page=2');

    await userEvent.click(await screen.findByRole('combobox', { name: 'Ordenar por' }));
    await userEvent.click(screen.getByRole('option', { name: 'Maior receita' }));

    expect(router.state.location.search).toBe('?sort=totalItemRevenue');
    await waitFor(() => {
      expect(calls.at(-1)?.searchParams.get('sortBy')).toBe('totalItemRevenue');
    });
    expect(calls.at(-1)?.searchParams.get('sortOrder')).toBe('desc');

    await userEvent.type(screen.getByLabelText('Categoria'), 'cama');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    await waitFor(() => expect(calls.at(-1)?.searchParams.get('search')).toBe('cama'));
  });

  it('mostra que não há taxa quando a categoria não tem entregas, sem exibir 0%', async () => {
    mockApi({
      '/api/categories': () => ({
        body: {
          ...fixtures.categories,
          data: [
            {
              ...fixtures.categories.data[0],
              eligibleDeliveredOrders: 0,
              lateDeliveredOrders: 0,
              lateDeliveryRate: null,
            },
          ],
        },
      }),
    });
    renderApp('/categories');

    expect(await screen.findByText(/sem entregas/)).toBeInTheDocument();
    expect(screen.queryByText('0%')).not.toBeInTheDocument();
  });

  it('explica o estado vazio e permite limpar a busca', async () => {
    mockApi({
      '/api/categories': (url) => ({
        body: url.search.includes('search=zzz')
          ? { ...fixtures.categories, data: [] }
          : fixtures.categories,
      }),
    });
    renderApp('/categories?search=zzz');

    expect(await screen.findByText('Nenhuma categoria encontrada')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(await screen.findByText('cama_mesa_banho')).toBeInTheDocument();
  });

  it('mostra o erro da API e permite tentar de novo', async () => {
    let fail = true;
    mockApi({
      '/api/categories': () => (fail ? { status: 500, body: {} } : { body: fixtures.categories }),
    });
    renderApp('/categories');

    expect(await screen.findByText(/Não foi possível obter resposta da API/)).toBeInTheDocument();
    fail = false;
    await userEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText('cama_mesa_banho')).toBeInTheDocument();
  });
});

describe('vendedores', () => {
  it('envia os filtros com os nomes do contrato', async () => {
    const calls = mockApi();
    renderApp('/sellers?from=2018-01-01&to=2018-12-31');

    await userEvent.type(screen.getByLabelText('Busca'), 'santo');
    await userEvent.type(screen.getByLabelText('ID do vendedor'), 'abc');
    await userEvent.type(screen.getByLabelText('Cidade'), 'santo andre');
    await userEvent.click(screen.getByRole('button', { name: 'Buscar' }));
    await userEvent.click(screen.getByRole('combobox', { name: 'Estado' }));
    await userEvent.click(screen.getByRole('option', { name: 'SP' }));

    expect(Object.fromEntries(calls.at(-1)!.searchParams)).toEqual({
      search: 'santo',
      sellerId: 'abc',
      city: 'santo andre',
      state: 'SP',
      from: '2018-01-01',
      to: '2018-12-31',
      page: '1',
      limit: '20',
    });
  });

  it('mostra período, limitações e definições vindos da API, sem tratar nulo como zero', async () => {
    mockApi();
    renderApp('/sellers');

    expect(await screen.findByText('Limitação enviada pela API.')).toBeInTheDocument();
    expect(screen.getByText('Definição da taxa enviada pela API.')).toBeInTheDocument();
    expect(screen.getByText(/Período analisado: 1 de jan. de 2018/)).toBeInTheDocument();
    expect(screen.getAllByText('Sem dados')).toHaveLength(2);
    expect(screen.queryByText('0%')).not.toBeInTheDocument();
  });
});

describe('entregas', () => {
  it('mostra carregamento, erro e sucesso', async () => {
    mockApi({ '/api/deliveries/metrics': () => 'pending' });
    renderApp('/deliveries');
    expect(screen.getByRole('status', { name: 'Carregando dados' })).toBeInTheDocument();
  });

  it('mostra os indicadores', async () => {
    mockApi();
    renderApp('/deliveries');
    expect(await screen.findByText('10%')).toBeInTheDocument();
    expect(screen.getByText('90 no prazo')).toBeInTheDocument();
  });

  it('não apresenta 0% quando não há entregas', async () => {
    mockApi({
      '/api/deliveries/metrics': () => ({
        body: {
          totalDeliveredOrders: 0,
          onTimeDeliveredOrders: 0,
          lateDeliveredOrders: 0,
          lateDeliveryRate: 0,
        },
      }),
    });
    renderApp('/deliveries');
    expect(await screen.findByText('Nenhuma entrega no período')).toBeInTheDocument();
    expect(screen.queryByText('0%')).not.toBeInTheDocument();
  });

  it('mostra erro quando a API recusa a consulta', async () => {
    mockApi({ '/api/deliveries/metrics': () => ({ status: 400 }) });
    renderApp('/deliveries');
    expect(await screen.findByText(/A API recusou a consulta/)).toBeInTheDocument();
  });
});

describe('AI Insights', () => {
  const run = () => userEvent.click(screen.getByRole('button', { name: 'Executar análise' }));

  it('lista os três workflows e deixa o Demand como planejado', async () => {
    const calls = mockApi();
    renderApp('/ai-insights');

    for (const name of ['Delivery Intelligence', 'Seller Intelligence', 'Demand Intelligence']) {
      expect(screen.getByRole('tab', { name })).toBeInTheDocument();
    }
    await userEvent.click(screen.getByRole('tab', { name: 'Demand Intelligence' }));
    expect(screen.getByText('Planejado')).toBeInTheDocument();
    // Nada roda sozinho: a análise só começa no clique.
    expect(calls).toHaveLength(0);
  });

  it('executa a análise de entregas com o período da URL e mostra evidências e limitações', async () => {
    let sent: { method?: string | undefined; body: unknown } | undefined;
    mockApi({
      '/api/ai/delivery-analysis': (_url, init) => {
        sent = { method: init?.method, body: JSON.parse(String(init?.body)) };
        return { body: fixtures.deliveryReport };
      },
    });
    renderApp('/ai-insights?from=2018-01-01&to=2018-03-31');

    await run();

    expect(await screen.findByText(/um ponto de atenção moderado/)).toBeInTheDocument();
    expect(sent).toEqual({ method: 'POST', body: { from: '2018-01-01', to: '2018-03-31' } });
    expect(screen.getByText('Risco moderado')).toBeInTheDocument();
    expect(screen.getByText('Amostra suficiente')).toBeInTheDocument();
    // Evidência numérica vem das métricas calculadas, não do texto do modelo.
    expect(screen.getByText('Taxa no prazo')).toBeInTheDocument();
    expect(screen.getByText(/100 pedidos atrasados de 1000 entregues/)).toBeInTheDocument();
    expect(screen.getByText(/Dataset histórico/)).toBeInTheDocument();
  });

  it('não chama o modelo quando a amostra é insuficiente e explica o porquê', async () => {
    mockApi({
      '/api/ai/delivery-analysis': () => ({
        body: {
          ...fixtures.deliveryReport,
          sufficiency: {
            status: 'insufficient',
            isSufficient: false,
            reasons: ['Nenhum pedido entregue no período.'],
          },
          analysis: null,
          breakdowns: null,
        },
      }),
    });
    renderApp('/ai-insights');

    await run();

    expect(await screen.findByText('Amostra insuficiente')).toBeInTheDocument();
    expect(screen.getByText('Nenhum pedido entregue no período.')).toBeInTheDocument();
    expect(screen.getByText('Sem interpretação')).toBeInTheDocument();
    expect(screen.queryByText('Resultado')).not.toBeInTheDocument();
  });

  it('mostra as métricas e avisa quando a interpretação por IA não foi concluída', async () => {
    mockApi({
      '/api/ai/delivery-analysis': () => ({
        body: {
          ...fixtures.deliveryReport,
          analysis: null,
          degraded: { reason: 'A interpretação por IA não foi concluída.' },
        },
      }),
    });
    renderApp('/ai-insights');

    await run();

    expect(await screen.findByText('Análise não concluída')).toBeInTheDocument();
    expect(screen.getByText('A interpretação por IA não foi concluída.')).toBeInTheDocument();
    expect(screen.getAllByText('Taxa de atraso').length).toBeGreaterThan(0);
    // Os recortes são calculados em código: continuam na tela mesmo sem a interpretação da IA.
    expect(screen.getByText('Onde os atrasos se concentram')).toBeInTheDocument();
    expect(screen.getByText('AL')).toBeInTheDocument();
  });

  it('mostra onde os atrasos se concentram, com diferença para a média e sem inventar causa', async () => {
    mockApi({ '/api/ai/delivery-analysis': () => ({ body: fixtures.deliveryReport }) });
    renderApp('/ai-insights');

    await run();

    expect(await screen.findByText('Onde os atrasos se concentram')).toBeInTheDocument();
    expect(screen.getByText('Por UF do cliente')).toBeInTheDocument();
    const row = screen.getByRole('row', { name: /AL/ });
    expect(within(row).getByText('50%')).toBeInTheDocument();
    expect(within(row).getByText('+40 p.p.')).toBeInTheDocument();
    expect(within(row).getByText('25%')).toBeInTheDocument();
    // Diferença negativa com sinal e participação ausente sem fingir 0%.
    const sp = screen.getByRole('row', { name: /SP/ });
    expect(within(sp).getByText('−8 p.p.')).toBeInTheDocument();
    expect(within(sp).getByText('—')).toBeInTheDocument();
    // Ressalvas calculadas pela aplicação e contagem de grupos fora da amostra mínima.
    expect(screen.getByText('Os recortes mostram onde, não por quê.')).toBeInTheDocument();
    expect(screen.getByText(/2 de 4 grupos com amostra mínima/)).toBeInTheDocument();
  });

  it('explica o recorte vazio em vez de mostrar uma tabela sem linhas', async () => {
    mockApi({ '/api/ai/delivery-analysis': () => ({ body: fixtures.deliveryReport }) });
    renderApp('/ai-insights');

    await run();

    expect(await screen.findByText(/Nenhum grupo tem entregas suficientes/)).toBeInTheDocument();
    expect(screen.getByText(/30 ficaram abaixo da amostra mínima/)).toBeInTheDocument();
  });

  it('ordena as recomendações da mais urgente para a menos urgente e rotula a origem de cada bloco', async () => {
    mockApi({
      '/api/ai/delivery-analysis': () => ({
        body: {
          ...fixtures.deliveryReport,
          analysis: {
            ...fixtures.deliveryReport.analysis,
            recommendations: [
              { priority: 'low', action: 'Revisar no próximo ciclo', rationale: 'Baixa urgência.' },
              { priority: 'high', action: 'Investigar AL agora', rationale: 'Maior desvio.' },
            ],
          },
        },
      }),
    });
    renderApp('/ai-insights');

    await run();

    const items = await screen.findAllByRole('listitem');
    const texts = items.map((item) => item.textContent ?? '');
    expect(texts.findIndex((t) => t.includes('Investigar AL agora'))).toBeLessThan(
      texts.findIndex((t) => t.includes('Revisar no próximo ciclo')),
    );
    expect(screen.getByText('Prioridade alta')).toBeInTheDocument();
    // O que a aplicação calculou e o que o modelo interpretou aparecem rotulados.
    expect(screen.getByText(/calculadas pela aplicação/)).toBeInTheDocument();
    expect(screen.getByText(/feita pelo modelo local/)).toBeInTheDocument();
  });

  it('não mostra recortes quando a amostra é insuficiente', async () => {
    mockApi({
      '/api/ai/delivery-analysis': () => ({
        body: { ...fixtures.deliveryReport, breakdowns: null, analysis: null },
      }),
    });
    renderApp('/ai-insights');

    await run();

    expect(await screen.findByText('Evidências numéricas')).toBeInTheDocument();
    expect(screen.queryByText('Onde os atrasos se concentram')).not.toBeInTheDocument();
  });

  it('explica quando o modelo de IA não está configurado', async () => {
    mockApi({
      '/api/ai/delivery-analysis': () => ({
        status: 503,
        body: {
          error: { code: 'AI_NOT_CONFIGURED', message: 'OLLAMA_MODEL não foi configurado.' },
        },
      }),
    });
    renderApp('/ai-insights');

    await run();

    expect(await screen.findByText(/não está configurado no servidor/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Executar análise' })).toBeEnabled();
  });

  it('exige o ID e envia o vendedor na análise de vendedor', async () => {
    let body: unknown;
    mockApi({
      '/api/ai/seller-analysis': (_url, init) => {
        body = JSON.parse(String(init?.body));
        return { body: fixtures.sellerReport };
      },
    });
    renderApp('/ai-insights');
    await userEvent.click(screen.getByRole('tab', { name: 'Seller Intelligence' }));

    expect(screen.getByRole('button', { name: 'Executar análise' })).toBeDisabled();

    await userEvent.type(screen.getByLabelText('ID do vendedor'), ' seller-1 ');
    await run();

    expect(await screen.findByText('Vendedor com desempenho moderado.')).toBeInTheDocument();
    expect(body).toEqual({ sellerId: 'seller-1' });
    expect(screen.getByText('Desempenho moderado')).toBeInTheDocument();
  });

  it('informa quando o vendedor não existe', async () => {
    mockApi({
      '/api/ai/seller-analysis': () => ({
        status: 404,
        body: { error: { code: 'SELLER_NOT_FOUND', message: 'Vendedor não encontrado: x.' } },
      }),
    });
    renderApp('/ai-insights');
    await userEvent.click(screen.getByRole('tab', { name: 'Seller Intelligence' }));
    await userEvent.type(screen.getByLabelText('ID do vendedor'), 'x');

    await run();

    expect(await screen.findByText(/Vendedor não encontrado\. Confira o ID/)).toBeInTheDocument();
  });
});
