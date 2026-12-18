import path from 'node:path';

import type { AnyPgTable } from 'drizzle-orm/pg-core';
import type { InferInsertModel } from 'drizzle-orm';

import { readCsvRows } from '../csv/read-csv-rows.js';
import { insertInBatches } from '../../../database/batch-insert.js';

interface ImportCsvOptions<TTable extends AnyPgTable> {
  fileName: string;
  datasetPath: string;
  table: TTable;
  mapper: (record: Record<string, string>) => InferInsertModel<TTable>;
}

/** Quantas mensagens de erro guardamos por arquivo (o suficiente para diagnosticar). */
const MAX_ERROR_SAMPLES = 5;

/**
 * Contagens de um arquivo, com a regra de contabilidade:
 *
 *   read = inserted + ignored + rejected
 *
 * - inserted: gravadas agora.
 * - ignored:  já existiam (reexecução da importação), por isso nada foi duplicado.
 * - rejected: descartadas por inconsistência (campo inválido ou registro órfão).
 */
export interface ImportCsvResult {
  fileName: string;
  read: number;
  inserted: number;
  ignored: number;
  rejected: number;
  /** Amostra das primeiras causas de rejeição, para o histórico da importação. */
  errorSamples: string[];
}

export async function importCsv<TTable extends AnyPgTable>(
  options: ImportCsvOptions<TTable>,
): Promise<ImportCsvResult> {
  const filePath = path.join(options.datasetPath, options.fileName);

  let read = 0;
  let invalid = 0;
  const errorSamples: string[] = [];

  async function* mappedRecords() {
    for await (const record of readCsvRows(filePath)) {
      read++;

      try {
        yield options.mapper(record);
      } catch (error) {
        // Linha inválida: não derruba a importação inteira. Contamos e seguimos.
        invalid++;

        if (errorSamples.length < MAX_ERROR_SAMPLES) {
          const reason = error instanceof Error ? error.message : String(error);
          errorSamples.push(`${options.fileName} linha ${read}: ${reason}`);
        }
      }
    }
  }

  const { inserted, orphaned } = await insertInBatches(options.table, mappedRecords());

  const rejected = invalid + orphaned;

  if (orphaned > 0 && errorSamples.length < MAX_ERROR_SAMPLES) {
    errorSamples.push(`${options.fileName}: ${orphaned} registro(s) órfão(s) sem referência.`);
  }

  return {
    fileName: options.fileName,
    read,
    inserted,
    ignored: read - inserted - rejected,
    rejected,
    errorSamples,
  };
}
