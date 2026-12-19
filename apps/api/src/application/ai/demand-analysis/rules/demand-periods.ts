import type { DemandPeriod, DemandPeriods } from '../../../demand/models/demand.types.js';

import { MAX_PERIOD_DAYS, MIN_PERIOD_DAYS } from './demand-constants.js';
import { daysBetween } from './demand-math.js';

function validateSinglePeriod(label: string, period: DemandPeriod): string[] {
  if (period.from >= period.to) {
    return [`${label}: a data final deve ser igual ou posterior à data inicial.`];
  }

  const days = daysBetween(period.from, period.to);

  if (days < MIN_PERIOD_DAYS) {
    return [`${label}: precisa ter ao menos ${MIN_PERIOD_DAYS} dias (tem ${days}).`];
  }

  if (days > MAX_PERIOD_DAYS) {
    return [`${label}: pode ter no máximo ${MAX_PERIOD_DAYS} dias (tem ${days}).`];
  }

  return [];
}

/**
 * Validação de domínio dos dois períodos. Devolve as mensagens das regras violadas (vazio se a
 * entrada é válida). É função pura: a borda HTTP e o schema da requisição a usam, e o grafo
 * parte do princípio de que recebe períodos já válidos.
 *
 * Os períodos não podem se sobrepor: comparar um período com ele mesmo (ou com um trecho dele)
 * infla a "estabilidade" e não responde nenhuma pergunta de negócio.
 */
export function validateDemandPeriods({ current, comparison }: DemandPeriods): string[] {
  const issues = [
    ...validateSinglePeriod('Período atual', current),
    ...validateSinglePeriod('Período de comparação', comparison),
  ];

  // Só confere a sobreposição se cada período, sozinho, é um intervalo válido.
  if (issues.length === 0 && current.from < comparison.to && comparison.from < current.to) {
    issues.push('Os períodos não podem se sobrepor.');
  }

  return issues;
}
