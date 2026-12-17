import { QueryClient } from '@tanstack/react-query';

import { ApiError } from '@/lib/api/client';

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        // Dados históricos: não há por que rebuscar ao focar a janela.
        staleTime: 5 * 60_000,
        refetchOnWindowFocus: false,
        retry: (failures, error) =>
          failures < 1 && error instanceof ApiError && error.kind === 'unavailable',
      },
    },
  });
