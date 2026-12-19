export const ORDER_ID = '35a972d7f8436f405b56e36add1a7140';

export const summary = {
  totalOrders: 1234,

  totalItemRevenue: 5000,

  totalFreight: 700,

  averageOrderValue: 4.05,

  lateDeliveredOrders: 10,

  lateDeliveryRate: 8.11,

  averageReviewScore: 4.09,
};

export const metrics = {
  totalDeliveredOrders: 100,

  onTimeDeliveredOrders: 90,

  lateDeliveredOrders: 10,

  lateDeliveryRate: 10,
};

const pagination = (totalPages = 1) => ({ page: 1, limit: 20, totalItems: 1, totalPages });

const order = {
  orderId: ORDER_ID,

  customerId: '898b7fee99c4e42170ab69ba59be0a8b',

  status: 'delivered',

  purchaseTimestamp: '2018-08-29T21:00:00.000Z',

  deliveredCustomerAt: '2018-09-08T12:00:00.000Z',

  estimatedDeliveryAt: '2018-09-05T06:00:00.000Z',
};

export const orders = {
  data: [{ ...order, itemCount: 2, totalItemValue: 100, totalFreight: 10 }],

  pagination: pagination(3),
};

export const orderDetail = {
  data: {
    ...order,

    approvedAt: null,

    deliveredCarrierAt: null,

    items: [
      {
        orderItemId: 1,

        productId: 'produto-1',

        sellerId: 'vendedor-1',

        sellerCity: null,

        sellerState: null,

        categoryName: null,

        price: 84.99,

        freightValue: 8.76,
      },
    ],

    payments: [{ sequential: 1, type: 'credit_card', installments: 3, value: 93.75 }],

    reviews: [{ reviewId: 'r1', score: 2, commentTitle: null, commentMessage: 'Nao recebi' }],
  },
};

export const products = {
  data: [
    {
      productId: '00066f42aeeb9f3007548bb9d3f33c38',

      categoryName: 'perfumaria',

      categoryNameEnglish: null,

      nameLength: 53,

      descriptionLength: null,

      photosQuantity: 0,

      weightG: null,

      lengthCm: 20,

      heightCm: 16,

      widthCm: 16,
    },
  ],

  pagination: pagination(),
};

export const sellers = {
  data: [
    {
      sellerId: '0015a82c2db000af6aaaf3ae2ecb0532',

      zipCodePrefix: '09080',

      city: 'santo andre',

      state: 'SP',

      totalOrders: 1,

      totalItems: 1,

      totalItemRevenue: 0,

      totalFreight: 0,

      eligibleDeliveredOrders: 0,

      lateDeliveredOrders: 0,

      lateDeliveryRate: null,

      averageReviewScore: null,

      reviewCount: 0,
    },
  ],

  pagination: pagination(),

  metadata: {
    period: { from: '2018-01-01', to: '2018-12-31', reference: 'order_purchase_timestamp' },

    metricDefinitions: { lateDeliveryRate: 'Definição da taxa enviada pela API.' },

    limitations: ['Limitação enviada pela API.'],
  },
};

export const categories = {
  data: [
    {
      categoryName: 'cama_mesa_banho',
      categoryNameEnglish: 'bed_bath_table',
      productCount: 2,
      totalOrders: 4,
      totalItems: 5,
      totalItemRevenue: 660,
      eligibleDeliveredOrders: 3,
      lateDeliveredOrders: 2,
      lateDeliveryRate: 66.67,
    },
  ],
  pagination: pagination(),
  metadata: {
    period: { from: '2018-01-01', to: '2018-01-31', reference: 'order_purchase_timestamp' },
    metricDefinitions: { lateDeliveryRate: 'Definição da taxa enviada pela API.' },
    limitations: ['Limitação enviada pela API.'],
  },
};

const sufficientSample = { status: 'sufficient', isSufficient: true, reasons: [] };

