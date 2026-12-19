import type { DemandPeriod, DemandPeriods } from '../../../demand/models/demand.types.js';

import {
  DURATION_MISMATCH_RATIO,
  MIN_ACTIVE_DAY_RATIO,
  SEASON_TOLERANCE_DAYS,
} from './demand-constants.js';
import { DAY_IN_MILLISECONDS, addUtcMonths, daysBetween } from './demand-math.js';
import type { DemandContext, PeriodTotals } from './demand-types.js';

/** Quantos anos de deslocamento procurar: o dataset tem no máximo três. */
const MAX_YEAR_SHIFT = 3;

function withinTolerance(a: Date, b: Date): boolean {
  return Math.abs(a.getTime() - b.getTime()) <= SEASON_TOLERANCE_DAYS * DAY_IN_MILLISECONDS;
}

/**
 * Os dois períodos são a MESMA ÉPOCA do ano? Verdadeiro quando o período de comparação,
 * deslocado um número inteiro de anos (para frente ou para trás), cai sobre o atual, no início e
 * no fim, dentro de `SEASON_TOLERANCE_DAYS`.
 *
 * É a regra que impede dizer "a demanda caiu" ao comparar novembro (Black Friday) com dezembro:
 * quando NÃO é a mesma época, parte da variação pode ser sazonal e o relatório avisa. Sem
 * calendário de feriados nem dado externo: só aritmética de datas.
 */
export function isSameSeason({ current, comparison }: DemandPeriods): boolean {
  for (let years = 1; years <= MAX_YEAR_SHIFT; years++) {
    for (const direction of [1, -1]) {
      const months = direction * years * 12;

      if (
        withinTolerance(addUtcMonths(comparison.from, months), current.from) &&
        withinTolerance(addUtcMonths(comparison.to, months), current.to)
      ) {
        return true;
      }
    }
  }

  return false;
}

/**
 * As durações diferem mais que `DURATION_MISMATCH_RATIO` (diferença relativa à maior)? Com 10%,
 * janeiro (31 dias) contra fevereiro (28) NÃO conta (9,7%); um mês contra dois, sim.
 */
export function hasDurationMismatch({ current, comparison }: DemandPeriods): boolean {
  const currentDays = daysBetween(current.from, current.to);
  const comparisonDays = daysBetween(comparison.from, comparison.to);

  return (
    Math.abs(currentDays - comparisonDays) / Math.max(currentDays, comparisonDays) >
    DURATION_MISMATCH_RATIO
  );
}

/** Contexto de leitura da comparação: época, duração e cobertura dos dados. */
export function buildDemandContext(
  periods: { current: DemandPeriod; comparison: DemandPeriod },
  current: PeriodTotals,
  comparison: PeriodTotals,
): DemandContext {
  const minimumPercent = MIN_ACTIVE_DAY_RATIO * 100;

  return {
    sameSeason: isSameSeason(periods),
    durationMismatch: hasDurationMismatch(periods),
    thinCoverage:
      current.activeDayPercent < minimumPercent || comparison.activeDayPercent < minimumPercent,
  };
}
