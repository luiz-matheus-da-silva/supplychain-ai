import type {
  DemandCategoryRow,
  DemandMonthRow,
  DemandPeriods,
} from '../../../demand/models/demand.types.js';

import { buildCategoryBreakdown } from './demand-categories.js';
import { TOP_MOVERS, STABLE_THRESHOLD_PERCENT } from './demand-constants.js';
import { buildDemandContext } from './demand-context.js';
import { round2 } from './demand-math.js';
import { buildDemandSeries, buildPeriodTotals } from './demand-totals.js';
import type {
  CategoryBreakdown,
  DemandContext,
  DemandDirection,
  DemandVariations,
  OverallVariation,
  PeriodTotals,
  Variation,
} from './demand-types.js';

/** Valor nos dois períodos e a diferença. Sobre base zero não existe percentual (fica `null`). */
export function buildVariation(current: number, comparison: number): Variation {
  return {
    current,
    comparison,
    change: round2(current - comparison),
    changePercent: comparison === 0 ? null : round2(((current - comparison) / comparison) * 100),
  };
}

/**
 * Direção geral da demanda, em código (o modelo só a descreve): até `STABLE_THRESHOLD_PERCENT`
 * em módulo é "estável". Sem percentual (base zero) não há como afirmar direção.
 */
export function classifyDirection(changePercent: number | null): DemandDirection {
  if (changePercent === null || Math.abs(changePercent) <= STABLE_THRESHOLD_PERCENT) {
    return 'stable';
  }
  return changePercent > 0 ? 'growth' : 'decline';
}

function buildOverallVariation(
  current: PeriodTotals,
  comparison: PeriodTotals,
  durationMismatch: boolean,
): OverallVariation {
  const items = buildVariation(current.items, comparison.items);
  const itemsPerDay = buildVariation(current.itemsPerDay, comparison.itemsPerDay);

  return {
    orders: buildVariation(current.orders, comparison.orders),
    items,
    revenue: buildVariation(current.revenue, comparison.revenue),
    averageTicket:
      current.averageTicket === null || comparison.averageTicket === null
        ? null
        : buildVariation(current.averageTicket, comparison.averageTicket),
    itemsPerDay,
    // Com durações diferentes, o total engana: a direção sai da média por dia.
    direction: classifyDirection(
      durationMismatch ? itemsPerDay.changePercent : items.changePercent,
    ),
  };
}

/** Ressalvas determinísticas: a regra as gera, o modelo não as inventa nem as omite. */
function buildLimitations(
  current: PeriodTotals,
  comparison: PeriodTotals,
  context: DemandContext,
  categories: CategoryBreakdown | null,
): string[] {
  const limitations = [
    'Análise histórica descreve o que aconteceu; não é previsão de demanda futura.',
    'A demanda é contada por data da compra, em todos os status (cancelados e indisponíveis são ' +
      'cerca de 1,2% dos pedidos). Um pedido com itens de duas categorias conta em cada uma.',
  ];

  if (!context.sameSeason) {
    limitations.push(
      'Os períodos não são da mesma época do ano; parte da variação pode ser sazonal ' +
        '(por exemplo, novembro concentra mais vendas).',
    );
  }

  if (context.durationMismatch) {
    limitations.push(
      `Os períodos têm durações diferentes (${current.days} e ${comparison.days} dias); ` +
        'a comparação justa é pela média de itens por dia.',
    );
  }

  if (context.thinCoverage) {
    limitations.push(
      `Cobertura de dados incompleta: ${current.activeDays} de ${current.days} dias com pedidos ` +
        `no período atual e ${comparison.activeDays} de ${comparison.days} no de comparação.`,
    );
  }

  if (categories) {
    const { current: noCategoryNow, comparison: noCategoryBefore } = categories.uncategorizedItems;

    if (noCategoryNow + noCategoryBefore > 0) {
      limitations.push(
        `Itens de produtos sem categoria (${noCategoryNow} no período atual e ${noCategoryBefore} ` +
          'no de comparação) entram nos totais, mas ficam fora do ranking de categorias.',
      );
    }

    if (categories.analyzedCategories < TOP_MOVERS * 2) {
      limitations.push(
        `Poucas categorias com volume suficiente (${categories.analyzedCategories}); ` +
          'os rankings são curtos.',
      );
    }
  }

  return limitations;
}

/**
 * Orquestra a regra de demanda: monta totais, série, variações, ranking de categorias, contexto e
 * limitações. Função pura: sem banco, sem IA, sem relógio. Toda variação do relatório nasce aqui.
 *
 * `categoryRows` é `null` quando a análise é de uma categoria só (não há ranking dentro dela).
 */
export function buildDemandVariations(
  periods: DemandPeriods,
  monthRows: DemandMonthRow[],
  categoryRows: DemandCategoryRow[] | null,
): DemandVariations {
  const rowsOf = (key: 'current' | 'comparison') => monthRows.filter((row) => row.period === key);

  const current = buildPeriodTotals(periods.current, rowsOf('current'));
  const comparison = buildPeriodTotals(periods.comparison, rowsOf('comparison'));

  const context = buildDemandContext(periods, current, comparison);
  const overall = buildOverallVariation(current, comparison, context.durationMismatch);

  const categories = categoryRows
    ? buildCategoryBreakdown(categoryRows, overall.items.change)
    : null;

  return {
    current,
    comparison,
    overall,
    categories,
    series: {
      current: buildDemandSeries(periods.current, rowsOf('current')),
      comparison: buildDemandSeries(periods.comparison, rowsOf('comparison')),
    },
    context,
    limitations: buildLimitations(current, comparison, context, categories),
  };
}
