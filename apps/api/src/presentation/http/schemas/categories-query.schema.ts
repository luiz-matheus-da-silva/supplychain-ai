import { z } from 'zod';

import { CATEGORY_SORT_FIELDS } from '../../../application/categories/models/category.types.js';

import {
  dateRangeShape,
  hasValidDateRange,
  INVALID_DATE_RANGE_ISSUE,
  paginationShape,
  sortOrderSchema,
} from './common.schema.js';

export const categoriesQuerySchema = z
  .object({
    ...paginationShape,
    ...dateRangeShape,
    search: z.string().trim().min(1).max(150).optional(),
    sortBy: z.enum(CATEGORY_SORT_FIELDS).optional(),
    sortOrder: sortOrderSchema.optional(),
  })
  .refine(hasValidDateRange, INVALID_DATE_RANGE_ISSUE);
