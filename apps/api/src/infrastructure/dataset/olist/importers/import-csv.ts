
import path from 'node:path';

import type { AnyPgTable } from 'drizzle-orm/pg-core';
import type { InferInsertModel } from 'drizzle-orm';

import { readCsvRows } from '../csv/read-csv-rows.js';
import { insertInBatches } from '../../../database/batch-insert.js';

interface ImportCsvOptions<TTable extends AnyPgTable> {
  fileName: string;
  datasetPath: string;
  table: TTable;
  mapper: (
    record: Record<string, string>,
  ) => InferInsertModel<TTable>;
}

export interface ImportCsvResult {
  fileName: string;
  read: number;
  inserted: number;
  ignored: number;
}

export async function importCsv<TTable extends AnyPgTable>(
  options: ImportCsvOptions<TTable>,
): Promise<ImportCsvResult> {
  const filePath = path.join(
    options.datasetPath,
    options.fileName,
  );

  let read = 0;

  async function* mappedRecords() {
    for await (const record of readCsvRows(filePath)) {
      read++;
      yield options.mapper(record);
    }
  }

  const inserted = await insertInBatches(
    options.table,
    mappedRecords(),
  );

  return {
    fileName: options.fileName,
    read,
    inserted,
    ignored: read - inserted,
  };
}
