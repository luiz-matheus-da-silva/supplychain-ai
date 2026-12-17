import type { InferInsertModel } from 'drizzle-orm';
import type { AnyPgTable } from 'drizzle-orm/pg-core';

import { database } from './connection.js';
  
  const DEFAULT_BATCH_SIZE = 1_000;
  
  export async function insertInBatches<TTable extends AnyPgTable>(
    table: TTable,
    records: AsyncIterable<InferInsertModel<TTable>>,
    batchSize = DEFAULT_BATCH_SIZE,
  ): Promise<number> {
    if (!Number.isInteger(batchSize) || batchSize <= 0) {
      throw new Error('O tamanho do lote deve ser um inteiro positivo.');
    }
  
    let batch: InferInsertModel<TTable>[] = [];
    let inserted = 0;
  
    async function persistBatch(): Promise<void> {
      if (batch.length === 0) return;
  
      const result = await database
        .insert(table)
        .values(batch)
        .onConflictDoNothing()
        .returning();
  
      inserted += result.length;
      batch = [];
    }
  
    for await (const record of records) {
      batch.push(record);
  
      if (batch.length >= batchSize) {
        await persistBatch();
      }
    }
  
    await persistBatch();
  
    return inserted;
  }
  