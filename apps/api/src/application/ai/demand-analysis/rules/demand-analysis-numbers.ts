import {
  collectAnalysisTexts,
  findUnsupportedPercentagesInTexts,
} from '../../shared/unsupported-percentages.js';
import type { DemandAnalysis } from '../schemas/demand-analysis.schema.js';

import type { DemandVariations, Variation } from './demand-types.js';

/** Percentual de uma variação, em módulo: o texto escreve "queda de 22,5%", sem o sinal. */
function changePercentOf(variation: Variation | null): number | null {
  if (!variation || variation.changePercent === null) return null;

  return Math.abs(variation.changePercent);
}

/**
 * Todo percentual que a aplicação calculou e entregou ao modelo: as variações gerais, a variação,
 * a parcela da mudança total, as participações e a mudança de participação (em módulo) de cada
 * categoria dos rankings, a concentração das 3 maiores e a cobertura dos dados.
 */
function collectAllowedPercentages(
  variations: DemandVariations,
  receivedLimitations: string[],
): number[] {
  const { overall, categories, current, comparison } = variations;

  const allowed: (number | null)[] = [
    changePercentOf(overall.orders),
    changePercentOf(overall.items),
    changePercentOf(overall.revenue),
    changePercentOf(overall.averageTicket),
    changePercentOf(overall.itemsPerDay),
    current.activeDayPercent,
    comparison.activeDayPercent,
  ];

  if (categories) {
    allowed.push(categories.top3ShareOfMovement);

    for (const move of [
      ...categories.topGainers,
      ...categories.topLosers,
      ...categories.topShareShifts,
    ]) {
      allowed.push(
        move.changePercent === null ? null : Math.abs(move.changePercent),
        move.shareOfTotalChange === null ? null : Math.abs(move.shareOfTotalChange),
        move.currentShare,
        move.comparisonShare,
        Math.abs(move.shareChangePp),
      );
    }
  }

  // Percentuais que a própria aplicação escreveu nas ressalvas entregues ao modelo (ex.: "cerca de
  // 1,2% dos pedidos"): ele pode copiá-los, e copiar um número recebido não é inventar.
  for (const text of receivedLimitations) {
    for (const match of text.matchAll(/(\d{1,3}(?:[.,]\d+)?)\s*%/g)) {
      allowed.push(Number((match[1] ?? '').replace(',', '.')));
    }
  }

  return allowed.filter((value): value is number => value !== null);
}

/**
 * Percentuais citados no texto que a aplicação não calculou. Vazio quando o texto é consistente.
 */
export function findUnsupportedDemandPercentages(
  analysis: DemandAnalysis,
  variations: DemandVariations,
  receivedLimitations: string[] = variations.limitations,
): string[] {
  return findUnsupportedPercentagesInTexts(
    collectAnalysisTexts(analysis),
    collectAllowedPercentages(variations, receivedLimitations),
  );
}

/**
 * Nomes de categoria no formato do dataset: palavras ligadas por "_". O padrão entende letras
 * acentuadas: o modelo escreve "beleza_saúde" e, com um `\b` ASCII, a conferência veria só o
 * fragmento "beleza_sa" e reprovaria uma categoria que existe.
 */
const CATEGORY_TOKEN_PATTERN =
  /(?<![\p{L}\p{N}_])[\p{L}\p{N}]+(?:_[\p{L}\p{N}]+)+(?![\p{L}\p{N}_])/gu;

/** Sem acento e em minúsculas: "Beleza_Saúde" e "beleza_saude" são a mesma categoria. */
const normalizeCategory = (name: string) =>
  name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Categorias que o modelo recebeu (nome original e tradução) e a do escopo, se houver. */
function collectKnownCategories(variations: DemandVariations, scopeCategory?: string): Set<string> {
  const known = new Set<string>();

  if (scopeCategory) known.add(normalizeCategory(scopeCategory));

  if (variations.categories) {
    for (const move of [
      ...variations.categories.topGainers,
      ...variations.categories.topLosers,
      ...variations.categories.topShareShifts,
    ]) {
      known.add(normalizeCategory(move.category));
      if (move.categoryEnglish) known.add(normalizeCategory(move.categoryEnglish));
    }
  }

  return known;
}

/**
 * Categorias citadas no texto que não estavam nos dados entregues ao modelo (categoria inventada
 * ou de memória). Só conferimos nomes com "_", o formato do dataset; nomes de campo do JSON
 * (camelCase) não têm sublinhado e ficam de fora da conferência.
 */
export function findUnknownCategories(
  analysis: DemandAnalysis,
  variations: DemandVariations,
  scopeCategory?: string,
): string[] {
  const known = collectKnownCategories(variations, scopeCategory);
  const unknown = new Set<string>();

  for (const text of collectAnalysisTexts(analysis)) {
    for (const token of text.match(CATEGORY_TOKEN_PATTERN) ?? []) {
      if (!known.has(normalizeCategory(token))) unknown.add(token);
    }
  }

  return [...unknown];
}

