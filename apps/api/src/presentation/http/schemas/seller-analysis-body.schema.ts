import { z } from 'zod';

import { dateRangeShape, hasValidDateRange, INVALID_DATE_RANGE_ISSUE } from './common.schema.js';

/**
 * Corpo do POST /api/ai/seller-analysis.
 *
 * `sellerId` é obrigatório (cada execução analisa um vendedor); o período segue as mesmas
 * regras dos demais endpoints (`from` e `to` opcionais em YYYY-MM-DD, com `from <= to`).
 */
export const sellerAnalysisBodySchema = z
  .object({
    sellerId: z.string().trim().min(1).max(50),
    ...dateRangeShape,
  })
  .refine(hasValidDateRange, INVALID_DATE_RANGE_ISSUE);

export type SellerAnalysisBody = z.infer<typeof sellerAnalysisBodySchema>;
