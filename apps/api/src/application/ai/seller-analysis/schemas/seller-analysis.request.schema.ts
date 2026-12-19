import { z } from 'zod';

/**
 * Schema Zod da solicitação de análise de um vendedor.
 *
 * Cada execução analisa UM vendedor (`sellerId` obrigatório), em um período opcional.
 * Valida a regra de domínio: a data final deve ser posterior à inicial.
 *
 * `from` é inclusiva e `to` é o limite final exclusivo.
 */
export const SellerAnalysisRequestSchema = z
  .object({
    sellerId: z.string().min(1),
    from: z.date().optional(),
    to: z.date().optional(),
  })
  .superRefine((data, ctx) => {
    // Compara as datas somente quando ambas foram informadas.
    if (data.from && data.to && data.from >= data.to) {
      ctx.addIssue({
        code: 'custom',
        path: ['to'],
        message: 'A data final deve ser posterior à data inicial.',
      });
    }
  });

export type SellerAnalysisRequest = z.infer<typeof SellerAnalysisRequestSchema>;
