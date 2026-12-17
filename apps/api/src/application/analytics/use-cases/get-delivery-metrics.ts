
import type { AnalyticsRepository } from '../ports/analytics.repository.js';
import type {
  AnalyticsDateFilter,
  DeliveryMetrics,
} from '../models/analytics.types.js';

export class GetDeliveryMetrics {
  constructor(
    private readonly analyticsRepository: AnalyticsRepository,
  ) {}

  async execute(
    filters: AnalyticsDateFilter = {},
  ): Promise<DeliveryMetrics> {
    return this.analyticsRepository.getDeliveryMetrics(filters);
  }
}
