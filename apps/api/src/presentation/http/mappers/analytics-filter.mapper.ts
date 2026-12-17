
import type { AnalyticsDateFilter } from '../../../application/analytics/models/analytics.types.js';

import type { AnalyticsQuery } from '../schemas/analytics-query.schema.js';

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

export function toAnalyticsDateFilter(
  query: AnalyticsQuery,
): AnalyticsDateFilter {
  const filters: AnalyticsDateFilter = {};

  if (query.from) {
    filters.from = new Date(`${query.from}T00:00:00.000Z`);
  }

  if (query.to) {
    const inclusiveEnd = new Date(`${query.to}T00:00:00.000Z`);

    filters.to = new Date(
      inclusiveEnd.getTime() + DAY_IN_MILLISECONDS,
    );
  }

  return filters;
}
