import { z } from 'zod';

import { SELLER_SORT_FIELDS } from '../../../application/sellers/models/seller.types.js';

import {
  dateRangeShape,
  hasValidDateRange,
  INVALID_DATE_RANGE_ISSUE,
  paginationShape,
  sortOrderSchema,
} from './common.schema.js';

export const sellersQuerySchema = z
  .object({
    ...paginationShape,
    ...dateRangeShape,
    search: z.string().trim().min(1).max(100).optional(),
    sellerId: z.string().trim().min(1).max(50).optional(),
    city: z.string().trim().min(1).max(100).optional(),
    state: z
      .string()
      .trim()
      .length(2)
      .transform((value) => value.toUpperCase())
      .optional(),
    sortBy: z.enum(SELLER_SORT_FIELDS).optional(),
    sortOrder: sortOrderSchema.optional(),
  })
  .refine(hasValidDateRange, INVALID_DATE_RANGE_ISSUE);

export type SellersQueryInput = z.infer<typeof sellersQuerySchema>;
