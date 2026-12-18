import { z } from 'zod';

/**
 * Schema Zod do pedido de análise de entregas: um período opcional.
 *
 * Valida a regra de domínio "o fim deve ser posterior ao início". `from` é
 * inclusivo e `to` é o limite final exclusivo, como em `AnalyticsDateFilter`.
 *
 * Ainda não está ligado ao grafo nem à rota: o corpo HTTP é validado hoje por
 * `presentation/http/schemas/delivery-analysis-body.schema.ts`, que trabalha com
 * strings. Este schema valida o pedido já convertido para `Date`.
 */
export const DeliveryAnalysisRequestSchema = z
  .object({
    from: z.date().optional(),
    to: z.date().optional(),
  })
  .superRefine((data, ctx) => {
    // Só compara quando as duas datas existem; uma só delas já é um período válido.
    if (data.from && data.to && data.from >= data.to) {
      ctx.addIssue({
        code: 'custom',
        path: ['to'],
        message: 'The end date must be later than the start date.',
      });
    }
  });

export type DeliveryAnalysisRequest = z.infer<typeof DeliveryAnalysisRequestSchema>;
