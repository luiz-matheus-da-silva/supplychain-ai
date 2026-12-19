import type { DemandAnalysis } from '#src/application/ai/demand-analysis/schemas/demand-analysis.schema.js';
import type { DemandAnalysisRequest } from '#src/application/ai/demand-analysis/schemas/demand-analysis.request.schema.js';
import type {
  DemandCategoryRow,
  DemandMonthRow,
} from '#src/application/demand/models/demand.types.js';

// Dados de exemplo compartilhados pelos testes de análise de demanda.

const utc = (day: string) => new Date(`${day}T00:00:00.000Z`);

/** Janeiro de 2018 contra janeiro de 2017: mesma época, mesma duração. `to` é exclusivo. */
export const demandRequest: DemandAnalysisRequest = {
  current: { from: utc('2018-01-01'), to: utc('2018-02-01') },
  comparison: { from: utc('2017-01-01'), to: utc('2017-02-01') },
};

/** Volume acima de todos os mínimos nos dois períodos e cobertura total: `sufficient`. */
export const demandMonthRows: DemandMonthRow[] = [
  {
    period: 'comparison',
    month: '2017-01',
    orders: 200,
    items: 240,
    revenue: 24000,
    activeDays: 31,
  },
  { period: 'current', month: '2018-01', orders: 300, items: 360, revenue: 36000, activeDays: 31 },
];

/** Período de comparação com 12 itens e 10 pedidos: abaixo dos mínimos, `insufficient`. */
export const smallComparisonMonthRows: DemandMonthRow[] = [
  { period: 'comparison', month: '2017-01', orders: 10, items: 12, revenue: 1200, activeDays: 8 },
  { period: 'current', month: '2018-01', orders: 300, items: 360, revenue: 36000, activeDays: 31 },
];

/** Período de comparação com lacuna de dados (20 de 31 dias): volume bom, `limited`. */
export const thinCoverageMonthRows: DemandMonthRow[] = [
  {
    period: 'comparison',
    month: '2017-01',
    orders: 200,
    items: 240,
    revenue: 24000,
    activeDays: 20,
  },
  { period: 'current', month: '2018-01', orders: 300, items: 360, revenue: 36000, activeDays: 31 },
];

export const demandCategoryRows: DemandCategoryRow[] = [
  {
    category: 'cama_mesa_banho',
    categoryEnglish: 'bed_bath_table',
    currentItems: 200,
    comparisonItems: 100,
  },
  {
    category: 'moveis_decoracao',
    categoryEnglish: 'furniture_decor',
    currentItems: 100,
    comparisonItems: 130,
  },
  {
    category: 'beleza_saude',
    categoryEnglish: 'health_beauty',
    currentItems: 60,
    comparisonItems: 10,
  },
];

/** Análise válida e simples: não cita percentuais nem previsão. */
export const demandAnalysis: DemandAnalysis = {
  summary: 'A demanda de itens cresceu entre os dois períodos, puxada por poucas categorias.',
  findings: [
    {
      title: 'Crescimento geral',
      description: 'Os itens vendidos aumentaram em relação ao período de comparação.',
      evidence: 'overall.items.change: 120',
    },
  ],
  recommendations: [
    {
      priority: 'medium',
      action: 'Investigar as categorias que mais ganharam volume.',
      rationale: 'Elas concentram a maior parte da variação.',
    },
  ],
  limitations: ['A análise é histórica.'],
};
