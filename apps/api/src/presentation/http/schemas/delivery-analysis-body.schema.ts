import { analyticsQuerySchema, type AnalyticsQuery } from './analytics-query.schema.js';

/**
 * Corpo do POST /api/ai/delivery-analysis.
 *
 * O período segue exatamente as mesmas regras dos endpoints de analytics
 * (`from` e `to` opcionais no formato YYYY-MM-DD, com `from <= to`), então
 * reaproveitamos o schema em vez de duplicá-lo.
 */
export const deliveryAnalysisBodySchema = analyticsQuerySchema;

export type DeliveryAnalysisBody = AnalyticsQuery;
