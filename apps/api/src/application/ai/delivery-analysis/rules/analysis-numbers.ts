import type { DeliveryAnalysis } from '../schemas/delivery-analysis.schema.js';

import type { DeliveryAnalysisMetrics } from './delivery-analysis.metrics.js';
import type { DeliveryBreakdowns } from './delivery-breakdown.js';

/** Diferença aceita entre o percentual do texto e o da métrica (arredondamento de 2 casas). */
const TOLERANCE = 0.005;

/** Percentuais com vírgula ou ponto decimal: "9,96%", "90.04 %", "12%". */
const PERCENT_PATTERN = /(\d{1,3}(?:[.,]\d+)?)\s*%/g;

/** Todo texto livre da análise, onde o modelo poderia citar um número. */
function collectTexts(analysis: DeliveryAnalysis): string[] {
  return [
    analysis.summary,
    ...analysis.findings.flatMap((finding) => [
      finding.title,
      finding.description,
      finding.evidence,
    ]),
    ...analysis.recommendations.flatMap((item) => [item.action, item.rationale]),
    ...analysis.limitations,
  ];
}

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
  const allowed = collectAllowedPercentages(metrics, breakdowns);

  const unsupported = new Set<string>();

  for (const text of collectTexts(analysis)) {
    for (const match of text.matchAll(PERCENT_PATTERN)) {
      const raw = match[1] ?? '';
      const value = Number(raw.replace(',', '.'));

      if (!allowed.some((candidate) => Math.abs(candidate - value) <= TOLERANCE)) {
        unsupported.add(`${raw}%`);
      }
    }
  }

  return [...unsupported];
}
