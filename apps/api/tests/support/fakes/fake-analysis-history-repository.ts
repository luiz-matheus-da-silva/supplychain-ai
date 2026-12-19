import { vi } from 'vitest';

import type {
  AnalysisDetail,
  AnalysisHistoryFilters,
  PaginatedAnalyses,
} from '#src/application/ai/history/analysis-history.types.js';
import type { AnalysisHistoryRepository } from '#src/application/ai/ports/analysis-history.repository.js';

export function createFakeAnalysisHistoryRepository() {
  const repository = {
    save: vi.fn<AnalysisHistoryRepository['save']>().mockResolvedValue('id-1'),
    list: vi.fn<(filters: AnalysisHistoryFilters) => Promise<PaginatedAnalyses>>(),
    findById: vi.fn<(id: string) => Promise<AnalysisDetail | null>>(),
  };

  return repository satisfies AnalysisHistoryRepository & Record<string, unknown>;
}
