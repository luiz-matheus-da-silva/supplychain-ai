import path from 'node:path';
import { sql } from 'drizzle-orm';

import { database } from '../../../database/connection.js';
import { geolocation } from '../../../database/schema/geolocation.js';

import { readCsvRows } from '../csv/read-csv-rows.js';
import { mapGeolocation } from '../mappers/geolocation.mapper.js';

import type { ImportCsvResult } from './import-csv.js';

const BATCH_SIZE = 1_000;

/**
 * Geolocalização não tem chave única (o mesmo CEP aparece várias vezes), então a
 * idempotência vem de outra estratégia: a tabela é esvaziada e recarregada dentro de
 * UMA transação. Se algo falhar, o `ROLLBACK` devolve os dados anteriores.
 */
export async function importGeolocation(
  fileName: string,
  datasetPath: string,
): Promise<ImportCsvResult> {
  const filePath = path.join(datasetPath, fileName);
  let read = 0;

  const inserted = await database.transaction(async (tx) => {
    await tx.execute(sql`TRUNCATE TABLE geolocation RESTART IDENTITY`);

    let batch: ReturnType<typeof mapGeolocation>[] = [];
    let totalInserted = 0;

    async function persistBatch(): Promise<void> {
      if (batch.length === 0) return;

      const result = await tx.insert(geolocation).values(batch).returning();

      totalInserted += result.length;
      batch = [];
    }

    for await (const record of readCsvRows(filePath)) {
      read++;
      batch.push(mapGeolocation(record));

      if (batch.length >= BATCH_SIZE) {
        await persistBatch();
      }
    }

    await persistBatch();

    return totalInserted;
  });

  return {
    fileName,
    read,
    inserted,
    ignored: read - inserted,
    rejected: 0,
    errorSamples: [],
  };
}
