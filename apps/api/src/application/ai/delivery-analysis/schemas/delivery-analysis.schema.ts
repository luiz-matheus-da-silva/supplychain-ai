import { z } from 'zod';

export const DeliveryAnalysisSchema = z.object({
  summary: z.string().min(1),

  riskLevel: z.enum(['low', 'moderate', 'high']),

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

  // Ressalvas que afetam a confiança da análise (amostra, dados ausentes, hipóteses).
  limitations: z.array(z.string().min(1)),
});

export type DeliveryAnalysis = z.infer<typeof DeliveryAnalysisSchema>;
