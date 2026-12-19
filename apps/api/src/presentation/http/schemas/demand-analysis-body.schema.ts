import { z } from 'zod';

import { validateDemandPeriods } from '../../../application/ai/demand-analysis/rules/demand-periods.js';
import { toDemandPeriod } from '../mappers/demand-period.mapper.js';

import { dateSchema } from './common.schema.js';

/** Um período em dias INCLUSIVOS (YYYY-MM-DD), com os dois extremos obrigatórios. */
const periodSchema = z.object({ from: dateSchema, to: dateSchema });

/**
 * Corpo do POST /api/ai/demand-analysis.
 *
 * Os dois períodos são obrigatórios e explícitos: o servidor nunca adivinha "o período anterior".
 * As regras de domínio (sobreposição, tamanho mínimo e máximo, `from <= to`) vêm de
 * `validateDemandPeriods`, a mesma função do schema da aplicação, para as duas bordas não
 * divergirem.
 */
export const demandAnalysisBodySchema = z
  .object({
    current: periodSchema,
    comparison: periodSchema,
    category: z.string().trim().min(1).max(100).optional(),
  })
  .superRefine((body, ctx) => {
    for (const message of validateDemandPeriods({
      current: toDemandPeriod(body.current),
      comparison: toDemandPeriod(body.comparison),
    })) {
      ctx.addIssue({ code: 'custom', message });
    }
  });

export type DemandAnalysisBody = z.infer<typeof demandAnalysisBodySchema>;
