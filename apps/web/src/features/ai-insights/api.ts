import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { z } from 'zod';

import { apiGet, apiPost } from '@/lib/api/client';
import { paginationSchema } from '@/lib/api/pagination';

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

const periodTotalsSchema = z.object({
  from: z.string(),
  to: z.string(),
  days: z.number(),
  activeDays: z.number(),
  activeDayPercent: z.number(),
  orders: z.number(),
  items: z.number(),
  revenue: z.number(),
  averageTicket: z.number().nullable(),
  itemsPerDay: z.number(),
  ordersPerDay: z.number(),
});

const variationSchema = z.object({
  current: z.number(),
  comparison: z.number(),
  change: z.number(),
  // `null` quando a base é zero: não existe percentual sobre zero.
  changePercent: z.number().nullable(),
});

const categoryMoveSchema = z.object({
  category: z.string(),
  categoryEnglish: z.string().nullable(),
  currentItems: z.number(),
  comparisonItems: z.number(),
  change: z.number(),
  changePercent: z.number().nullable(),
  shareOfTotalChange: z.number().nullable(),
  currentShare: z.number(),
  comparisonShare: z.number(),
  shareChangePp: z.number(),
  status: z.enum(['new', 'gone', 'regular']),
});

const seriesPointSchema = z.object({
  month: z.string(),
  orders: z.number(),
  items: z.number(),
  revenue: z.number(),
  activeDays: z.number(),
  partial: z.boolean(),
});

// Totais, variações, ranking, série e contexto. Calculado pela aplicação, nunca pelo modelo.
const demandVariationsSchema = z.object({
  current: periodTotalsSchema,
  comparison: periodTotalsSchema,
  overall: z.object({
    orders: variationSchema,
    items: variationSchema,
    revenue: variationSchema,
    averageTicket: variationSchema.nullable(),
    itemsPerDay: variationSchema,
    direction: z.enum(['growth', 'decline', 'stable']),
  }),
  // `null` quando a análise é de uma categoria só.
  categories: z
    .object({
      topGainers: z.array(categoryMoveSchema),
      topLosers: z.array(categoryMoveSchema),
      topShareShifts: z.array(categoryMoveSchema),
      top3ShareOfMovement: z.number().nullable(),
      uncategorizedItems: z.object({ current: z.number(), comparison: z.number() }),
      analyzedCategories: z.number(),
    })
    .nullable(),
  series: z.object({ current: z.array(seriesPointSchema), comparison: z.array(seriesPointSchema) }),
  context: z.object({
    sameSeason: z.boolean(),
    durationMismatch: z.boolean(),
    thinCoverage: z.boolean(),
  }),
  limitations: z.array(z.string()),
});

const demandReportSchema = z.object({
  category: z.string().nullable(),
  totals: z.object({ current: periodTotalsSchema, comparison: periodTotalsSchema }),
  // `null` só quando a amostra é insuficiente. Continua preenchido quando o modelo degrada.
  variations: demandVariationsSchema.nullable(),
  sufficiency: sufficiencySchema,
  analysis: z
    .object({
      summary: z.string(),
      findings: findingsSchema,
      recommendations: recommendationsSchema,
      limitations: z.array(z.string()),
    })
    .nullable(),
  degraded: degradedSchema,
});

const workflowSchema = z.enum(['delivery', 'seller', 'demand']);
const executionStatusSchema = z.enum(['completed', 'degraded', 'insufficient_data', 'failed']);

const analysisSummarySchema = z.object({
  id: z.string(),
  workflow: workflowSchema,
  status: executionStatusSchema,
  startedAt: z.string(),
  finishedAt: z.string(),
  durationMs: z.number(),
  model: z.string().nullable(),
  // Mensagem controlada: o detalhe técnico fica só no log do servidor.
  errorMessage: z.string().nullable(),
  summary: z.string().nullable(),
});

const analysesListSchema = z.object({
  data: z.array(analysisSummarySchema),
  pagination: paginationSchema,
});

const analysisDetailSchema = analysisSummarySchema.extend({
  request: z.unknown(),
  result: z.unknown(),
});

const categoryOptionsSchema = z.object({
  data: z.array(z.object({ categoryName: z.string() })),
});

export type DeliveryReport = z.infer<typeof deliveryReportSchema>;
export type DeliveryBreakdowns = z.infer<typeof deliveryBreakdownsSchema>;
export type DeliveryBreakdown = z.infer<typeof deliveryBreakdownSchema>;
export type DeliveryGroup = z.infer<typeof deliveryGroupSchema>;
export type SellerInsights = z.infer<typeof sellerInsightsSchema>;
export type PeerComparison = z.infer<typeof peerComparisonSchema>;
export type TrendDirection = z.infer<typeof trendDirectionSchema>;
export type SellerReport = z.infer<typeof sellerReportSchema>;

export type AnalysisWorkflow = z.infer<typeof workflowSchema>;
export type ExecutionStatus = z.infer<typeof executionStatusSchema>;
export type AnalysisSummary = z.infer<typeof analysisSummarySchema>;
export type AnalysisDetail = z.infer<typeof analysisDetailSchema>;

/** Valida o relatório guardado com o mesmo schema da execução: histórico e execução não divergem. */
export const parseStoredReport = {
  delivery: (value: unknown) => deliveryReportSchema.safeParse(value),
  seller: (value: unknown) => sellerReportSchema.safeParse(value),
  demand: (value: unknown) => demandReportSchema.safeParse(value),
};

export type DemandReport = z.infer<typeof demandReportSchema>;
export type DemandVariations = z.infer<typeof demandVariationsSchema>;
export type DemandPeriodTotals = z.infer<typeof periodTotalsSchema>;
export type DemandVariation = z.infer<typeof variationSchema>;
export type DemandCategoryMove = z.infer<typeof categoryMoveSchema>;
export type DemandSeriesPoint = z.infer<typeof seriesPointSchema>;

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

/** Os dois períodos são sempre explícitos (YYYY-MM-DD, dias inclusivos). */
export interface DemandRequest {
  current: { from: string; to: string };
  comparison: { from: string; to: string };
  category?: string | undefined;
}

export const useDemandAnalysis = () =>
  useMutation({
    mutationFn: (input: DemandRequest) =>
      apiPost('/api/ai/demand-analysis', input, demandReportSchema),
  });

/** Nomes das categorias para o filtro (o dataset tem 73, cabem numa página de 100). */
export const useCategoryOptions = () =>
  useQuery({
    queryKey: ['category-options'],
    queryFn: ({ signal }) =>
      apiGet('/api/categories', categoryOptionsSchema, {
        params: { limit: 100, sortBy: 'categoryName', sortOrder: 'asc' },
        signal,
      }),
    staleTime: Infinity,
  });

export interface AnalysesFilters {
  page: number;
  workflow?: AnalysisWorkflow | undefined;
  status?: ExecutionStatus | undefined;
}

export const useAnalyses = (filters: AnalysesFilters) =>
  useQuery({
    queryKey: ['ai-analyses', filters],
    queryFn: ({ signal }) =>
      apiGet('/api/ai/analyses', analysesListSchema, {
        params: { ...filters, limit: 10 },
        signal,
      }),
    placeholderData: keepPreviousData,
  });

export const useAnalysis = (id: string | undefined) =>
  useQuery({
    queryKey: ['ai-analysis', id],
    queryFn: ({ signal }) =>
      apiGet(`/api/ai/analyses/${id as string}`, analysisDetailSchema, { signal }),
    enabled: id !== undefined,
  });
