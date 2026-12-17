import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { apiGet, type QueryParams } from '@/lib/api/client';
import { PAGE_SIZE, paginationSchema } from '@/lib/api/pagination';

const measure = z.number().nullable();

const listSchema = z.object({
  data: z.array(
    z.object({
      productId: z.string(),
      categoryName: z.string().nullable(),
      categoryNameEnglish: z.string().nullable(),
      nameLength: measure,
      descriptionLength: measure,
      photosQuantity: measure,
      weightG: measure,
      lengthCm: measure,
      heightCm: measure,
      widthCm: measure,
    }),
  ),
  pagination: paginationSchema,
});

export const useProducts = (params: QueryParams) =>
  useQuery({
    queryKey: ['products', params],
    queryFn: ({ signal }) =>
      apiGet('/api/products', listSchema, { params: { ...params, limit: PAGE_SIZE }, signal }),
    placeholderData: keepPreviousData,
  });
