import type {
  DataSufficiencyResult,
  DataSufficiencyStatus,
} from '../../delivery-analysis/rules/data-sufficiency.js';

import { MIN_ACTIVE_DAY_RATIO, MIN_PERIOD_ITEMS, MIN_PERIOD_ORDERS } from './demand-constants.js';
import type { PeriodTotals } from './demand-types.js';

export type DemandDataSufficiencyStatus = DataSufficiencyStatus;
export type DemandDataSufficiencyResult = DataSufficiencyResult;

/** Motivo de volume insuficiente de um período (vazio se o período tem volume). */
function volumeReasons(label: string, totals: PeriodTotals): string[] {
  const reasons: string[] = [];

  if (totals.items < MIN_PERIOD_ITEMS) {
    reasons.push(`${label}: ${totals.items} itens vendidos (mínimo: ${MIN_PERIOD_ITEMS}).`);
  }
  if (totals.orders < MIN_PERIOD_ORDERS) {
    reasons.push(`${label}: ${totals.orders} pedidos (mínimo: ${MIN_PERIOD_ORDERS}).`);
  }

  return reasons;
}

/** Ressalva de cobertura de um período (vazio se há pedidos na quase totalidade dos dias). */
function coverageReasons(label: string, totals: PeriodTotals): string[] {
  if (totals.activeDayPercent >= MIN_ACTIVE_DAY_RATIO * 100) return [];

  return [
    `${label}: só ${totals.activeDays} de ${totals.days} dias têm pedidos (${totals.activeDayPercent}%); ` +
      'o período tem lacuna de dados.',
  ];
}

/**
 * Decide se os totais dos dois períodos bastam para a IA analisar. Função pura: a decisão não
 * fica a cargo do LLM.
 *
 * - `insufficient`: algum período abaixo do volume mínimo. Variação sobre base quase vazia é
 *   matematicamente correta e analiticamente inútil (ex.: 2 pedidos contra 290). Sem IA.
 * - `limited`: volume suficiente, mas algum período com lacuna de dados. A IA analisa com ressalva.
 * - `sufficient`: nenhum dos dois problemas.
 */
export function checkDemandSufficiency(
  current: PeriodTotals,
  comparison: PeriodTotals,
): DemandDataSufficiencyResult {
  const volume = [
    ...volumeReasons('Período atual', current),
    ...volumeReasons('Período de comparação', comparison),
  ];

  if (volume.length > 0) {
    return { status: 'insufficient', isSufficient: false, reasons: volume };
  }

  const coverage = [
    ...coverageReasons('Período atual', current),
    ...coverageReasons('Período de comparação', comparison),
  ];

  if (coverage.length > 0) {
    return { status: 'limited', isSufficient: true, reasons: coverage };
  }

  return { status: 'sufficient', isSufficient: true, reasons: [] };
}
