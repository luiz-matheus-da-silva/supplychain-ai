import type { DeliveryAnalysisMetrics } from './delivery-analysis.metrics.js';
import { calculateSampleSize } from './sample-size.js';

/**
 * Quão confiável é a amostra para sustentar uma conclusão:
 * - `sufficient`:   amostra boa; a análise pode seguir normalmente.
 * - `limited`:      dá para analisar, mas com ressalvas (amostra abaixo do recomendado
 *                   ou algum indicador ausente).
 * - `insufficient`: não há dados para concluir nada; a IA nem deve ser chamada.
 */
export type DataSufficiencyStatus = 'sufficient' | 'limited' | 'insufficient';

export interface DataSufficiencyResult {
  status: DataSufficiencyStatus;
  /** Atalho: `true` somente quando `status` é `sufficient`. */
  isSufficient: boolean;
  /** Por que o veredito não é `sufficient`. Vazio quando a amostra é boa. */
  reasons: string[];
}

/**
 * Abaixo deste volume de pedidos entregues nenhuma taxa é interpretável.
 * É um corte prático (regra de negócio), não um cálculo estatístico.
 */
export const MIN_ORDERS_TO_ANALYZE = 30;

/**
 * Volume recomendado para estimar a taxa de atraso (uma proporção) com
 * 95% de confiança e margem de erro de ±5%: 385 pedidos.
 *
 * Atenção: aqui consultamos a população inteira do período, não uma amostra
 * sorteada. Por isso usamos este número como régua de confiabilidade, e não
 * como garantia estatística formal.
 */
export const RECOMMENDED_ORDERS = calculateSampleSize({
  confidenceLevel: 0.95,
  expectedProportion: 0.5, // 0.5 é o pior caso (maior amostra necessária)
  marginOfError: 0.05,
});

/**
 * Decide se as métricas coletadas bastam para a IA analisar.
 *
 * Função pura e determinística: não consulta banco nem modelo, apenas lê as
 * métricas. É por isso que a decisão não fica a cargo do LLM.
 */
export function checkDataSufficiency(metrics: DeliveryAnalysisMetrics): DataSufficiencyResult {
  const total = metrics.totalDeliveredOrders;
  const reasons: string[] = [];

  // 1º: motivos que impedem qualquer análise.
  if (total === 0) {
    reasons.push('Nenhum pedido entregue no período.');
  } else if (total < MIN_ORDERS_TO_ANALYZE) {
    reasons.push(`Apenas ${total} pedidos entregues (mínimo: ${MIN_ORDERS_TO_ANALYZE}).`);
  }

  if (reasons.length > 0) {
    return { status: 'insufficient', isSufficient: false, reasons };
  }

  // 2º: motivos que permitem analisar, mas com ressalvas.
  if (total < RECOMMENDED_ORDERS) {
    reasons.push(`Amostra de ${total} pedidos; o recomendado é ${RECOMMENDED_ORDERS}.`);
  }

  if (metrics.averageDeliveryDays === null) {
    reasons.push('Tempo médio de entrega indisponível (datas incoerentes ou ausentes).');
  }

  return reasons.length > 0
    ? { status: 'limited', isSufficient: false, reasons }
    : { status: 'sufficient', isSufficient: true, reasons };
}
