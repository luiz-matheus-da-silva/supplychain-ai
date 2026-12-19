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

describe('tema', () => {
  it('alterna entre escuro e claro e lembra a escolha', async () => {
    document.documentElement.classList.add('dark');
    mockApi();
    renderApp('/');

    await userEvent.click(await screen.findByRole('button', { name: 'Mudar para o tema claro' }));
    expect(document.documentElement).not.toHaveClass('dark');
    expect(localStorage.getItem('theme')).toBe('light');

    await userEvent.click(screen.getByRole('button', { name: 'Mudar para o tema escuro' }));
    expect(document.documentElement).toHaveClass('dark');
    expect(localStorage.getItem('theme')).toBe('dark');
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

  it('copia o ID completo do vendedor, e não só o trecho exibido na tabela', async () => {
    const user = userEvent.setup();
    mockApi();
    renderApp('/sellers');

    await user.click(await screen.findByRole('button', { name: 'Copiar ID do vendedor 0015a82c' }));

    expect(await navigator.clipboard.readText()).toBe('0015a82c2db000af6aaaf3ae2ecb0532');
    expect(await screen.findByText('ID copiado para a área de transferência.')).toBeInTheDocument();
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

  it('lista os três workflows e não executa nada sozinho', async () => {
    const calls = mockApi();
    renderApp('/ai-insights');

    for (const name of ['Delivery Intelligence', 'Seller Intelligence', 'Demand Intelligence']) {
      expect(screen.getByRole('tab', { name })).toBeInTheDocument();
    }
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

  describe('insights do vendedor', () => {
    const runSeller = async (body: unknown) => {
      mockApi({ '/api/ai/seller-analysis': () => ({ body }) });
      renderApp('/ai-insights');
      await userEvent.click(screen.getByRole('tab', { name: 'Seller Intelligence' }));
      await userEvent.type(screen.getByLabelText('ID do vendedor'), 'seller-1');
      await run();
    };

    it('compara com os outros vendedores, com a posição e a diferença para a mediana', async () => {
      await runSeller(fixtures.sellerReport);

      expect(await screen.findByText('Comparação com os outros vendedores')).toBeInTheDocument();
      expect(screen.getAllByText('Taxa de atraso').length).toBeGreaterThan(1);
      expect(screen.getAllByText(/Melhor que/)).toHaveLength(2);
      expect(screen.getByText(/\+2 p\.p\. em relação à mediana de 10%/)).toBeInTheDocument();
      expect(screen.getByText('35%')).toBeInTheDocument();
      expect(screen.getByText(/dos 40 outros vendedores/)).toBeInTheDocument();
    });

    it('mostra a distribuição das notas e a nota por prazo como associação, não causa', async () => {
      await runSeller(fixtures.sellerReport);

      expect(await screen.findByText('Distribuição das notas')).toBeInTheDocument();
      expect(screen.getByText('Negativas (1 e 2)')).toBeInTheDocument();
      expect(screen.getByText('15%')).toBeInTheDocument();
      expect(
        screen.getByText(
          (_, element) =>
            element?.tagName === 'P' &&
            /2 pontos menor nos pedidos entregues com atraso/.test(element.textContent ?? ''),
        ),
      ).toBeInTheDocument();
      expect(screen.getByText(/não prova de causa/)).toBeInTheDocument();
      // A tabela alternativa traz os números exatos.
      const row = screen.getByRole('row', { name: /Nota 5/ });
      expect(within(row).getByText('50')).toBeInTheDocument();
    });

    it('mostra a evolução por trimestre, a direção da tendência e trimestre sem amostra como traço', async () => {
      await runSeller(fixtures.sellerReport);

      expect(await screen.findByText('Evolução por trimestre')).toBeInTheDocument();
      expect(screen.getAllByText('Piorando')).toHaveLength(2);
      expect(screen.getByText(/\+20 p\.p\. no período recente/)).toBeInTheDocument();
      const sparse = screen.getByRole('row', { name: /2018-T1/ });
      // Sem amostra a taxa e a nota não viram 0: aparecem como traço.
      expect(within(sparse).getAllByText('—')).toHaveLength(2);
    });

    it('mantém os gráficos quando a IA degrada', async () => {
      await runSeller({
        ...fixtures.sellerReport,
        analysis: null,
        degraded: { reason: 'A interpretação por IA não foi concluída.' },
      });

      expect(await screen.findByText('Análise não concluída')).toBeInTheDocument();
      expect(screen.getByText('Comparação com os outros vendedores')).toBeInTheDocument();
      expect(screen.getByText('Evolução por trimestre')).toBeInTheDocument();
    });

    it('não mostra os gráficos quando a amostra é insuficiente', async () => {
      await runSeller({
        ...fixtures.sellerReport,
        insights: null,
        analysis: null,
        sufficiency: { status: 'insufficient', isSufficient: false, reasons: ['Poucos pedidos.'] },
      });

      expect(await screen.findByText('Amostra insuficiente')).toBeInTheDocument();
      expect(screen.queryByText('Comparação com os outros vendedores')).not.toBeInTheDocument();
      expect(screen.queryByText('Evolução por trimestre')).not.toBeInTheDocument();
    });

    it('explica quando não há base para comparar e quando a tendência é insuficiente', async () => {
      await runSeller({
        ...fixtures.sellerReport,
        insights: {
          ...fixtures.sellerInsights,
          benchmark: { lateDeliveryRate: null, averageReviewScore: null },
          scoreByPunctuality: {
            onTime: { reviewCount: 5, averageScore: null },
            late: { reviewCount: 2, averageScore: null },
            gap: null,
          },
          trend: {
            ...fixtures.sellerInsights.trend,
            quarters: [fixtures.sellerInsights.trend.quarters[0]],
            lateDeliveryRate: { direction: 'insufficient', changePp: null },
            averageReviewScore: { direction: 'insufficient', change: null },
          },
        },
      });

      expect(
        await screen.findByText(/Não há base para comparar este vendedor/),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Sem base para comparar: é preciso ao menos 10 avaliações/),
      ).toBeInTheDocument();
      expect(screen.getAllByText('Sem base para tendência')).toHaveLength(2);
      expect(screen.getAllByText(/Só há um trimestre com pedidos/)).toHaveLength(2);
    });

    it('sem avaliações não inventa distribuição', async () => {
      await runSeller({
        ...fixtures.sellerReport,
        insights: {
          ...fixtures.sellerInsights,
          scoreDistribution: {
            totalReviews: 0,
            counts: { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 },
            negativeShare: null,
            neutralShare: null,
            positiveShare: null,
          },
        },
      });

      expect(await screen.findByText('Nenhuma avaliação neste período.')).toBeInTheDocument();
    });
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

describe('AI Insights: Demand Intelligence', () => {
  const run = () => userEvent.click(screen.getByRole('button', { name: 'Executar análise' }));

  /** Escolhe 2018 como período atual e usa o atalho para a comparação. */
  const fillPeriods = async (shortcut = 'Mesmo período do ano anterior') => {
    await userEvent.click(screen.getByRole('tab', { name: 'Demand Intelligence' }));
    await userEvent.click(screen.getByRole('button', { name: /Período atual/ }));
    await userEvent.click(screen.getByRole('button', { name: '2018' }));
    await userEvent.click(screen.getByRole('button', { name: shortcut }));
  };

  const open = async (body: unknown) => {
    let sent: unknown;
    mockApi({
      '/api/ai/demand-analysis': (_url, init) => {
        sent = JSON.parse(String(init?.body));
        return { body };
      },
    });
    renderApp('/ai-insights');
    await fillPeriods();
    await run();
    return () => sent;
  };

  it('só habilita a execução com os dois períodos e os envia explícitos', async () => {
    const sent = await open(fixtures.demandReport);

    expect(
      await screen.findByText('A demanda cresceu entre os dois períodos.'),
    ).toBeInTheDocument();
    expect(sent()).toEqual({
      current: { from: '2018-01-01', to: '2018-12-31' },
      comparison: { from: '2017-01-01', to: '2017-12-31' },
    });
  });

  it('não permite executar antes de escolher os períodos', async () => {
    mockApi();
    renderApp('/ai-insights');
    await userEvent.click(screen.getByRole('tab', { name: 'Demand Intelligence' }));

    expect(screen.getByRole('button', { name: 'Executar análise' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Mesmo período do ano anterior' })).toBeDisabled();
  });

  it('o atalho do período imediatamente anterior preenche a comparação', async () => {
    mockApi();
    renderApp('/ai-insights');
    await fillPeriods('Período imediatamente anterior');

    // 2018 inteiro (365 dias) → os 365 dias antes, terminando em 31/12/2017.
    expect(screen.getByRole('button', { name: /Período de comparação/ })).toHaveTextContent(
      '1 de jan. de 2017 a 31 de dez. de 2017',
    );
  });

  it('avisa e bloqueia períodos que se sobrepõem', async () => {
    mockApi();
    renderApp('/ai-insights');
    await userEvent.click(screen.getByRole('tab', { name: 'Demand Intelligence' }));
    await userEvent.click(screen.getByRole('button', { name: /Período atual/ }));
    await userEvent.click(screen.getByRole('button', { name: '2018' }));
    await userEvent.click(screen.getByRole('button', { name: /Período de comparação/ }));
    await userEvent.click(screen.getByRole('button', { name: '2018' }));

    expect(screen.getByText('Os períodos não podem se sobrepor.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Executar análise' })).toBeDisabled();
  });

  it('mostra KPIs com seta e sinal, o selo de contexto e a interpretação', async () => {
    await open(fixtures.demandReport);

    expect(await screen.findByText('Mesma época do ano')).toBeInTheDocument();
    expect(screen.getByText('Demanda em alta')).toBeInTheDocument();
    // Alta de 50% em pedidos, itens e receita: sempre com sinal e texto.
    expect(screen.getAllByText('+50%')).toHaveLength(3);
    expect(screen.getAllByText('alta:', { exact: false }).length).toBeGreaterThan(0);
    expect(screen.getByText('Cama, mesa e banho puxou o ganho')).toBeInTheDocument();
    expect(screen.getByText('Investigar cama_mesa_banho')).toBeInTheDocument();
  });

  it('marca categoria nova e mostra o mix e a tabela alternativa', async () => {
    await open(fixtures.demandReport);

    expect(await screen.findAllByText(/esporte_lazer \(nova\)/)).not.toHaveLength(0);
    expect(screen.getByText('Mudança de mix')).toBeInTheDocument();
    expect(screen.getByText('+13,9 p.p.')).toBeInTheDocument();
    expect(screen.getAllByText('Ver como tabela').length).toBeGreaterThan(0);
  });

  it('avisa épocas diferentes, durações diferentes e cobertura incompleta', async () => {
    await open({
      ...fixtures.demandReport,
      variations: {
        ...fixtures.demandVariations,
        context: { sameSeason: false, durationMismatch: true, thinCoverage: true },
      },
    });

    expect(await screen.findByText('Épocas diferentes')).toBeInTheDocument();
    expect(screen.getByText('Durações diferentes')).toBeInTheDocument();
    expect(screen.getByText('Cobertura incompleta')).toBeInTheDocument();
  });

  it('com amostra insuficiente mostra os totais e não chama a interpretação', async () => {
    await open({
      ...fixtures.demandReport,
      variations: null,
      analysis: null,
      sufficiency: {
        status: 'insufficient',
        isSufficient: false,
        reasons: ['Comparação: 12 itens.'],
      },
    });

    expect(await screen.findByText('Amostra insuficiente')).toBeInTheDocument();
    expect(screen.getByText('Comparação: 12 itens.')).toBeInTheDocument();
    expect(screen.getByText('Sem interpretação')).toBeInTheDocument();
    expect(screen.queryByText('Mudança de mix')).not.toBeInTheDocument();
    // Sem variações, os KPIs mostram só os valores, sem seta.
    expect(screen.queryByText('+50%')).not.toBeInTheDocument();
  });

  it('com o modelo degradado mantém os números, os gráficos e o aviso', async () => {
    await open({
      ...fixtures.demandReport,
      analysis: null,
      degraded: { reason: 'A interpretação do modelo não foi concluída.' },
    });

    expect(await screen.findByText('Análise não concluída')).toBeInTheDocument();
    expect(screen.getAllByText('+50%')).toHaveLength(3);
    expect(screen.getByText('Mudança de mix')).toBeInTheDocument();
    expect(screen.queryByText('Cama, mesa e banho puxou o ganho')).not.toBeInTheDocument();
  });

  it('com uma categoria só, explica que o ranking e o mix não se aplicam', async () => {
    await open({
      ...fixtures.demandReport,
      category: 'cama_mesa_banho',
      variations: { ...fixtures.demandVariations, categories: null },
    });

    expect(await screen.findByText(/Análise de uma só categoria/)).toBeInTheDocument();
    expect(screen.queryByText('Mudança de mix')).not.toBeInTheDocument();
  });

  it('envia a categoria escolhida', async () => {
    let sent: unknown;
    mockApi({
      '/api/ai/demand-analysis': (_url, init) => {
        sent = JSON.parse(String(init?.body));
        return { body: fixtures.demandReport };
      },
    });
    renderApp('/ai-insights');
    await fillPeriods();
    await userEvent.click(screen.getByRole('combobox', { name: 'Categoria (opcional)' }));
    await userEvent.click(await screen.findByRole('option', { name: 'cama_mesa_banho' }));
    await run();

    await screen.findByText('A demanda cresceu entre os dois períodos.');
    expect(sent).toMatchObject({ category: 'cama_mesa_banho' });
  });

  it('informa quando a categoria não existe', async () => {
    mockApi({
      '/api/ai/demand-analysis': () => ({
        status: 404,
        body: { error: { code: 'CATEGORY_NOT_FOUND', message: 'Categoria não encontrada: x.' } },
      }),
    });
    renderApp('/ai-insights');
    await fillPeriods();
    await run();

    expect(
      await screen.findByText(/Categoria não encontrada\. Escolha uma categoria/),
    ).toBeInTheDocument();
  });
});

describe('AI Insights: Histórico', () => {
  const openHistory = async () => {
    await userEvent.click(screen.getByRole('tab', { name: 'Histórico' }));
  };

  it('lista as execuções com status, duração, resumo e erro controlado', async () => {
    mockApi({ '/api/ai/analyses': () => ({ body: fixtures.analysesList }) });
    renderApp('/ai-insights');
    await openHistory();

    expect(await screen.findByText('Resumo escrito pelo modelo.')).toBeInTheDocument();
    expect(screen.getByText('Concluída')).toBeInTheDocument();
    expect(screen.getByText('42 s')).toBeInTheDocument();
    expect(screen.getByText('2 min 8 s')).toBeInTheDocument();
    expect(screen.getByText('Sem interpretação do modelo')).toBeInTheDocument();
    expect(screen.getByText('A interpretação por IA não foi concluída.')).toBeInTheDocument();
    expect(screen.getByText('A análise falhou por um erro inesperado.')).toBeInTheDocument();
    // Execução que falhou não gerou relatório: não há o que abrir.
    expect(
      screen.getByRole('button', { name: /Abrir análise de Seller Intelligence/ }),
    ).toBeDisabled();
  });

  it('abre uma análise anterior com o mesmo relatório da execução', async () => {
    mockApi({
      '/api/ai/analyses': () => ({ body: fixtures.analysesList }),
      [`/api/ai/analyses/${fixtures.ANALYSIS_ID}`]: () => ({ body: fixtures.analysisDetail }),
    });
    renderApp('/ai-insights');
    await openHistory();

    await userEvent.click(
      await screen.findByRole('button', { name: /Abrir análise de Delivery Intelligence/ }),
    );

    expect(await screen.findByText(/um ponto de atenção moderado/)).toBeInTheDocument();
    expect(screen.getByText('Risco moderado')).toBeInTheDocument();
    expect(screen.getByText('qwen2.5vl:7b')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByText('Análise aberta')).not.toBeInTheDocument();
  });

  it('avisa quando o relatório guardado não está mais no formato atual', async () => {
    mockApi({
      '/api/ai/analyses': () => ({ body: fixtures.analysesList }),
      [`/api/ai/analyses/${fixtures.ANALYSIS_ID}`]: () => ({
        body: { ...fixtures.analysisDetail, result: { antigo: true } },
      }),
    });
    renderApp('/ai-insights');
    await openHistory();

    await userEvent.click(
      await screen.findByRole('button', { name: /Abrir análise de Delivery Intelligence/ }),
    );

    expect(await screen.findByText(/não está mais no formato atual/)).toBeInTheDocument();
  });

  it('filtra por status e envia o filtro à API', async () => {
    const calls = mockApi({ '/api/ai/analyses': () => ({ body: fixtures.analysesList }) });
    renderApp('/ai-insights');
    await openHistory();
    await screen.findByText('Resumo escrito pelo modelo.');

    await userEvent.click(screen.getByRole('combobox', { name: 'Status' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Falhou' }));

    await waitFor(() =>
      expect(calls.some((url) => url.searchParams.get('status') === 'failed')).toBe(true),
    );
  });

  it('mostra o estado vazio quando ainda não há análises', async () => {
    mockApi({
      '/api/ai/analyses': () => ({
        body: { data: [], pagination: { page: 1, limit: 10, totalItems: 0, totalPages: 0 } },
      }),
    });
    renderApp('/ai-insights');
    await openHistory();

    expect(await screen.findByText('Nenhuma análise encontrada')).toBeInTheDocument();
  });

  it('mostra erro quando a API recusa a consulta', async () => {
    mockApi({ '/api/ai/analyses': () => ({ status: 400 }) });
    renderApp('/ai-insights');
    await openHistory();

    expect(await screen.findByText(/A API recusou a consulta/)).toBeInTheDocument();
  });
});