export const deliveryReport = {
  metrics: {
    totalDeliveredOrders: 1000,
    onTimeDeliveredOrders: 900,
    lateDeliveredOrders: 100,
    lateDeliveryRate: 10,
    averageDeliveryDays: 12.5,
    onTimeDeliveryRate: 90,
  },
  breakdowns: {
    customerState: {
      groups: [
        {
          key: 'AL',
          totalDeliveredOrders: 200,
          lateDeliveredOrders: 100,
          lateDeliveryRate: 50,
          differenceVsNationalPp: 40,
          shareOfLateOrders: 25,
        },
        {
          key: 'SP',
          totalDeliveredOrders: 500,
          lateDeliveredOrders: 10,
          lateDeliveryRate: 2,
          differenceVsNationalPp: -8,
          shareOfLateOrders: null,
        },
      ],
      eligibleGroups: 4,
      omittedGroups: 20,
    },
    route: { groups: [], eligibleGroups: 0, omittedGroups: 30 },
    limitations: ['Os recortes mostram onde, não por quê.'],
  },
  sufficiency: sufficientSample,
  analysis: {
    summary: 'A taxa de atraso é de 10%, um ponto de atenção moderado.',
    riskLevel: 'moderate',
    findings: [
      {
        title: 'Atrasos moderados',
        description: 'Uma parcela das entregas passou do prazo.',
        evidence: '100 pedidos atrasados de 1000 entregues.',
      },
    ],
    recommendations: [
      { priority: 'high', action: 'Investigar os atrasos.', rationale: 'Taxa de 10%.' },
    ],
    limitations: ['Dataset histórico, não representa a situação atual.'],
  },
  degraded: null,
};

const peerComparison = {
  peerCount: 40,
  peerMedian: 10,
  peerP25: 6,
  peerP75: 14,
  differenceVsMedian: 2,
  betterThanPeersPercent: 35,
};

export const sellerInsights = {
  benchmark: {
    lateDeliveryRate: peerComparison,
    averageReviewScore: {
      peerCount: 38,
      peerMedian: 4.1,
      peerP25: 3.8,
      peerP75: 4.4,
      differenceVsMedian: 0.2,
      betterThanPeersPercent: 62.5,
    },
  },
  scoreDistribution: {
    totalReviews: 100,
    counts: { '1': 10, '2': 5, '3': 10, '4': 25, '5': 50 },
    negativeShare: 15,
    neutralShare: 10,
    positiveShare: 75,
  },
  scoreByPunctuality: {
    onTime: { reviewCount: 80, averageScore: 4.5 },
    late: { reviewCount: 12, averageScore: 2.5 },
    gap: 2,
  },
  trend: {
    quarters: [
      {
        quarter: '2017-T4',
        eligibleDeliveredOrders: 40,
        lateDeliveredOrders: 4,
        lateDeliveryRate: 10,
        reviewCount: 35,
        averageReviewScore: 4.4,
      },
      {
        quarter: '2018-T1',
        eligibleDeliveredOrders: 4,
        lateDeliveredOrders: 2,
        lateDeliveryRate: null,
        reviewCount: 3,
        averageReviewScore: null,
      },
      {
        quarter: '2018-T2',
        eligibleDeliveredOrders: 50,
        lateDeliveredOrders: 15,
        lateDeliveryRate: 30,
        reviewCount: 40,
        averageReviewScore: 3.9,
      },
    ],
    lateDeliveryRate: { direction: 'worsening', changePp: 20 },
    averageReviewScore: { direction: 'worsening', change: -0.5 },
  },
  limitations: ['Nota por prazo e tendência mostram associação, não causa.'],
};

export const sellerReport = {
  insights: sellerInsights,
  metrics: {
    sellerId: 'seller-1',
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
  },
  sufficiency: sufficientSample,
  analysis: {
    summary: 'Vendedor com desempenho moderado.',
    performanceLevel: 'moderate',
    findings: [],
    recommendations: [],
    limitations: ['A avaliação pertence ao pedido.'],
  },
  degraded: null,
};

const demandTotals = (
  from: string,
  to: string,
  orders: number,
  items: number,
  revenue: number,
) => ({
  from,
  to,
  days: 31,
  activeDays: 31,
  activeDayPercent: 100,
  orders,
  items,
  revenue,
  averageTicket: revenue / orders,
  itemsPerDay: items / 31,
  ordersPerDay: orders / 31,
});

const demandMove = (overrides: Record<string, unknown>) => ({
  category: 'cama_mesa_banho',
  categoryEnglish: 'bed_bath_table',
  currentItems: 200,
  comparisonItems: 100,
  change: 100,
  changePercent: 100,
  shareOfTotalChange: 83.3,
  currentShare: 55.6,
  comparisonShare: 41.7,
  shareChangePp: 13.9,
  status: 'regular',
  ...overrides,
});

