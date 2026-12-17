
import type { AnalyticsRepository } from '../ports/analytics.repository.js';
import type {
  AnalyticsDateFilter,
  DashboardSummary,
} from '../models/analytics.types.js';

export class GetDashboardSummary {
  constructor(
    private readonly analyticsRepository: AnalyticsRepository,
  ) {}

  async execute(
    filters: AnalyticsDateFilter = {},
  ): Promise<DashboardSummary> {
    return this.analyticsRepository.getDashboardSummary(filters);
  }
}
