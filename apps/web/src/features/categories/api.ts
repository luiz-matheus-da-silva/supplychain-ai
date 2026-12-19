import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { apiGet, type QueryParams } from '@/lib/api/client';
import { PAGE_SIZE, paginationSchema } from '@/lib/api/pagination';

const listSchema = z.object({
  data: z.array(
    z.object({
      categoryName: z.string(),
      categoryNameEnglish: z.string().nullable(),
      productCount: z.number(),
      totalOrders: z.number(),
      totalItems: z.number(),
      totalItemRevenue: z.number(),
      eligibleDeliveredOrders: z.number(),
      lateDeliveredOrders: z.number(),
      lateDeliveryRate: z.number().nullable(),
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

export const useCategories = (params: QueryParams) =>
  useQuery({
    queryKey: ['categories', params],
    queryFn: ({ signal }) =>
      apiGet('/api/categories', listSchema, { params: { ...params, limit: PAGE_SIZE }, signal }),
    placeholderData: keepPreviousData,
  });
