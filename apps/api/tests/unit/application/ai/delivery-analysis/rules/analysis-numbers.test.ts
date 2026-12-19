import { describe, expect, it } from 'vitest';

import { findUnsupportedPercentages } from '#src/application/ai/delivery-analysis/rules/analysis-numbers.js';

import {
  deliveryAnalysis,
  deliveryAnalysisMetrics,
} from '../../../../../support/fixtures/delivery-analysis.fixtures.js';

// Métricas reais do caso em que o modelo errou: 9,96% de atraso e 90,04% no prazo.
const metrics = {
  ...deliveryAnalysisMetrics,
  totalDeliveredOrders: 40_233,
  onTimeDeliveredOrders: 36_224,
  lateDeliveredOrders: 4_009,
  lateDeliveryRate: 9.96,
  onTimeDeliveryRate: 90.04,
};

// Base sem nenhum percentual no texto: cada teste acrescenta só o que quer verificar.
const base = {
  ...deliveryAnalysis,
  findings: [{ title: 't', description: 'd', evidence: '4.009 pedidos atrasados.' }],
  recommendations: [{ priority: 'low' as const, action: 'a', rationale: 'r' }],
  limitations: [],
};

const withSummary = (summary: string) => ({ ...base, summary });

describe('findUnsupportedPercentages', () => {
  it('aceita uma análise sem percentuais no texto', () => {
    expect(findUnsupportedPercentages(withSummary('Operação estável.'), metrics)).toEqual([]);
  });

  it('aceita os percentuais calculados, com vírgula ou ponto decimal', () => {
    const analysis = withSummary('Atraso de 9,96% e 90.04% no prazo.');

    expect(findUnsupportedPercentages(analysis, metrics)).toEqual([]);
  });

  it('aceita espaço antes do sinal de porcentagem', () => {
    expect(findUnsupportedPercentages(withSummary('Atraso de 9,96 %.'), metrics)).toEqual([]);
  });

  it('acusa o erro real do modelo: 99,04% no lugar de 90,04%', () => {
    const analysis = withSummary('99,04% das entregas chegaram no prazo.');

    expect(findUnsupportedPercentages(analysis, metrics)).toEqual(['99,04%']);
  });

  it('confere todos os campos de texto, não só o resumo', () => {
    const analysis = {
      ...base,
      findings: [{ title: 't', description: 'd', evidence: 'Atraso em 12% dos pedidos.' }],
      recommendations: [{ priority: 'low' as const, action: 'a', rationale: 'Queda de 5%.' }],
      limitations: ['Margem de 3%.'],
    };

    expect(findUnsupportedPercentages(analysis, metrics)).toEqual(['12%', '5%', '3%']);
  });

  it('não repete o mesmo percentual inválido', () => {
    const analysis = withSummary('55% aqui e 55% ali.');

    expect(findUnsupportedPercentages(analysis, metrics)).toEqual(['55%']);
  });

  it('com onTimeDeliveryRate nulo, só o lateDeliveryRate é aceito', () => {
    const noOnTime = { ...metrics, onTimeDeliveryRate: null };

    expect(findUnsupportedPercentages(withSummary('Atraso de 9,96%.'), noOnTime)).toEqual([]);
    expect(findUnsupportedPercentages(withSummary('90,04% no prazo.'), noOnTime)).toEqual([
      '90,04%',
    ]);
  });
});
