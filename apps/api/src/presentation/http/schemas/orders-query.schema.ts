import { z } from 'zod';

import { ORDER_SORT_FIELDS } from '../../../application/orders/models/order.types.js';

import {
  dateRangeShape,
  hasValidDateRange,
  INVALID_DATE_RANGE_ISSUE,
  paginationShape,
  sortOrderSchema,
} from './common.schema.js';

export const ordersQuerySchema = z
  .object({
    ...paginationShape,
    ...dateRangeShape,
    search: z.string().trim().min(1).max(100).optional(),
    status: z.string().trim().min(1).max(50).optional(),
    // A lista de campos ordenáveis vem da camada de aplicação: uma fonte só da verdade.
    sortBy: z.enum(ORDER_SORT_FIELDS).optional(),
    sortOrder: sortOrderSchema.optional(),
  })
  .refine(hasValidDateRange, INVALID_DATE_RANGE_ISSUE);

export const orderParamsSchema = z.object({
  // Os IDs do Olist são 32 caracteres hexadecimais, sem o formato de UUID.
  id: z.string().regex(/^[0-9a-f]{32}$/i, 'ID do pedido inválido'),
});

export type OrdersQueryInput = z.infer<typeof ordersQuerySchema>;
