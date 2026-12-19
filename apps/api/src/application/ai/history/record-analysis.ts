import {
  AiServiceNotConfiguredError,
  DemandCategoryNotFoundError,
  SellerNotFoundError,
} from '../errors.js';
import type { AnalysisHistoryRepository } from '../ports/analysis-history.repository.js';

import type { AnalysisWorkflow, ExecutionStatus } from './analysis-history.types.js';

/** O que todo relatório de IA tem em comum e interessa ao histórico. */
export interface RecordableReport {
  sufficiency: { status: string };
  analysis: unknown;
  degraded: { reason: string } | null;
}

/** Mensagem do histórico para um erro inesperado: o detalhe técnico vai só para o log. */
export const UNEXPECTED_FAILURE_MESSAGE = 'A análise falhou por um erro inesperado.';

function statusOf(report: RecordableReport): ExecutionStatus {
  if (report.degraded) return 'degraded';
  if (report.analysis === null || report.sufficiency.status === 'insufficient') {
    return 'insufficient_data';
  }

  return 'completed';
}

/** Erros do cliente ou de configuração: não são uma "execução" que valha registrar. */
function isNotRecordable(error: unknown): boolean {
  return (
    error instanceof AiServiceNotConfiguredError ||
    error instanceof SellerNotFoundError ||
    error instanceof DemandCategoryNotFoundError
  );
}

/** JSON puro (Date vira texto ISO, `undefined` some), do jeito que o banco vai guardar. */
const toJson = (value: unknown): unknown => JSON.parse(JSON.stringify(value ?? null));

export interface RecordAnalysisOptions<Request, Report extends RecordableReport> {
  workflow: AnalysisWorkflow;
  runner: { execute(request: Request): Promise<Report> };
  history: Pick<AnalysisHistoryRepository, 'save'>;
  model?: string | null;
  /** Detalhe técnico de uma falha ao gravar (nunca vai para a resposta). */
  onError?: (detail: string) => void;
  now?: () => Date;
}

/**
 * Decorator de um caso de uso de IA: executa, mede e grava a execução no histórico.
 *
 * - A gravação NUNCA muda a resposta: se o banco falhar, o usuário recebe a análise e o erro vai
 *   para o log.
 * - Erro inesperado grava uma execução `failed` com mensagem genérica e relança o erro original.
 * - Erro de cliente (404) e de configuração (503) não geram registro.
 */
export function recordAnalysis<Request, Report extends RecordableReport>({
  workflow,
  runner,
  history,
  model = null,
  onError = () => {},
  now = () => new Date(),
}: RecordAnalysisOptions<Request, Report>): { execute(request: Request): Promise<Report> } {
  const persist = async (
    request: Request,
    startedAt: Date,
    status: ExecutionStatus,
    errorMessage: string | null,
    result: unknown,
  ) => {
    const finishedAt = now();

    try {
      await history.save({
        workflow,
        status,
        startedAt,
        finishedAt,
        durationMs: Math.max(0, finishedAt.getTime() - startedAt.getTime()),
        model,
        errorMessage,
        request: toJson(request),
        result: result === null ? null : toJson(result),
      });
    } catch (error) {
      onError(error instanceof Error ? error.message : String(error));
    }
  };

  return {
    async execute(request) {
      const startedAt = now();

      let report: Report;
      try {
        report = await runner.execute(request);
      } catch (error) {
        if (!isNotRecordable(error)) {
          await persist(request, startedAt, 'failed', UNEXPECTED_FAILURE_MESSAGE, null);
        }

        throw error;
      }

      await persist(request, startedAt, statusOf(report), report.degraded?.reason ?? null, report);

      return report;
    },
  };
}
