export const ANALYSIS_WORKFLOWS = ['delivery', 'seller', 'demand'] as const;
export type AnalysisWorkflow = (typeof ANALYSIS_WORKFLOWS)[number];

/**
 * completed: análise concluída. degraded: o modelo falhou, os números valem. insufficient_data: a
 * amostra não bastou e o modelo nem foi chamado. failed: erro inesperado.
 */
export const EXECUTION_STATUSES = ['completed', 'degraded', 'insufficient_data', 'failed'] as const;
export type ExecutionStatus = (typeof EXECUTION_STATUSES)[number];

/** O que o decorator grava ao fim de uma execução. */
export interface AnalysisRecordInput {
  workflow: AnalysisWorkflow;
  status: ExecutionStatus;
  startedAt: Date;
  finishedAt: Date;
  durationMs: number;
  model: string | null;
  /** Mensagem controlada e segura; nunca o detalhe técnico da falha. */
  errorMessage: string | null;
  /** Filtros e períodos pedidos (JSON puro). */
  request: unknown;
  /** Relatório completo devolvido pela API; `null` quando a execução falhou. */
  result: unknown;
}

export interface AnalysisSummary {
  id: string;
  workflow: AnalysisWorkflow;
  status: ExecutionStatus;
  startedAt: Date;
  finishedAt: Date;
  durationMs: number;
  model: string | null;
  errorMessage: string | null;
  /** Resumo escrito pelo modelo, quando houve interpretação. */
  summary: string | null;
}

export interface AnalysisDetail extends AnalysisSummary {
  request: unknown;
  /** `null` em execuções `failed`. */
  result: unknown;
}

export interface AnalysisHistoryFilters {
  page: number;
  limit: number;
  workflow?: AnalysisWorkflow;
  status?: ExecutionStatus;
}

export interface PaginatedAnalyses {
  data: AnalysisSummary[];
  pagination: { page: number; limit: number; totalItems: number; totalPages: number };
}
