import { z } from 'zod';

/**
 * Saída estruturada do modelo na análise de demanda.
 *
 * Não há campo de "direção" nem de "nível": a direção geral (`growth`, `decline`, `stable`) é
 * calculada em código (`overall.direction`) e o modelo só a descreve. Também não há campo de
 * previsão: o requisito RF-014 proíbe afirmar previsão sem modelo validado.
 */
export const DemandAnalysisSchema = z.object({
  summary: z.string().min(1),

  findings: z.array(
    z.object({
      title: z.string().min(1),
      description: z.string().min(1),
      evidence: z.string().min(1),
    }),
  ),

  recommendations: z.array(
    z.object({
      priority: z.enum(['low', 'medium', 'high']),
      action: z.string().min(1),
      rationale: z.string().min(1),
    }),
  ),

  limitations: z.array(z.string().min(1)),
});

export type DemandAnalysis = z.infer<typeof DemandAnalysisSchema>;
