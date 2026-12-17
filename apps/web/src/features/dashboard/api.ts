import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { apiGet } from '@/lib/api/client';

const summarySchema = z.object({
  totalOrders: z.number(),
  totalItemRevenue: z.number(),
  totalFreight: z.number(),
  averageOrderValue: z.number(),
  lateDeliveredOrders: z.number(),
  lateDeliveryRate: z.number(),
  averageReviewScore: z.number().nullable(),
});

export const useDashboardSummary = (from?: string, to?: string) =>
  useQuery({
    queryKey: ['dashboard-summary', from, to],
    queryFn: ({ signal }) =>
      apiGet('/api/dashboard/summary', summarySchema, { params: { from, to }, signal }),
    placeholderData: keepPreviousData,
  });
