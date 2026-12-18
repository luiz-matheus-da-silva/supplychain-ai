import type { InferInsertModel } from 'drizzle-orm';
import type { AnyPgTable } from 'drizzle-orm/pg-core';

import { database } from './connection.js';

const DEFAULT_BATCH_SIZE = 1_000;

/** Código SQLSTATE do PostgreSQL para violação de chave estrangeira. */
const FOREIGN_KEY_VIOLATION = '23503';

export interface BatchInsertResult {
  /** Linhas gravadas de fato. */
  inserted: number;
  /** Linhas que referenciam um registro que não existe (órfãs). */
  orphaned: number;
}

function isForeignKeyViolation(error: unknown): boolean {
  // O driver `pg` expõe o SQLSTATE em `code`. O Drizzle pode embrulhar o erro original
  // em `cause`, então olhamos nos dois lugares.
  const candidates = [error, (error as { cause?: unknown } | null)?.cause];

  return candidates.some(
    (candidate) => (candidate as { code?: string } | null)?.code === FOREIGN_KEY_VIOLATION,
  );
}

/**
 * Grava registros em lotes.
 *
 * - Idempotente: `onConflictDoNothing` faz uma segunda execução ignorar o que já existe.
 * - Tolerante a órfãos: se um lote falha por chave estrangeira (ex.: item de um pedido
 *   que não existe), regravamos o lote linha a linha para isolar e contar só as órfãs,
 *   sem perder as linhas boas do mesmo lote.
 * - Qualquer outro erro continua sendo propagado (não escondemos falhas reais).
 */
export async function insertInBatches<TTable extends AnyPgTable>(
  table: TTable,
  records: AsyncIterable<InferInsertModel<TTable>>,
  batchSize = DEFAULT_BATCH_SIZE,
): Promise<BatchInsertResult> {
  if (!Number.isInteger(batchSize) || batchSize <= 0) {
    throw new Error('O tamanho do lote deve ser um inteiro positivo.');
  }

  let batch: InferInsertModel<TTable>[] = [];
  const result: BatchInsertResult = { inserted: 0, orphaned: 0 };

  async function insertRows(rows: InferInsertModel<TTable>[]): Promise<number> {
    const written = await database.insert(table).values(rows).onConflictDoNothing().returning();

    return written.length;
  }

  async function persistBatch(): Promise<void> {
    if (batch.length === 0) return;

    const rows = batch;
    batch = [];

    try {
      result.inserted += await insertRows(rows);
    } catch (error) {
      if (!isForeignKeyViolation(error)) throw error;

      // Caminho lento, usado só quando há órfãs: uma linha por vez.
      for (const row of rows) {
        try {
          result.inserted += await insertRows([row]);
        } catch (rowError) {
          if (!isForeignKeyViolation(rowError)) throw rowError;
          result.orphaned++;
        }
      }
    }
  }

  for await (const record of records) {
    batch.push(record);

    if (batch.length >= batchSize) {
      await persistBatch();
    }
  }

  await persistBatch();

  return result;
}
