import { eq } from 'drizzle-orm';

import { database } from '../../../database/connection.js';
import {
  datasetImports,
  type DatasetImportCounts,
} from '../../../database/schema/dataset-imports.js';

export type ImportStatus = 'completed' | 'failed';

export interface ImportOutcome {
  status: ImportStatus;
  counts: DatasetImportCounts;
  /** Causas de rejeição ou a mensagem do erro fatal. */
  errorSummary?: string;
}

/**
 * Porta do histórico de importações (DIP): o orquestrador da importação depende
 * desta interface e não do PostgreSQL, então testes podem trocar a implementação.
 */
export interface ImportHistory {
  start(info: { source: string; version: string }): Promise<string>;
  finish(importId: string, outcome: ImportOutcome): Promise<void>;
}

/** Grava o histórico na tabela `dataset_imports`. */
export class PostgresImportHistory implements ImportHistory {
  async start(info: { source: string; version: string }): Promise<string> {
    const [row] = await database
      .insert(datasetImports)
      .values({ source: info.source, version: info.version, status: 'running' })
      .returning({ id: datasetImports.id });

    if (!row) {
      throw new Error('Não foi possível registrar o início da importação.');
    }

    return row.id;
  }

  async finish(importId: string, outcome: ImportOutcome): Promise<void> {
    await database
      .update(datasetImports)
      .set({
        status: outcome.status,
        finishedAt: new Date(),
        counts: outcome.counts,
        errorSummary: outcome.errorSummary ?? null,
      })
      .where(eq(datasetImports.id, importId));
  }
}
