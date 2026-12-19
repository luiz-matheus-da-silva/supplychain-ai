import { z } from 'zod';

export const SellerAnalysisSchema = z.object({
  summary: z.string().min(1),

  performanceLevel: z.enum(['low', 'moderate', 'high', 'undetermined']),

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

export type SellerAnalysis = z.infer<typeof SellerAnalysisSchema>;
