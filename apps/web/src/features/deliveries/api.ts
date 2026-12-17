import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { apiGet } from '@/lib/api/client';

const metricsSchema = z.object({
  totalDeliveredOrders: z.number(),
  onTimeDeliveredOrders: z.number(),
  lateDeliveredOrders: z.number(),
  lateDeliveryRate: z.number(),
});

export const useDeliveryMetrics = (from?: string, to?: string) =>
  useQuery({
    queryKey: ['delivery-metrics', from, to],
    queryFn: ({ signal }) =>
      apiGet('/api/deliveries/metrics', metricsSchema, { params: { from, to }, signal }),
    placeholderData: keepPreviousData,
  });
