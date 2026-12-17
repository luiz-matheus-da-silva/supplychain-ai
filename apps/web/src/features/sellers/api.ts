import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { apiGet, type QueryParams } from '@/lib/api/client';
import { PAGE_SIZE, paginationSchema } from '@/lib/api/pagination';

const listSchema = z.object({
  data: z.array(
    z.object({
      sellerId: z.string(),
      zipCodePrefix: z.string().nullable(),
      city: z.string().nullable(),
      state: z.string().nullable(),
      totalOrders: z.number(),
      totalItems: z.number(),
      totalItemRevenue: z.number(),
      totalFreight: z.number(),
      eligibleDeliveredOrders: z.number(),
      lateDeliveredOrders: z.number(),
      lateDeliveryRate: z.number().nullable(),
      averageReviewScore: z.number().nullable(),
      reviewCount: z.number(),
    }),
  ),
  pagination: paginationSchema,
  metadata: z.object({
    period: z.object({
      from: z.string().nullable(),
      to: z.string().nullable(),
      reference: z.string(),
    }),
    metricDefinitions: z.record(z.string(), z.string()),
    limitations: z.array(z.string()),
  }),
});

export const useSellers = (params: QueryParams) =>
  useQuery({
    queryKey: ['sellers', params],
    queryFn: ({ signal }) =>
      apiGet('/api/sellers', listSchema, { params: { ...params, limit: PAGE_SIZE }, signal }),
    placeholderData: keepPreviousData,
  });
