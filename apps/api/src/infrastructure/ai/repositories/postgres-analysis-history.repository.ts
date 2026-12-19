import { buildPaginationMeta } from '../../../application/shared/pagination.js';
import type {
  AnalysisDetail,
  AnalysisHistoryFilters,
  AnalysisRecordInput,
  AnalysisSummary,
  PaginatedAnalyses,
} from '../../../application/ai/history/analysis-history.types.js';
import type { AnalysisHistoryRepository } from '../../../application/ai/ports/analysis-history.repository.js';
import { pool } from '../../database/connection.js';
import { SqlParams } from '../../database/sql-params.js';

interface SummaryRow {
  id: string;
  workflow: AnalysisSummary['workflow'];
  status: AnalysisSummary['status'];
  startedAt: Date;
  finishedAt: Date;
  durationMs: number;
  model: string | null;
  errorMessage: string | null;
  summary: string | null;
}

interface DetailRow extends SummaryRow {
  request: unknown;
  result: unknown;
}

const SUMMARY_COLUMNS = `
  e.id,
  e.workflow,
  e.status,
  e.started_at AS "startedAt",
  e.finished_at AS "finishedAt",
  e.duration_ms AS "durationMs",
  e.model,
  e.error_message AS "errorMessage",
  a.result -> 'analysis' ->> 'summary' AS summary`;

/** Histórico de análises em PostgreSQL: SQL parametrizado, sem texto do usuário na consulta. */
export class PostgresAnalysisHistoryRepository implements AnalysisHistoryRepository {
  async save(record: AnalysisRecordInput): Promise<string> {
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const execution = await client.query<{ id: string }>(
        `INSERT INTO workflow_executions
           (workflow, status, started_at, finished_at, duration_ms, model, error_message)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING id`,
        [
          record.workflow,
          record.status,
          record.startedAt,
          record.finishedAt,
          record.durationMs,
          record.model,
          record.errorMessage,
        ],
      );
      const id = execution.rows[0]?.id;
      if (!id) throw new Error('A execução não foi gravada.');

      if (record.result !== null) {
        await client.query(
          `INSERT INTO ai_analyses (execution_id, workflow, request, result)
           VALUES ($1, $2, $3::jsonb, $4::jsonb)`,
          [id, record.workflow, JSON.stringify(record.request), JSON.stringify(record.result)],
        );
      }

      await client.query('COMMIT');

      return id;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async list(filters: AnalysisHistoryFilters): Promise<PaginatedAnalyses> {
    const params = new SqlParams();
    const conditions: string[] = [];

    if (filters.workflow) conditions.push(`e.workflow = ${params.add(filters.workflow)}`);
    if (filters.status) conditions.push(`e.status = ${params.add(filters.status)}`);

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const total = await pool.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM workflow_executions e ${where}`,
      params.values,
    );
    const totalItems = total.rows[0]?.total ?? 0;

    const limit = params.add(filters.limit);
    const offset = params.add((filters.page - 1) * filters.limit);

    const rows = await pool.query<SummaryRow>(
      `SELECT ${SUMMARY_COLUMNS}
         FROM workflow_executions e
         LEFT JOIN ai_analyses a ON a.execution_id = e.id
         ${where}
        ORDER BY e.started_at DESC, e.id
        LIMIT ${limit} OFFSET ${offset}`,
      params.values,
    );

    return {
      data: rows.rows,
      pagination: buildPaginationMeta(filters.page, filters.limit, totalItems),
    };
  }

  async findById(id: string): Promise<AnalysisDetail | null> {
    const rows = await pool.query<DetailRow>(
      `SELECT ${SUMMARY_COLUMNS}, a.request, a.result
         FROM workflow_executions e
         LEFT JOIN ai_analyses a ON a.execution_id = e.id
        WHERE e.id = $1`,
      [id],
    );

    return rows.rows[0] ?? null;
  }
}
