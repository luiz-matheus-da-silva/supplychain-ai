
import {
    END,
    START,
    StateGraph,
  } from '@langchain/langgraph';
  
  import type { AnalyticsRepository } from '../../analytics/ports/analytics.repository.js';
  
  import { DeliveryAnalysisState } from './delivery-analysis.state.js';
  
  import { createCollectDeliveryMetricsNode } from './collect-delivery-metrics.node.js';
  
  export function createDeliveryAnalysisGraph(
    analyticsRepository: AnalyticsRepository,
  ) {
    const collectDeliveryMetrics = createCollectDeliveryMetricsNode(
      analyticsRepository,
    );
  
    return new StateGraph(DeliveryAnalysisState)
      .addNode('collect_delivery_metrics', collectDeliveryMetrics)
      .addEdge(START, 'collect_delivery_metrics')
      .addEdge('collect_delivery_metrics', END)
      .compile();
  }
  