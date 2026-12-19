import { vi } from 'vitest';

import type {
  DemandCategoryRow,
  DemandMonthRow,
} from '#src/application/demand/models/demand.types.js';
import type { DemandInsightsRepository } from '#src/application/demand/ports/demand-insights.repository.js';

/**
 * Repositório de demanda falso: não acessa o banco, só devolve as linhas informadas.
 * `categoryExists` responde `true` por padrão; os testes de 404 trocam o retorno.
 */
export function createFakeDemandInsightsRepository(
  monthRows: DemandMonthRow[] = [],
  categoryRows: DemandCategoryRow[] = [],
) {
  const getMonthRows = vi.fn<DemandInsightsRepository['getMonthRows']>();
  const getCategoryRows = vi.fn<DemandInsightsRepository['getCategoryRows']>();
  const categoryExists = vi.fn<DemandInsightsRepository['categoryExists']>();
  getMonthRows.mockResolvedValue(monthRows);
  getCategoryRows.mockResolvedValue(categoryRows);
  categoryExists.mockResolvedValue(true);

  const repository: DemandInsightsRepository = { getMonthRows, getCategoryRows, categoryExists };

  return { repository, getMonthRows, getCategoryRows, categoryExists };
}
