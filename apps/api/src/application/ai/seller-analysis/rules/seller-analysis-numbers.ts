import {
  collectAnalysisTexts,
  findUnsupportedPercentagesInTexts,
} from '../../shared/unsupported-percentages.js';
import type { SellerListItem } from '../../../sellers/models/seller.types.js';
import type { SellerAnalysis } from '../schemas/seller-analysis.schema.js';

import type { PeerComparison, SellerInsights } from './seller-insights.js';

function comparisonPercentages(comparison: PeerComparison | null, includeRange: boolean): number[] {
  if (!comparison) return [];

  const values = [comparison.betterThanPeersPercent];

  // Mediana e quartis da NOTA são notas (1 a 5), e não percentuais: só os da taxa de atraso entram.
  if (includeRange) {
    values.push(
      comparison.peerMedian,
      comparison.peerP25,
      comparison.peerP75,
      Math.abs(comparison.differenceVsMedian),
    );
  }

  return values;
}

/**
 * Todo percentual que a aplicação calculou e entregou ao modelo: a taxa de atraso do vendedor e,
 * dos insights, a taxa dos pares (mediana, quartis, diferença em módulo), as posições entre os
 * pares, as participações das notas e a taxa de atraso de cada trimestre.
 */
function collectAllowedPercentages(
  metrics: SellerListItem,
  insights: SellerInsights | null,
): number[] {
  const allowed: (number | null)[] = [metrics.lateDeliveryRate];

  if (insights) {
    const { benchmark, scoreDistribution, trend } = insights;

    allowed.push(
      ...comparisonPercentages(benchmark.lateDeliveryRate, true),
      ...comparisonPercentages(benchmark.averageReviewScore, false),
      scoreDistribution.negativeShare,
      scoreDistribution.neutralShare,
      scoreDistribution.positiveShare,
      ...trend.quarters.map((quarter) => quarter.lateDeliveryRate),
      trend.lateDeliveryRate.changePp === null ? null : Math.abs(trend.lateDeliveryRate.changePp),
    );
  }

  return allowed.filter((value): value is number => value !== null);
}

/**
 * Validação pós-resposta da análise de vendedor: todo percentual citado no texto precisa ser um
 * dos que a aplicação calculou e enviou. Devolve os não sustentados (vazio se consistente).
 */
export function findUnsupportedSellerPercentages(
  analysis: SellerAnalysis,
  metrics: SellerListItem,
  insights: SellerInsights | null,
): string[] {
  return findUnsupportedPercentagesInTexts(
    collectAnalysisTexts(analysis),
    collectAllowedPercentages(metrics, insights),
  );
}
