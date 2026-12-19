import { describe, expect, it } from 'vitest';

import { buildDeliveryBreakdowns } from '#src/application/ai/delivery-analysis/rules/delivery-breakdown.js';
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

describe('findUnsupportedPercentages com recortes geográficos', () => {
  // AL: 200 entregas, 100 atrasos = 50% (+40,04 p.p. sobre os 9,96% nacionais); 2,49% dos 4.009 atrasos.
  const breakdowns = buildDeliveryBreakdowns(
    [
      {
        dimension: 'customerState',
        key: 'AL',
        totalDeliveredOrders: 200,
        lateDeliveredOrders: 100,
      },
      { dimension: 'route', key: 'SP→AL', totalDeliveredOrders: 150, lateDeliveredOrders: 60 },
    ],
    metrics,
  );

  it('aceita a taxa, a participação e a diferença de um grupo enviado', () => {
    const analysis = withSummary(
      'AL tem 50% de atraso, 2,49% dos atrasos nacionais e fica 40,04% acima da média.',
    );

    expect(findUnsupportedPercentages(analysis, metrics, breakdowns)).toEqual([]);
  });

  it('aceita os percentuais da rota', () => {
    expect(
      findUnsupportedPercentages(withSummary('A rota SP→AL atrasa 40%.'), metrics, breakdowns),
    ).toEqual([]);
  });

  it('rejeita percentual inventado mesmo com recortes (o caso 99,04% continua barrado)', () => {
    expect(
      findUnsupportedPercentages(withSummary('AL chega a 71% de atraso.'), metrics, breakdowns),
    ).toEqual(['71%']);
  });

  it('sem recortes, o percentual de um grupo não é aceito', () => {
    expect(findUnsupportedPercentages(withSummary('AL tem 50% de atraso.'), metrics)).toEqual([
      '50%',
    ]);
  });

  it('aceita a diferença negativa escrita em módulo', () => {
    const below = buildDeliveryBreakdowns(
      [
        {
          dimension: 'customerState',
          key: 'SP',
          totalDeliveredOrders: 1_000,
          lateDeliveredOrders: 20,
        },
      ],
      metrics,
    ); // 2% de atraso: 7,96 p.p. abaixo da média nacional

    expect(
      findUnsupportedPercentages(withSummary('SP fica 7,96% abaixo da média.'), metrics, below),
    ).toEqual([]);
  });
});
