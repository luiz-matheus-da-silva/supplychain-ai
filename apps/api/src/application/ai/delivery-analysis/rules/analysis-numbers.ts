import type { DeliveryAnalysis } from '../schemas/delivery-analysis.schema.js';

import type { DeliveryAnalysisMetrics } from './delivery-analysis.metrics.js';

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
 * Validação pós-resposta: todo percentual citado no texto precisa ser um dos percentuais
 * que a aplicação calculou (`lateDeliveryRate`, `onTimeDeliveryRate`).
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
): string[] {
  const allowed = [metrics.lateDeliveryRate, metrics.onTimeDeliveryRate].filter(
    (value): value is number => value !== null,
  );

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
