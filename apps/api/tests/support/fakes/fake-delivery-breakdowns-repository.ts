import { vi } from 'vitest';

import type { DeliveryGroupRow } from '#src/application/analytics/models/delivery-breakdown.types.js';
import type { DeliveryBreakdownsRepository } from '#src/application/analytics/ports/delivery-breakdowns.repository.js';

/**
 * Repositório de recortes falso: não acessa o banco, só devolve as linhas informadas.
 * Sem argumentos, devolve lista vazia (nenhum grupo com amostra).
 */
export function createFakeDeliveryBreakdownsRepository(rows: DeliveryGroupRow[] = []) {
  const getDeliveryGroups = vi.fn<DeliveryBreakdownsRepository['getDeliveryGroups']>();
  getDeliveryGroups.mockResolvedValue(rows);

  const repository: DeliveryBreakdownsRepository = { getDeliveryGroups };

  return { repository, getDeliveryGroups };
}
