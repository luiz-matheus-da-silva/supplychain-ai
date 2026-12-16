
import { readCsvRows } from '../csv/read-csv-rows.js';

interface IntegrityIssue {
  row: number;
  value: string;
}

interface IntegrityResult {
  name: string;
  total: number;
  invalid: number;
  examples: IntegrityIssue[];
}

const MAX_EXAMPLES = 10;

async function loadKeys(
  filePath: string,
  fields: string[],
): Promise<Set<string>> {
  const keys = new Set<string>();

  for await (const record of readCsvRows(filePath)) {
    const values = fields.map(
      (field) => record[field]?.trim() ?? '',
    );

    if (values.some((value) => !value)) {
      continue;
    }

    keys.add(values.join('|'));
  }

  return keys;
}

async function validateForeignKey(
  filePath: string,
  field: string,
  referencedKeys: Set<string>,
  checkName: string,
): Promise<IntegrityResult> {
  let total = 0;
  let invalid = 0;

  const examples: IntegrityIssue[] = [];

  for await (const record of readCsvRows(filePath)) {
    total++;

    const value = record[field]?.trim() ?? '';

    if (!value || !referencedKeys.has(value)) {
      invalid++;

      if (examples.length < MAX_EXAMPLES) {
        examples.push({
          row: total + 1,
          value: value || '(vazio)',
        });
      }
    }
  }

  return {
    name: checkName,
    total,
    invalid,
    examples,
  };
}

async function validateUniqueKey(
  filePath: string,
  fields: string[],
  checkName: string,
): Promise<IntegrityResult> {
  const keys = new Set<string>();

  let total = 0;
  let invalid = 0;

  const examples: IntegrityIssue[] = [];

  for await (const record of readCsvRows(filePath)) {
    total++;

    const values = fields.map(
      (field) => record[field]?.trim() ?? '',
    );

    if (values.some((value) => !value)) {
      invalid++;

      if (examples.length < MAX_EXAMPLES) {
        examples.push({
          row: total + 1,
          value: '(chave vazia)',
        });
      }

      continue;
    }

    const key = values.join('|');

    if (keys.has(key)) {
      invalid++;

      if (examples.length < MAX_EXAMPLES) {
        examples.push({
          row: total + 1,
          value: key,
        });
      }

      continue;
    }

    keys.add(key);
  }

  return {
    name: checkName,
    total,
    invalid,
    examples,
  };
}

export {
  loadKeys,
  validateForeignKey,
  validateUniqueKey,
};

export type { IntegrityResult };
