import type { DeliveryMetrics } from '#src/application/analytics/models/analytics.types.js';
import type { DeliveryAnalysisMetrics } from '#src/application/ai/delivery-analysis/rules/delivery-analysis.metrics.js';
import type { DeliveryAnalysis } from '#src/application/ai/delivery-analysis/schemas/delivery-analysis.schema.js';

// Dados de exemplo compartilhados pelos testes de análise de entregas.
// Ficam em um lugar só para que mudanças no contrato apareçam em um único ponto.

export const deliveryRequest = {
  from: new Date('2026-01-01'),
  to: new Date('2026-12-01'),
};

// Métricas como o repositório as devolve (sem percentuais derivados).
export const deliveryMetrics: DeliveryMetrics = {
  totalDeliveredOrders: 100,
  onTimeDeliveredOrders: 80,
  lateDeliveredOrders: 20,
  lateDeliveryRate: 20,
  averageDeliveryDays: 12.5,
};

// Métricas como o grafo as guarda no State: repositório + percentuais calculados em código.
export const deliveryAnalysisMetrics: DeliveryAnalysisMetrics = {
  ...deliveryMetrics,
  onTimeDeliveryRate: 80,
};

export const deliveryAnalysis: DeliveryAnalysis = {
  summary: 'Resumo de teste.',
  riskLevel: 'moderate',
  findings: [
    {
      title: 'Atrasos moderados',
      description: 'Uma parcela dos pedidos foi entregue após o prazo.',
      evidence: '20 pedidos atrasados de 100 entregues.',
    },
  ],
  recommendations: [
    {
      priority: 'medium',
      action: 'Investigar os pedidos atrasados.',
      rationale: 'A taxa de atraso é de 20%.',
    },
  ],
};
