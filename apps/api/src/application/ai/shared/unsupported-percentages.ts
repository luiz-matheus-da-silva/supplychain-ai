/** Diferença aceita entre o percentual do texto e o calculado (arredondamento de 2 casas). */
export const PERCENT_TOLERANCE = 0.005;

/** Percentuais com vírgula ou ponto decimal: "9,96%", "90.04 %", "12%". */
const PERCENT_PATTERN = /(\d{1,3}(?:[.,]\d+)?)\s*%/g;

/**
 * Conferência pós-resposta, compartilhada pelos grafos de entregas e de vendedor: todo percentual
 * citado nos textos precisa ser um dos que a aplicação calculou e entregou ao modelo.
 *
 * O prompt já pede ao modelo que copie os valores, mas confiar nisso não basta (o caso real em que
 * ele escreveu 99,04% no lugar de 90,04% mostra o risco). Aqui a regra é verificada em código.
 *
 * Devolve os percentuais não sustentados (vazio quando o texto é consistente). Só percentuais são
 * conferidos: quantidades e notas são citadas de formas demais para uma regra confiável.
 */
export function findUnsupportedPercentagesInTexts(texts: string[], allowed: number[]): string[] {
  const unsupported = new Set<string>();

  for (const text of texts) {
    for (const match of text.matchAll(PERCENT_PATTERN)) {
      const raw = match[1] ?? '';
      const value = Number(raw.replace(',', '.'));

      if (!allowed.some((candidate) => Math.abs(candidate - value) <= PERCENT_TOLERANCE)) {
        unsupported.add(`${raw}%`);
      }
    }
  }

  return [...unsupported];
}

/** Todo texto livre de uma análise (resumo, achados, recomendações e limitações). */
export function collectAnalysisTexts(analysis: {
  summary: string;
  findings: { title: string; description: string; evidence: string }[];
  recommendations: { action: string; rationale: string }[];
  limitations: string[];
}): string[] {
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
