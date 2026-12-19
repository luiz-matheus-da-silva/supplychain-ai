import type { SellerListItem } from '../../../sellers/models/seller.types.js';
import type {
  SellerOrderReviewRow,
  SellerPeerRow,
} from '../../../sellers/models/seller-insights.types.js';

/**
 * Cortes práticos (não cálculos estatísticos). Os dois primeiros repetem os da suficiência do
 * vendedor, para um par ser medido pela mesma régua do vendedor analisado.
 */
export const MIN_PEER_ELIGIBLE_ORDERS = 30;
export const MIN_PEER_REVIEWS = 10;
/** Com menos pares a mediana e os percentis não dizem nada: a comparação é omitida. */
export const MIN_PEERS = 30;
/** Média de nota de um grupo (no prazo ou atrasado) só existe com este número de avaliações. */
export const MIN_GROUP_REVIEWS = 10;
export const MIN_QUARTER_ELIGIBLE_ORDERS = 10;
export const MIN_QUARTER_REVIEWS = 5;
export const TREND_WINDOW_QUARTERS = 8;
export const TREND_RECENT_QUARTERS = 2;
export const TREND_MIN_SIDE_ELIGIBLE = 30;
export const TREND_MIN_SIDE_REVIEWS = 10;
export const TREND_LATE_RATE_THRESHOLD_PP = 5;
export const TREND_SCORE_THRESHOLD = 0.3;

export interface PeerComparison {
  /** Pares com amostra suficiente, sem contar o próprio vendedor. */
  peerCount: number;
  peerMedian: number;
  peerP25: number;
  peerP75: number;
  /** Valor do vendedor menos a mediana (p.p. para atraso, pontos para nota). */
  differenceVsMedian: number;
  /** Percentual dos pares com valor estritamente pior que o do vendedor. Empate não conta. */
  betterThanPeersPercent: number;
}

export interface SellerBenchmark {
  /** Menor é melhor. `null` sem amostra do vendedor ou pares suficientes. */
  lateDeliveryRate: PeerComparison | null;
  /** Maior é melhor. */
  averageReviewScore: PeerComparison | null;
}

export interface ScoreDistribution {
  totalReviews: number;
  counts: Record<'1' | '2' | '3' | '4' | '5', number>;
  /** Notas 1 e 2, em %. `null` sem avaliações: a participação não existe (e não é 0%). */
  negativeShare: number | null;
  /** Nota 3, em %. */
  neutralShare: number | null;
  /** Notas 4 e 5, em %. */
  positiveShare: number | null;
}

export interface ScoreByPunctuality {
  onTime: { reviewCount: number; averageScore: number | null };
  late: { reviewCount: number; averageScore: number | null };
  /** Média no prazo menos média com atraso, em pontos de nota. `null` se um grupo não tem amostra. */
  gap: number | null;
}

export interface QuarterPoint {
  /** Ex.: "2018-T1" (trimestre da data de compra, em UTC). */
  quarter: string;
  eligibleDeliveredOrders: number;
  lateDeliveredOrders: number;
  /** `null` abaixo de `MIN_QUARTER_ELIGIBLE_ORDERS`: sem amostra a taxa não existe. */
  lateDeliveryRate: number | null;
  reviewCount: number;
  /** `null` abaixo de `MIN_QUARTER_REVIEWS`. */
  averageReviewScore: number | null;
}

export type TrendDirection = 'improving' | 'worsening' | 'stable' | 'insufficient';

export interface SellerTrend {
  /** Cronológico, só trimestres com pedidos, no máximo `TREND_WINDOW_QUARTERS`. */
  quarters: QuarterPoint[];
  lateDeliveryRate: { direction: TrendDirection; changePp: number | null };
  averageReviewScore: { direction: TrendDirection; change: number | null };
}

export interface SellerInsights {
  benchmark: SellerBenchmark;
  scoreDistribution: ScoreDistribution;
  scoreByPunctuality: ScoreByPunctuality;
  trend: SellerTrend;
  /** Ressalvas determinísticas. Vão ao modelo e à tela, sem depender de IA. */
  limitations: string[];
}

