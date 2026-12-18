
import {
    END,
    START,
    StateGraph,
  } from '@langchain/langgraph';
  
  import type { AnalyticsRepository } from '../../analytics/ports/analytics.repository.js';
  
  import {
    createCollectDeliveryMetricsNode,
  } from './collect-delivery-metrics.node.js';
  
  import {
    createAnalyzeDeliveryMetricsNode,
    type DeliveryAnalysisChain,
  } from './analyze-delivery-metrics.node.js';
  
  import { DeliveryAnalysisState } from './delivery-analysis.state.js';
  
  export function createDeliveryAnalysisGraph(
    analyticsRepository: AnalyticsRepository,
    chain: DeliveryAnalysisChain,
  ) {
    const collectDeliveryMetrics =
      createCollectDeliveryMetricsNode(analyticsRepository);
  
    const analyzeDeliveryMetrics =
      createAnalyzeDeliveryMetricsNode(chain);
  
    return new StateGraph(DeliveryAnalysisState)
      .addNode('collect_delivery_metrics', collectDeliveryMetrics)
      .addNode('analyze_delivery_metrics', analyzeDeliveryMetrics)
      .addEdge(START, 'collect_delivery_metrics')
      .addEdge('collect_delivery_metrics', 'analyze_delivery_metrics')
      .addEdge('analyze_delivery_metrics', END)
      .compile();
  }
  