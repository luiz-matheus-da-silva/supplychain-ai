import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { vi } from 'vitest';

import { Providers } from '@/app/providers';
import { createQueryClient } from '@/app/query-client';
import { routes } from '@/app/routes';

import * as fixtures from './fixtures';

type Handler = (url: URL, init?: RequestInit) => { status?: number; body?: unknown } | 'pending';

const DEFAULTS: Record<string, unknown> = {
  '/api/dashboard/summary': fixtures.summary,
  '/api/deliveries/metrics': fixtures.metrics,
  '/api/orders': fixtures.orders,
  [`/api/orders/${fixtures.ORDER_ID}`]: fixtures.orderDetail,
  '/api/products': fixtures.products,
  '/api/categories': fixtures.categories,
  '/api/sellers': fixtures.sellers,
};

/** Substitui o fetch e devolve as URLs chamadas, para conferir os parâmetros enviados. */
export function mockApi(overrides: Record<string, Handler> = {}) {
  const calls: URL[] = [];
  vi.stubGlobal('fetch', (input: URL, init?: RequestInit) => {
    calls.push(input);
    const result = overrides[input.pathname]?.(input, init) ?? { body: DEFAULTS[input.pathname] };
    if (result === 'pending') return new Promise<Response>(() => {});
    return Promise.resolve(
      new Response(JSON.stringify(result.body ?? {}), { status: result.status ?? 200 }),
    );
  });
  return calls;
}

export function renderApp(path = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const client = createQueryClient();
  client.setDefaultOptions({ queries: { retry: false } });
  render(
    <Providers client={client}>
      <RouterProvider router={router} />
    </Providers>,
  );
  return router;
}
