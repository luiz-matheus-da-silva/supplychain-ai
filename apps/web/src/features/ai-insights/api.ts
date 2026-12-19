import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';

import { apiPost } from '@/lib/api/client';

const sufficiencySchema = z.object({
  status: z.enum(['sufficient', 'limited', 'insufficient']),
  isSufficient: z.boolean(),
  reasons: z.array(z.string()),
});

const findingsSchema = z.array(
  z.object({ title: z.string(), description: z.string(), evidence: z.string() }),
);

const recommendationsSchema = z.array(
  z.object({
    priority: z.enum(['low', 'medium', 'high']),
    action: z.string(),
    rationale: z.string(),
  }),
);

// Preenchido quando o modelo falhou: as métricas continuam válidas, a análise é nula.
const degradedSchema = z.object({ reason: z.string() }).nullable();

const deliveryGroupSchema = z.object({
  key: z.string(),
  totalDeliveredOrders: z.number(),
  lateDeliveredOrders: z.number(),
  lateDeliveryRate: z.number(),
  differenceVsNationalPp: z.number(),
  shareOfLateOrders: z.number().nullable(),
});

const deliveryBreakdownSchema = z.object({
  groups: z.array(deliveryGroupSchema),
  eligibleGroups: z.number(),
  omittedGroups: z.number(),
});

// Onde os atrasos se concentram. Calculado pela aplicação, nunca pelo modelo.
const deliveryBreakdownsSchema = z.object({
  customerState: deliveryBreakdownSchema,
  route: deliveryBreakdownSchema,
  limitations: z.array(z.string()),
});

const deliveryReportSchema = z.object({
  metrics: z.object({
    totalDeliveredOrders: z.number(),
    onTimeDeliveredOrders: z.number(),
    lateDeliveredOrders: z.number(),
    lateDeliveryRate: z.number(),
    averageDeliveryDays: z.number().nullable(),
    onTimeDeliveryRate: z.number().nullable(),
  }),
  // `null` só quando a amostra é insuficiente (os recortes nem são consultados).
  breakdowns: deliveryBreakdownsSchema.nullable(),
  sufficiency: sufficiencySchema,
  analysis: z
    .object({
      summary: z.string(),
      riskLevel: z.enum(['low', 'moderate', 'high']),
      findings: findingsSchema,
      recommendations: recommendationsSchema,
      limitations: z.array(z.string()),
    })
    .nullable(),
  degraded: degradedSchema,
});

const peerComparisonSchema = z.object({
  peerCount: z.number(),
  peerMedian: z.number(),
  peerP25: z.number(),
  peerP75: z.number(),
  differenceVsMedian: z.number(),
  betterThanPeersPercent: z.number(),
});

const trendDirectionSchema = z.enum(['improving', 'worsening', 'stable', 'insufficient']);

const quarterPointSchema = z.object({
  quarter: z.string(),
  eligibleDeliveredOrders: z.number(),
  lateDeliveredOrders: z.number(),
  lateDeliveryRate: z.number().nullable(),
  reviewCount: z.number(),
  averageReviewScore: z.number().nullable(),
});

const punctualityGroupSchema = z.object({
  reviewCount: z.number(),
  averageScore: z.number().nullable(),
});

// Comparação com os outros vendedores, notas e tendência. Calculado pela aplicação, nunca pelo modelo.
const sellerInsightsSchema = z.object({
  benchmark: z.object({
    lateDeliveryRate: peerComparisonSchema.nullable(),
    averageReviewScore: peerComparisonSchema.nullable(),
  }),
  scoreDistribution: z.object({
    totalReviews: z.number(),
    counts: z.object({
      '1': z.number(),
      '2': z.number(),
      '3': z.number(),
      '4': z.number(),
      '5': z.number(),
    }),
    negativeShare: z.number().nullable(),
    neutralShare: z.number().nullable(),
    positiveShare: z.number().nullable(),
  }),
  scoreByPunctuality: z.object({
    onTime: punctualityGroupSchema,
    late: punctualityGroupSchema,
    gap: z.number().nullable(),
  }),
  trend: z.object({
    quarters: z.array(quarterPointSchema),
    lateDeliveryRate: z.object({
      direction: trendDirectionSchema,
      changePp: z.number().nullable(),
    }),
    averageReviewScore: z.object({
      direction: trendDirectionSchema,
      change: z.number().nullable(),
    }),
  }),
  limitations: z.array(z.string()),
});

const sellerReportSchema = z.object({
  // `null` só quando a amostra é insuficiente (os insights nem são consultados).
  insights: sellerInsightsSchema.nullable(),
  metrics: z.object({
    sellerId: z.string(),
    city: z.string().nullable(),
    state: z.string().nullable(),
    totalOrders: z.number(),
    totalItems: z.number(),
    totalItemRevenue: z.number(),
    totalFreight: z.number(),
    eligibleDeliveredOrders: z.number(),
    lateDeliveredOrders: z.number(),
    lateDeliveryRate: z.number().nullable(),
    averageReviewScore: z.number().nullable(),
    reviewCount: z.number(),
  }),
  sufficiency: sufficiencySchema,
  analysis: z
    .object({
      summary: z.string(),
      performanceLevel: z.enum(['low', 'moderate', 'high', 'undetermined']),
      findings: findingsSchema,
      recommendations: recommendationsSchema,
      limitations: z.array(z.string()),
    })
    .nullable(),
  degraded: degradedSchema,
});

export type DeliveryReport = z.infer<typeof deliveryReportSchema>;
export type DeliveryBreakdowns = z.infer<typeof deliveryBreakdownsSchema>;
export type DeliveryBreakdown = z.infer<typeof deliveryBreakdownSchema>;
export type DeliveryGroup = z.infer<typeof deliveryGroupSchema>;
export type SellerInsights = z.infer<typeof sellerInsightsSchema>;
export type PeerComparison = z.infer<typeof peerComparisonSchema>;
export type TrendDirection = z.infer<typeof trendDirectionSchema>;
export type SellerReport = z.infer<typeof sellerReportSchema>;

export interface Period {
  from?: string | undefined;
  to?: string | undefined;
}

export const useDeliveryAnalysis = () =>
  useMutation({
    mutationFn: (period: Period) =>
      apiPost('/api/ai/delivery-analysis', period, deliveryReportSchema),
  });

export const useSellerAnalysis = () =>
  useMutation({
    mutationFn: (input: Period & { sellerId: string }) =>
      apiPost('/api/ai/seller-analysis', input, sellerReportSchema),
  });
