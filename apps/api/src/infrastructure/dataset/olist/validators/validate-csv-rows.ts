
import { z } from 'zod';

import { readCsvRows } from '../csv/read-csv-rows.js';

interface RowValidationError {
  row: number;
  message: string;
}

interface CsvValidationResult {
  totalRecords: number;
  validRecords: number;
  invalidRecords: number;
  errors: RowValidationError[];
}

export async function validateCsvRows(
  filePath: string,
  schema: z.ZodType,
  maxErrors = 10,
): Promise<CsvValidationResult> {
  let totalRecords = 0;
  let validRecords = 0;
  let invalidRecords = 0;

  const errors: RowValidationError[] = [];

  for await (const record of readCsvRows(filePath)) {
    totalRecords++;

    const result = schema.safeParse(record);

    if (result.success) {
      validRecords++;
      continue;
    }

    invalidRecords++;

    // Armazena somente os primeiros erros para
    // evitar consumir muita memória em datasets grandes.
    if (errors.length < maxErrors) {
      errors.push({
        row: totalRecords + 1,
        message: z.prettifyError(result.error),
      });
    }
  }

  return {
    totalRecords,
    validRecords,
    invalidRecords,
    errors,
  };
}
