import {
  collectAnalysisTexts,
  findUnsupportedPercentagesInTexts,
} from '../../shared/unsupported-percentages.js';
import type { DeliveryAnalysis } from '../schemas/delivery-analysis.schema.js';

import type { DeliveryAnalysisMetrics } from './delivery-analysis.metrics.js';
import type { DeliveryBreakdowns } from './delivery-breakdown.js';

/**
 * Todo percentual que a aplicação calculou e entregou ao modelo: as taxas nacionais e, para
 * cada grupo dos recortes, a taxa de atraso, a participação nos atrasos e a diferença para a
 * média nacional (em módulo, porque o texto pode escrever "10%" para -10 p.p.).
 */
function collectAllowedPercentages(
  metrics: DeliveryAnalysisMetrics,
  breakdowns: DeliveryBreakdowns | null,
): number[] {
  const allowed = [metrics.lateDeliveryRate, metrics.onTimeDeliveryRate];

  for (const breakdown of breakdowns ? [breakdowns.customerState, breakdowns.route] : []) {
    for (const group of breakdown.groups) {
      allowed.push(
        group.lateDeliveryRate,
        group.shareOfLateOrders,
        Math.abs(group.differenceVsNationalPp),
      );
    }
  }

  return allowed.filter((value): value is number => value !== null);
}

/**
 * Validação pós-resposta: todo percentual citado no texto precisa ser um dos percentuais
 * que a aplicação calculou e enviou (taxas nacionais e números dos grupos dos recortes).
 *
 * O prompt já pede ao modelo que copie esses valores, mas confiar nisso não basta: o caso real
 * em que ele escreveu 99,04% no lugar de 90,04% mostra o risco. Aqui a regra é verificada em código.
 *
 * Devolve os percentuais não sustentados (vazio quando a análise é consistente). Só percentuais
 * são conferidos: quantidades são citadas de formas demais para uma regra confiável.
 */
export function findUnsupportedPercentages(
  analysis: DeliveryAnalysis,
  metrics: DeliveryAnalysisMetrics,
  breakdowns: DeliveryBreakdowns | null = null,
): string[] {
  return findUnsupportedPercentagesInTexts(
    collectAnalysisTexts(analysis),
    collectAllowedPercentages(metrics, breakdowns),
  );
}