const demandCurrent = demandTotals('2018-01-01', '2018-01-31', 300, 360, 36000);
const demandComparison = demandTotals('2017-01-01', '2017-01-31', 200, 240, 24000);

export const demandVariations = {
  current: demandCurrent,
  comparison: demandComparison,
  overall: {
    orders: { current: 300, comparison: 200, change: 100, changePercent: 50 },
    items: { current: 360, comparison: 240, change: 120, changePercent: 50 },
    revenue: { current: 36000, comparison: 24000, change: 12000, changePercent: 50 },
    averageTicket: { current: 120, comparison: 120, change: 0, changePercent: 0 },
    itemsPerDay: { current: 11.6, comparison: 7.74, change: 3.87, changePercent: 50 },
    direction: 'growth',
  },
  categories: {
    topGainers: [
      demandMove({}),
      demandMove({
        category: 'esporte_lazer',
        categoryEnglish: 'sports_leisure',
        currentItems: 40,
        comparisonItems: 0,
        change: 40,
        changePercent: null,
        status: 'new',
      }),
    ],
    topLosers: [
      demandMove({
        category: 'moveis_decoracao',
        categoryEnglish: 'furniture_decor',
        currentItems: 60,
        comparisonItems: 140,
        change: -80,
        changePercent: -57.1,
        shareOfTotalChange: -66.7,
        shareChangePp: -10,
      }),
    ],
    topShareShifts: [demandMove({})],
    top3ShareOfMovement: 91.2,
    uncategorizedItems: { current: 0, comparison: 0 },
    analyzedCategories: 3,
  },
  series: {
    current: [
      { month: '2018-01', orders: 300, items: 360, revenue: 36000, activeDays: 31, partial: false },
    ],
    comparison: [
      { month: '2017-01', orders: 200, items: 240, revenue: 24000, activeDays: 31, partial: false },
    ],
  },
  context: { sameSeason: true, durationMismatch: false, thinCoverage: false },
  limitations: ['Limiares de comparação são cortes práticos.'],
};

export const demandReport = {
  category: null,
  totals: { current: demandCurrent, comparison: demandComparison },
  variations: demandVariations,
  sufficiency: sufficientSample,
  analysis: {
    summary: 'A demanda cresceu entre os dois períodos.',
    findings: [
      {
        title: 'Cama, mesa e banho puxou o ganho',
        description: 'A categoria explica a maior parte da alta.',
        evidence: 'shareOfTotalChange 83,3%',
      },
    ],
    recommendations: [
      {
        priority: 'medium',
        action: 'Investigar cama_mesa_banho',
        rationale: 'Maior ganho absoluto.',
      },
    ],
    limitations: ['Período curto.'],
  },
  degraded: null,
};

export const ANALYSIS_ID = '3f2b8c1e-9d4a-4e6b-8c7a-1b2c3d4e5f60';

const analysisSummary = (overrides: Record<string, unknown>) => ({
  id: ANALYSIS_ID,
  workflow: 'delivery',
  status: 'completed',
  startedAt: '2018-03-01T13:00:00.000Z',
  finishedAt: '2018-03-01T13:00:42.000Z',
  durationMs: 42_000,
  model: 'qwen2.5vl:7b',
  errorMessage: null,
  summary: 'Resumo escrito pelo modelo.',
  ...overrides,
});

export const analysesList = {
  data: [
    analysisSummary({}),
    analysisSummary({
      id: 'b0000000-0000-4000-8000-000000000002',
      workflow: 'demand',
      status: 'degraded',
      durationMs: 128_000,
      errorMessage: 'A interpretação por IA não foi concluída.',
      summary: null,
    }),
    analysisSummary({
      id: 'c0000000-0000-4000-8000-000000000003',
      workflow: 'seller',
      status: 'failed',
      durationMs: 3_000,
      errorMessage: 'A análise falhou por um erro inesperado.',
      summary: null,
    }),
  ],
  pagination: { page: 1, limit: 10, totalItems: 3, totalPages: 1 },
};

export const analysisDetail = {
  ...analysesList.data[0],
  request: { from: '2018-01-01T00:00:00.000Z' },
  result: deliveryReport,
};