/**
 * Limites de palavra que entendem acentos. O `\b` do JavaScript só conhece ASCII: depois de "á",
 * "ã" ou "ê" ele não enxerga fronteira e deixaria passar "continuará" ou "previsão".
 */
const WORD_START = String.raw`(?<![\p{L}\p{N}])`;
const WORD_END = String.raw`(?![\p{L}\p{N}])`;

const wordPattern = (body: string, flags = 'iu') =>
  new RegExp(`${WORD_START}(?:${body})${WORD_END}`, flags);

/** Negações legítimas ("não é uma previsão") que não devem acionar o validador. */
const FORECAST_NEGATION = new RegExp(
  `${WORD_START}não\\s+(?:é|constitui|representa|faz|há|existe)\\s+(?:uma\\s+)?previs\\p{L}*`,
  'giu',
);

/**
 * Padrões de tom de previsão. Os verbos de futuro são enumerados (e não "qualquer verbo + á"): a
 * lista cobre o que um modelo escreve ao projetar demanda sem punir palavras comuns como "está".
 * "deve" só conta com verbos de variação ("deve aumentar"), para não punir "deve-se investigar".
 */
const FORECAST_PATTERNS: RegExp[] = [
  // "vai crescer", "irá continuar".
  wordPattern(
    String.raw`(?:vai|vão|irá|irão)\s+(?:a\s+)?(?:crescer|aumentar|cair|subir|diminuir|reduzir|continuar|manter|aquecer|desacelerar|acelerar)`,
  ),
  // "deve aumentar", "tende a cair".
  wordPattern(
    String.raw`(?:deve|devem|tende|tendem)\s+(?:a\s+)?(?:crescer|aumentar|cair|subir|diminuir|reduzir|acelerar|desacelerar)`,
  ),
  // Futuro do presente.
  wordPattern(
    String.raw`(?:ser|ter|haver|continuar|crescer|cair|aumentar|diminuir|subir|reduzir|seguir|manter)(?:á|ão)`,
  ),
  // Vocabulário de previsão e projeção.
  wordPattern(String.raw`previs(?:ão|ões|to|ta|tos|tas|ível|íveis)`),
  wordPattern(String.raw`prevê|prever|prevendo`),
  wordPattern(String.raw`proje(?:ç(?:ão|ões)|t(?:ar|ado|ada|ados|adas|a|ando))`),
  wordPattern(String.raw`estimativas?\s+(?:de|para)`),
  // Horizonte futuro.
  wordPattern(
    String.raw`próxim[oa]s?\s+(?:mês|meses|trimestres?|semestres?|anos?|semanas?|períodos?|ciclo)`,
  ),
  wordPattern(String.raw`tendência\s+futura|no\s+futuro|demanda\s+futura`),
];

/**
 * Trechos de tom de previsão nos textos da análise (resumo, achados e recomendações). As
 * `limitations` do modelo ficam de fora: é lá que ele pode dizer "não é previsão".
 *
 * RF-014: a análise histórica não pode ser apresentada como previsão de demanda futura sem um
 * modelo validado, e o LLM não é esse modelo. Verificar em código é a única garantia confiável.
 */
export function findForecastLanguage(analysis: DemandAnalysis): string[] {
  const texts = [
    analysis.summary,
    ...analysis.findings.flatMap((finding) => [
      finding.title,
      finding.description,
      finding.evidence,
    ]),
    ...analysis.recommendations.flatMap((item) => [item.action, item.rationale]),
  ];

  const found = new Set<string>();

  for (const text of texts) {
    const cleaned = text.replace(FORECAST_NEGATION, ' ');

    for (const pattern of FORECAST_PATTERNS) {
      const match = pattern.exec(cleaned);
      if (match) found.add(match[0].toLowerCase());
    }
  }

  return [...found];
}

/**
 * Validação pós-resposta completa: reúne os problemas das três conferências, em mensagens que
 * entram no erro da tentativa (e no log, nunca na resposta HTTP). Vazio quando a análise é
 * consistente com os dados.
 */
export function findDemandAnalysisProblems(
  analysis: DemandAnalysis,
  variations: DemandVariations,
  scopeCategory?: string,
  /** Ressalvas que o modelo recebeu (da amostra e da comparação). */
  receivedLimitations: string[] = variations.limitations,
): string[] {
  const problems: string[] = [];

  const percentages = findUnsupportedDemandPercentages(analysis, variations, receivedLimitations);
  if (percentages.length > 0) {
    problems.push(`Percentuais fora dos números calculados: ${percentages.join(', ')}.`);
  }

  const categories = findUnknownCategories(analysis, variations, scopeCategory);
  if (categories.length > 0) {
    problems.push(`Categorias que não estavam nos dados: ${categories.join(', ')}.`);
  }

  const forecast = findForecastLanguage(analysis);
  if (forecast.length > 0) {
    problems.push(`Tom de previsão (a análise é histórica): ${forecast.join(', ')}.`);
  }

  return problems;
}
