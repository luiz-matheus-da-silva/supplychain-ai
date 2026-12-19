import { describe, expect, it } from 'vitest';

import {
  findDemandAnalysisProblems,
  findForecastLanguage,
  findUnknownCategories,
  findUnsupportedQuantities,
  findUnsupportedDemandPercentages,
} from '#src/application/ai/demand-analysis/rules/demand-analysis-numbers.js';
import { buildDemandVariations } from '#src/application/ai/demand-analysis/rules/demand-variations.js';
import type { DemandAnalysis } from '#src/application/ai/demand-analysis/schemas/demand-analysis.schema.js';

import { categoryRow, monthRow, period } from './demand-test-helpers.js';

/**
 * Variações reais, calculadas pela regra: itens +50% (240 -> 360); cama_mesa_banho +100 itens
 * (+100%, 83,33% da variação total de +120); moveis_decoracao -30 itens (-23,08%, -25% da variação).
 */
const variations = buildDemandVariations(
  {
    current: period('2018-01-01', '2018-01-31'),
    comparison: period('2017-01-01', '2017-01-31'),
  },
  [
    monthRow('current', '2018-01', { orders: 300, items: 360, revenue: 36000, activeDays: 31 }),
    monthRow('comparison', '2017-01', { orders: 200, items: 240, revenue: 24000, activeDays: 31 }),
  ],
  [
    categoryRow('cama_mesa_banho', 200, 100),
    categoryRow('moveis_decoracao', 100, 130),
    categoryRow('beleza_saude', 60, 10),
  ],
);

function analysisWith(
  overrides: Partial<{
    summary: string;
    description: string;
    action: string;
    limitation: string;
    evidence: string;
  }>,
): DemandAnalysis {
  return {
    summary: overrides.summary ?? 'Os itens vendidos cresceram entre os dois períodos.',
    findings: [
      {
        title: 'Panorama',
        description: overrides.description ?? 'Os itens aumentaram.',
        evidence: overrides.evidence ?? 'overall.items.change: 120',
      },
    ],
    recommendations: [
      {
        priority: 'medium',
        action: overrides.action ?? 'Investigar as categorias que mais ganharam volume.',
        rationale: 'Elas concentram a variação.',
      },
    ],
    limitations: [overrides.limitation ?? 'A análise é histórica.'],
  };
}

describe('findUnsupportedDemandPercentages', () => {
  it('aceita os percentuais calculados, com ou sem sinal no texto', () => {
    const analysis = analysisWith({
      summary: 'Os itens cresceram 50%, e os pedidos, 50%.',
      description:
        'A categoria moveis_decoracao perdeu itens (-23,08%) e cama_mesa_banho explica 83,33% da variação.',
    });

    expect(findUnsupportedDemandPercentages(analysis, variations)).toEqual([]);
  });

  it('aceita a participação, a mudança de participação e a concentração', () => {
    const top = variations.categories?.topGainers[0];
    const analysis = analysisWith({
      description: `A participação foi de ${String(top?.comparisonShare).replace('.', ',')}% para ${String(top?.currentShare).replace('.', ',')}%.`,
    });

    expect(findUnsupportedDemandPercentages(analysis, variations)).toEqual([]);
  });

  it('rejeita percentual inventado', () => {
    const analysis = analysisWith({ summary: 'Os itens cresceram 73,5%.' });

    expect(findUnsupportedDemandPercentages(analysis, variations)).toEqual(['73,5%']);
  });

  it('aceita um percentual que a própria aplicação escreveu nas ressalvas entregues', () => {
    const analysis = analysisWith({
      summary: 'Cancelados e indisponíveis são cerca de 1,2% dos pedidos.',
    });

    expect(findUnsupportedDemandPercentages(analysis, variations, [])).toEqual(['1,2%']);
    expect(
      findUnsupportedDemandPercentages(analysis, variations, [
        'A demanda é contada por data da compra (cancelados são cerca de 1,2% dos pedidos).',
      ]),
    ).toEqual([]);
  });

  it('rejeita o percentual de uma categoria que não está nos rankings entregues', () => {
    const analysis = analysisWith({ description: 'Uma categoria cresceu 412%.' });

    expect(findUnsupportedDemandPercentages(analysis, variations)).toEqual(['412%']);
  });
});

describe('findUnsupportedQuantities', () => {
  it('aceita contagens e valores calculados, com milhar, decimal e arredondamento', () => {
    const analysis = analysisWith({
      summary: 'Os itens foram de 240 para 360 itens, um aumento de 120 itens em 300 pedidos.',
      description:
        'A categoria cama_mesa_banho vendeu 200 itens contra 100 itens. A receita foi de R$ 36.000 contra R$ 24.000, ou R$ 36 mil.',
    });

    expect(findUnsupportedQuantities(analysis, variations)).toEqual([]);
  });

  it('rejeita pedidos por categoria que a aplicação nunca calculou', () => {
    const analysis = analysisWith({
      description: 'A categoria cama_mesa_banho teve um aumento de 4314 pedidos.',
    });

    expect(findUnsupportedQuantities(analysis, variations)).toEqual(['4314 pedidos']);
  });

  it('rejeita valor em reais inventado, no formato do milhar e em milhões', () => {
    const analysis = analysisWith({
      description: 'Um aumento de R$ 431.400 na receita, que chegou a R$ 5,6 milhões.',
    });

    expect(findUnsupportedQuantities(analysis, variations)).toEqual([
      'R$ 431.400',
      'R$ 5,6 milhões',
    ]);
  });

  it('lê o milhar do pt-BR', () => {
    const analysis = analysisWith({ summary: 'Foram 30.748 itens e 26.604 pedidos.' });

    expect(findUnsupportedQuantities(analysis, variations)).toEqual([
      '30.748 itens',
      '26.604 pedidos',
    ]);
  });

  it('aceita um inteiro escrito pela aplicação nas ressalvas entregues', () => {
    const analysis = analysisWith({ summary: 'Foram 605 itens sem categoria.' });

    expect(findUnsupportedQuantities(analysis, variations, [])).toEqual(['605 itens']);
    expect(
      findUnsupportedQuantities(analysis, variations, ['605 no período atual não têm categoria.']),
    ).toEqual([]);
  });

  it('não confunde números sem unidade com contagem (ex.: a evidência com nomes de campo)', () => {
    const analysis = analysisWith({ evidence: 'overall.itemsPerDay.change: 3,87 e 12345' });

    expect(findUnsupportedQuantities(analysis, variations)).toEqual([]);
  });
});