const round2 = (value: number) => Math.round(value * 100) / 100;

/** Quantil com interpolação linear sobre valores já ordenados (crescente). */
function quantile(sorted: number[], q: number): number {
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  const low = sorted[lower] ?? 0;
  const high = sorted[upper] ?? low;

  return low + (high - low) * (position - lower);
}

/**
 * Compara o valor do vendedor com o dos pares. `null` com menos de `MIN_PEERS` pares.
 *
 * `better` diz para que lado "melhor" aponta: `lower` para taxa de atraso, `higher` para nota.
 * Empate não conta como melhor, para a frase "melhor que X% dos vendedores" não inflar.
 */
export function buildPeerComparison(
  value: number,
  peerValues: number[],
  better: 'lower' | 'higher',
): PeerComparison | null {
  if (peerValues.length < MIN_PEERS) return null;

  const sorted = [...peerValues].sort((a, b) => a - b);
  const median = quantile(sorted, 0.5);
  const worseThanSeller = sorted.filter((peer) =>
    better === 'lower' ? peer > value : peer < value,
  );

  return {
    peerCount: sorted.length,
    peerMedian: round2(median),
    peerP25: round2(quantile(sorted, 0.25)),
    peerP75: round2(quantile(sorted, 0.75)),
    differenceVsMedian: round2(value - median),
    betterThanPeersPercent: round2((worseThanSeller.length / sorted.length) * 100),
  };
}

export function buildScoreDistribution(scores: number[]): ScoreDistribution {
  const counts = { '1': 0, '2': 0, '3': 0, '4': 0, '5': 0 };

  for (const score of scores) {
    const key = String(score) as keyof typeof counts;
    if (key in counts) counts[key]++;
  }

  const total = counts['1'] + counts['2'] + counts['3'] + counts['4'] + counts['5'];
  const share = (count: number) => (total === 0 ? null : round2((count / total) * 100));

  return {
    totalReviews: total,
    counts,
    negativeShare: share(counts['1'] + counts['2']),
    neutralShare: share(counts['3']),
    positiveShare: share(counts['4'] + counts['5']),
  };
}

/** Média de nota por grupo de pontualidade. Só pedidos elegíveis (com as duas datas) entram. */
export function buildScoreByPunctuality(rows: SellerOrderReviewRow[]): ScoreByPunctuality {
  const onTime: number[] = [];
  const late: number[] = [];

  for (const row of rows) {
    if (!row.eligible || row.score === null) continue;
    (row.late ? late : onTime).push(row.score);
  }

  const group = (scores: number[]) => ({
    reviewCount: scores.length,
    averageScore:
      scores.length >= MIN_GROUP_REVIEWS
        ? round2(scores.reduce((sum, score) => sum + score, 0) / scores.length)
        : null,
  });

  const onTimeGroup = group(onTime);
  const lateGroup = group(late);

  return {
    onTime: onTimeGroup,
    late: lateGroup,
    gap:
      onTimeGroup.averageScore !== null && lateGroup.averageScore !== null
        ? round2(onTimeGroup.averageScore - lateGroup.averageScore)
        : null,
  };
}

/** "2018-T1": trimestre da data de compra, em UTC. */
export function quarterOf(date: Date): string {
  return `${date.getUTCFullYear()}-T${Math.floor(date.getUTCMonth() / 3) + 1}`;
}

interface QuarterAccumulator {
  eligible: Set<string>;
  late: Set<string>;
  scores: number[];
}

function accumulateQuarters(rows: SellerOrderReviewRow[]): Map<string, QuarterAccumulator> {
  const quarters = new Map<string, QuarterAccumulator>();

  for (const row of rows) {
    const key = quarterOf(row.purchasedAt);
    const quarter = quarters.get(key) ?? { eligible: new Set(), late: new Set(), scores: [] };

    if (row.eligible) {
      quarter.eligible.add(row.orderId);
      if (row.late) quarter.late.add(row.orderId);
    }

    if (row.score !== null) quarter.scores.push(row.score);
    quarters.set(key, quarter);
  }

  return quarters;
}

