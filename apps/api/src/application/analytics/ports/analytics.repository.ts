
import type {
    AnalyticsDateFilter,
    DashboardSummary,
    DeliveryMetrics,
  } from '../models/analytics.types.js';
  
  export interface AnalyticsRepository {
    getDashboardSummary(
      filters: AnalyticsDateFilter,
    ): Promise<DashboardSummary>;
  
    getDeliveryMetrics(
      filters: AnalyticsDateFilter,
    ): Promise<DeliveryMetrics>;
  }
  