import { buildSellerInsights } from '#src/application/ai/seller-analysis/rules/seller-insights.js';
import type { SellerDataSufficiencyResult } from '#src/application/ai/seller-analysis/rules/data-sufficiency.js';
import type { SellerAnalysis } from '#src/application/ai/seller-analysis/schemas/seller-analysis.schema.js';
import type { SellerListItem } from '#src/application/sellers/models/seller.types.js';

// Dados de exemplo compartilhados pelos testes de análise de vendedor.

export const sellerRequest = {
  sellerId: 'seller-1',
  from: new Date('2026-01-01'),
  to: new Date('2026-12-01'),
};

// Vendedor com volume e amostras acima de todos os limiares: veredito `sufficient`.
export const sellerMetrics: SellerListItem = {
  sellerId: 'seller-1',
  zipCodePrefix: '01310',
  city: 'sao paulo',
  state: 'SP',
  totalOrders: 120,
  totalItems: 150,
  totalItemRevenue: 15000,
  totalFreight: 2000,
  eligibleDeliveredOrders: 100,
  lateDeliveredOrders: 12,
  lateDeliveryRate: 12,
  averageReviewScore: 4.3,
  reviewCount: 90,
};

// Vendedor com 20 pedidos: acima do mínimo (10), abaixo do recomendado (30) => `limited`.
export const smallSellerMetrics: SellerListItem = {
  ...sellerMetrics,
  totalOrders: 20,
  totalItems: 24,
  eligibleDeliveredOrders: 18,
  lateDeliveredOrders: 2,
  lateDeliveryRate: 11.11,
  reviewCount: 15,
};

// Insights sem pares e sem pedidos: nenhuma comparação, distribuição vazia. Passa pela mesma regra
// pura do workflow real (as linhas do repositório falso padrão são vazias).
export const emptySellerInsights = buildSellerInsights(sellerMetrics, [], []);

export const sellerSufficiency: SellerDataSufficiencyResult = {
  status: 'sufficient',
  isSufficient: true,
  reasons: [],
};

export const sellerAnalysis: SellerAnalysis = {
  summary: 'Resumo de teste.',
  performanceLevel: 'moderate',
  findings: [
    {
      title: 'Atrasos moderados',
      description: 'Uma parcela dos pedidos foi entregue após o prazo.',
      evidence: '12 pedidos atrasados de 100 elegíveis (12%).',
    },
  ],
  recommendations: [
    {
      priority: 'medium',
      action: 'Investigar os pedidos atrasados.',
      rationale: 'A taxa de atraso é de 12%.',
    },
  ],
  limitations: ['A avaliação pertence ao pedido, não ao vendedor.'],
};
