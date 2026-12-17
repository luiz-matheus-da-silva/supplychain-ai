import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { apiGet, type QueryParams } from '@/lib/api/client';
import { PAGE_SIZE, paginationSchema } from '@/lib/api/pagination';

const date = z.string().nullable();

const orderSchema = z.object({
  orderId: z.string(),
  customerId: z.string(),
  status: z.string(),
  purchaseTimestamp: date,
  deliveredCustomerAt: date,
  estimatedDeliveryAt: date,
});

const listSchema = z.object({
  data: z.array(
    orderSchema.extend({
      itemCount: z.number(),
      totalItemValue: z.number(),
      totalFreight: z.number(),
    }),
  ),
  pagination: paginationSchema,
});

const detailSchema = z.object({
  data: orderSchema.extend({
    approvedAt: date,
    deliveredCarrierAt: date,
    items: z.array(
      z.object({
        orderItemId: z.number(),
        productId: z.string(),
        sellerId: z.string(),
        sellerCity: z.string().nullable(),
        sellerState: z.string().nullable(),
        categoryName: z.string().nullable(),
        price: z.number(),
        freightValue: z.number(),
      }),
    ),
    payments: z.array(
      z.object({
        sequential: z.number(),
        type: z.string(),
        installments: z.number(),
        value: z.number(),
      }),
    ),
    reviews: z.array(
      z.object({
        reviewId: z.string(),
        score: z.number(),
        commentTitle: z.string().nullable(),
        commentMessage: z.string().nullable(),
      }),
    ),
  }),
});

export const useOrders = (params: QueryParams) =>
  useQuery({
    queryKey: ['orders', params],
    queryFn: ({ signal }) =>
      apiGet('/api/orders', listSchema, { params: { ...params, limit: PAGE_SIZE }, signal }),
    placeholderData: keepPreviousData,
  });

export const useOrder = (id: string) =>
  useQuery({
    queryKey: ['order', id],
    queryFn: ({ signal }) =>
      apiGet(`/api/orders/${encodeURIComponent(id)}`, detailSchema, { signal }),
  });
