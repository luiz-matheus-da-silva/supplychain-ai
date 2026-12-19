import { z } from 'zod';

import { validateDemandPeriods } from '../rules/demand-periods.js';

/** Um período em dias inteiros (UTC): `from` inclusivo e `to` EXCLUSIVO. */
const PeriodSchema = z.object({ from: z.date(), to: z.date() });

/**
 * Schema Zod da solicitação de análise de demanda: os DOIS períodos são obrigatórios e
 * explícitos (o servidor nunca adivinha "o período anterior") e a categoria é opcional.
 *
 * As regras de domínio (sobreposição, tamanho mínimo e máximo, intervalo válido) vêm de
 * `validateDemandPeriods`, a mesma função que a borda HTTP usa, para as duas camadas nunca
 * divergirem.
 */
export const DemandAnalysisRequestSchema = z
  .object({
    current: PeriodSchema,
    comparison: PeriodSchema,
    category: z.string().min(1).optional(),
  })
  .superRefine((data, ctx) => {
    for (const message of validateDemandPeriods(data)) {
      ctx.addIssue({ code: 'custom', message });
    }
  });

export type DemandAnalysisRequest = z.infer<typeof DemandAnalysisRequestSchema>;