interface Side {
  eligible: number;
  late: number;
  reviews: number;
  scoreSum: number;
}

const emptySide = (): Side => ({ eligible: 0, late: 0, reviews: 0, scoreSum: 0 });

function addToSide(side: Side, quarter: QuarterAccumulator) {
  side.eligible += quarter.eligible.size;
  side.late += quarter.late.size;
  side.reviews += quarter.scores.length;
  side.scoreSum += quarter.scores.reduce((sum, score) => sum + score, 0);
}

/**
 * Tendência: os últimos `TREND_RECENT_QUARTERS` trimestres contra todos os anteriores da janela,
 * ponderando por volume (somando contagens, não tirando média de taxas). Cada lado precisa de
 * amostra própria; abaixo do limiar de variação a direção é `stable`.
 */
export function buildSellerTrend(rows: SellerOrderReviewRow[]): SellerTrend {
  const accumulated = accumulateQuarters(rows);
  const keys = [...accumulated.keys()].sort().slice(-TREND_WINDOW_QUARTERS);

  const quarters: QuarterPoint[] = keys.map((key) => {
    const quarter = accumulated.get(key) as QuarterAccumulator;
    const eligible = quarter.eligible.size;
    const reviews = quarter.scores.length;

    return {
      quarter: key,
      eligibleDeliveredOrders: eligible,
      lateDeliveredOrders: quarter.late.size,
      lateDeliveryRate:
        eligible >= MIN_QUARTER_ELIGIBLE_ORDERS
          ? round2((quarter.late.size / eligible) * 100)
          : null,
      reviewCount: reviews,
      averageReviewScore:
        reviews >= MIN_QUARTER_REVIEWS
          ? round2(quarter.scores.reduce((sum, score) => sum + score, 0) / reviews)
          : null,
    };
  });

  const recent = emptySide();
  const earlier = emptySide();

  keys.forEach((key, index) => {
    const isRecent = index >= keys.length - TREND_RECENT_QUARTERS;
    addToSide(isRecent ? recent : earlier, accumulated.get(key) as QuarterAccumulator);
  });

  const hasEarlier = keys.length > TREND_RECENT_QUARTERS;

  let lateDeliveryRate: SellerTrend['lateDeliveryRate'] = {
    direction: 'insufficient',
    changePp: null,
  };

  if (
    hasEarlier &&
    recent.eligible >= TREND_MIN_SIDE_ELIGIBLE &&
    earlier.eligible >= TREND_MIN_SIDE_ELIGIBLE
  ) {
    const changePp = round2(
      (recent.late / recent.eligible - earlier.late / earlier.eligible) * 100,
    );
    lateDeliveryRate = {
      changePp,
      direction:
        Math.abs(changePp) < TREND_LATE_RATE_THRESHOLD_PP
          ? 'stable'
          : changePp > 0
            ? 'worsening'
            : 'improving',
    };
  }

  let averageReviewScore: SellerTrend['averageReviewScore'] = {
    direction: 'insufficient',
    change: null,
  };

  if (
    hasEarlier &&
    recent.reviews >= TREND_MIN_SIDE_REVIEWS &&
    earlier.reviews >= TREND_MIN_SIDE_REVIEWS
  ) {
    const change = round2(recent.scoreSum / recent.reviews - earlier.scoreSum / earlier.reviews);
    averageReviewScore = {
      change,
      direction:
        Math.abs(change) < TREND_SCORE_THRESHOLD
          ? 'stable'
          : change > 0
            ? 'improving'
            : 'worsening',
    };
  }

  return { quarters, lateDeliveryRate, averageReviewScore };
}

