import { z } from 'zod';

import { PRODUCT_SORT_FIELDS } from '../../../application/products/models/product.types.js';

import { paginationShape, sortOrderSchema } from './common.schema.js';

export const productsQuerySchema = z.object({
  ...paginationShape,
  search: z.string().trim().min(1).max(100).optional(),
  category: z.string().trim().min(1).max(150).optional(),
  sortBy: z.enum(PRODUCT_SORT_FIELDS).optional(),
  sortOrder: sortOrderSchema.optional(),
});

export type ProductsQueryInput = z.infer<typeof productsQuerySchema>;
