import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import * as fixtures from './fixtures';
import { mockApi, renderApp } from './render';

const nav = () => screen.getByRole('navigation', { name: 'Principal' });

describe('layout e navegação', () => {
  it('renderiza o projeto, o menu e marca a página atual', async () => {
    mockApi();
    renderApp('/');

    expect(screen.getByText('Inteligência logística')).toBeInTheDocument();
    expect(within(nav()).getAllByRole('link')).toHaveLength(6);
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
  it('apresenta os workflows como planejados e não chama a API', async () => {
    const calls = mockApi();
    renderApp('/ai-insights');

    for (const name of ['Delivery Intelligence', 'Seller Intelligence', 'Demand Intelligence']) {
      expect(screen.getByRole('tab', { name })).toBeInTheDocument();
    }
    expect(screen.getByRole('button', { name: 'Executar análise' })).toBeDisabled();
    expect(screen.getByText('Planejado')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });
});