describe('findUnknownCategories', () => {
  it('aceita as categorias recebidas, no nome original e na tradução', () => {
    const analysis = analysisWith({
      description: 'cama_mesa_banho e moveis_decoracao se destacaram.',
      evidence: 'categories.topGainers[0].category: cama_mesa_banho',
    });

    expect(findUnknownCategories(analysis, variations)).toEqual([]);
  });

  it('rejeita categoria que não estava nos dados', () => {
    const analysis = analysisWith({ description: 'A categoria informatica_acessorios cresceu.' });

    expect(findUnknownCategories(analysis, variations)).toEqual(['informatica_acessorios']);
  });

  it('compara sem acento, maiúsculas e minúsculas, lendo o nome inteiro', () => {
    const analysis = analysisWith({
      description: 'cama_mesa_banhó e Moveis_Decoração cresceram; moveis_decoracao também.',
    });

    expect(findUnknownCategories(analysis, variations)).toEqual([]);
  });

  it('um nome acentuado que não existe aparece inteiro, não truncado', () => {
    const analysis = analysisWith({ description: 'A categoria informática_acessorios cresceu.' });

    expect(findUnknownCategories(analysis, variations)).toEqual(['informática_acessorios']);
  });

  it('aceita a categoria do escopo mesmo sem ranking (análise de uma categoria só)', () => {
    const analysis = analysisWith({
      summary: 'A categoria telefonia cresceu; telefonia_fixa também.',
    });

    expect(findUnknownCategories(analysis, variations, 'telefonia_fixa')).toEqual([]);
  });

  it('ignora nomes de campo, que são camelCase e não têm sublinhado', () => {
    const analysis = analysisWith({ evidence: 'overall.itemsPerDay.changePercent: 10' });

    expect(findUnknownCategories(analysis, variations)).toEqual([]);
  });
});

describe('findForecastLanguage', () => {
  it.each([
    'A demanda vai crescer no semestre.',
    'As vendas devem aumentar em breve.',
    'A categoria tende a cair.',
    'O volume continuará alto.',
    'A demanda será maior.',
    'Há uma previsão de alta.',
    'Isso prevê mais vendas.',
    'Uma projeção para o ano.',
    'Estimativa de vendas para dezembro.',
    'Nos próximos meses haverá alta.',
    'A tendência futura é de alta.',
    'A demanda futura é incerta.',
  ])('rejeita o tom de previsão: %s', (text) => {
    expect(findForecastLanguage(analysisWith({ summary: text }))).not.toEqual([]);
  });

  it.each([
    'Os itens cresceram entre os dois períodos.',
    'A categoria perdeu volume e a participação caiu.',
    'A cobertura está completa nos dois períodos.',
    'Investigar a categoria cama_mesa_banho.',
    'A variação foi concentrada em três categorias.',
  ])('aceita a descrição do passado: %s', (text) => {
    expect(findForecastLanguage(analysisWith({ summary: text }))).toEqual([]);
  });

  it('aceita a negação explícita ("não é uma previsão")', () => {
    const analysis = analysisWith({ summary: 'Esta análise não é uma previsão de demanda.' });

    expect(findForecastLanguage(analysis)).toEqual([]);
  });

  it('verifica o resumo, os achados e as recomendações, mas não as limitações do modelo', () => {
    expect(findForecastLanguage(analysisWith({ description: 'Vai crescer.' }))).not.toEqual([]);
    expect(
      findForecastLanguage(
        analysisWith({ action: 'Preparar a próxima temporada: próximos meses.' }),
      ),
    ).not.toEqual([]);
    // É nas limitações que o modelo pode dizer que não há previsão.
    expect(
      findForecastLanguage(
        analysisWith({ limitation: 'A análise é histórica e não oferece previsão futura.' }),
      ),
    ).toEqual([]);
  });
});

describe('findDemandAnalysisProblems', () => {
  it('devolve vazio para uma análise consistente', () => {
    expect(findDemandAnalysisProblems(analysisWith({}), variations)).toEqual([]);
  });

  it('reúne os problemas das três conferências, cada um com sua mensagem', () => {
    const analysis = analysisWith({
      summary: 'Os itens cresceram 99%, e a demanda vai crescer.',
      description: 'A categoria ferramentas_jardim subiu.',
    });

    const problems = findDemandAnalysisProblems(analysis, variations);

    expect(problems).toHaveLength(3);
    expect(problems[0]).toMatch(/^Percentuais fora dos números calculados: 99%/);
    expect(problems[1]).toMatch(/^Categorias que não estavam nos dados: ferramentas_jardim/);
    expect(problems[2]).toMatch(/^Tom de previsão/);
  });
});
