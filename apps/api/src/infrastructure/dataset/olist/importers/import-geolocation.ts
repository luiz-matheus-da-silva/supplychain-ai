
import path from 'node:path';
import { sql } from 'drizzle-orm';

import { database } from '../../../database/connection.js';
import { geolocation } from '../../../database/schema/geolocation.js';

import { readCsvRows } from '../csv/read-csv-rows.js';
import { mapGeolocation } from '../mappers/geolocation.mapper.js';

const BATCH_SIZE = 1_000;

export interface GeolocationImportResult {
  fileName: string;
  read: number;
  inserted: number;
  ignored: number;
}

export async function importGeolocation(
  fileName: string,
  datasetPath: string,
): Promise<GeolocationImportResult> {
  const filePath = path.join(datasetPath, fileName);
  let read = 0;

  const inserted = await database.transaction(async (tx) => {
    await tx.execute(
      sql`TRUNCATE TABLE geolocation RESTART IDENTITY`,
    );

    let batch: ReturnType<typeof mapGeolocation>[] = [];
    let totalInserted = 0;

    async function persistBatch(): Promise<void> {
      if (batch.length === 0) return;

      const result = await tx
        .insert(geolocation)
        .values(batch)
        .returning();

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
  };
}
