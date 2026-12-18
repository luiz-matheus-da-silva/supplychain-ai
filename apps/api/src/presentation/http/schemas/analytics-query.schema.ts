import { z } from 'zod';

import { dateRangeShape, hasValidDateRange, INVALID_DATE_RANGE_ISSUE } from './common.schema.js';

export const analyticsQuerySchema = z
  .object(dateRangeShape)
  .refine(hasValidDateRange, INVALID_DATE_RANGE_ISSUE);

export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>;