function buildBenchmark(
  metrics: SellerListItem,
  peers: SellerPeerRow[],
): { benchmark: SellerBenchmark; limitations: string[] } {
  const others = peers.filter((peer) => peer.sellerId !== metrics.sellerId);
  const limitations: string[] = [];

  const lateValues = others
    .filter((peer) => peer.eligibleDeliveredOrders >= MIN_PEER_ELIGIBLE_ORDERS)
    .map((peer) => (peer.lateDeliveredOrders / peer.eligibleDeliveredOrders) * 100);
  const scoreValues = others
    .filter((peer) => peer.reviewCount >= MIN_PEER_REVIEWS)
    .map((peer) => peer.scoreSum / peer.reviewCount);

  let lateDeliveryRate: PeerComparison | null = null;

  if (
    metrics.lateDeliveryRate === null ||
    metrics.eligibleDeliveredOrders < MIN_PEER_ELIGIBLE_ORDERS
  ) {
    limitations.push(
      `Taxa de atraso não comparada com outros vendedores: o vendedor tem menos de ${MIN_PEER_ELIGIBLE_ORDERS} pedidos elegíveis.`,
    );
  } else {
    const comparison = buildPeerComparison(metrics.lateDeliveryRate, lateValues, 'lower');

    if (comparison) {
      lateDeliveryRate = comparison;
    } else {
      limitations.push(
        `Taxa de atraso não comparada: só ${lateValues.length} vendedores têm ${MIN_PEER_ELIGIBLE_ORDERS} pedidos elegíveis no período (mínimo de ${MIN_PEERS}).`,
      );
    }
  }

  let averageReviewScore: PeerComparison | null = null;

  if (metrics.averageReviewScore === null || metrics.reviewCount < MIN_PEER_REVIEWS) {
    limitations.push(
      `Nota não comparada com outros vendedores: o vendedor tem menos de ${MIN_PEER_REVIEWS} avaliações.`,
    );
  } else {
    averageReviewScore = buildPeerComparison(metrics.averageReviewScore, scoreValues, 'higher');

    if (!averageReviewScore) {
      limitations.push(
        `Nota não comparada: só ${scoreValues.length} vendedores têm ${MIN_PEER_REVIEWS} avaliações no período (mínimo de ${MIN_PEERS}).`,
      );
    }
  }

  if (lateDeliveryRate || averageReviewScore) {
    limitations.push(
      `A comparação usa só vendedores com pelo menos ${MIN_PEER_ELIGIBLE_ORDERS} pedidos elegíveis (atraso) ou ${MIN_PEER_REVIEWS} avaliações (nota) no mesmo período.`,
    );
  }

  return { benchmark: { lateDeliveryRate, averageReviewScore }, limitations };
}

/**
 * Junta tudo: comparação com os pares, distribuição das notas, nota por prazo e tendência.
 *
 * Função pura e determinística: as `limitations` nascem aqui, e não do modelo. Ausência de dado
 * nunca vira zero; vira `null` com uma ressalva explícita.
 */
export function buildSellerInsights(
  metrics: SellerListItem,
  peers: SellerPeerRow[],
  orderRows: SellerOrderReviewRow[],
): SellerInsights {
  const { benchmark, limitations } = buildBenchmark(metrics, peers);
  const scoreDistribution = buildScoreDistribution(
    orderRows.flatMap((row) => (row.score === null ? [] : [row.score])),
  );
  const scoreByPunctuality = buildScoreByPunctuality(orderRows);
  const trend = buildSellerTrend(orderRows);

  if (scoreByPunctuality.gap === null) {
    limitations.push(
      `Nota por prazo indisponível: é preciso ao menos ${MIN_GROUP_REVIEWS} avaliações em pedidos no prazo e em pedidos atrasados.`,
    );
  }

  if (trend.quarters.some((quarter) => quarter.lateDeliveryRate === null)) {
    limitations.push(
      `Trimestres com menos de ${MIN_QUARTER_ELIGIBLE_ORDERS} pedidos elegíveis aparecem sem taxa de atraso.`,
    );
  }

  if (
    trend.lateDeliveryRate.direction === 'insufficient' &&
    trend.averageReviewScore.direction === 'insufficient'
  ) {
    limitations.push(
      'Tendência indisponível: não há trimestres suficientes, com amostra, para comparar o período recente com o anterior.',
    );
  }

  limitations.push(
    'Nota por prazo e tendência mostram associação, não causa: a avaliação pertence ao pedido e o atraso pode vir de transportadora ou região.',
  );

  return { benchmark, scoreDistribution, scoreByPunctuality, trend, limitations };
}
