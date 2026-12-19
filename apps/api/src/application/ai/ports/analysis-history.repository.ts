import type {
  AnalysisDetail,
  AnalysisHistoryFilters,
  AnalysisRecordInput,
  PaginatedAnalyses,
} from '../history/analysis-history.types.js';

export interface AnalysisHistoryRepository {
  /** Grava a execução e, se houve relatório, a análise; devolve o identificador. */
  save(record: AnalysisRecordInput): Promise<string>;
  list(filters: AnalysisHistoryFilters): Promise<PaginatedAnalyses>;
  /** `null` quando o identificador não existe. */
  findById(id: string): Promise<AnalysisDetail | null>;
}
