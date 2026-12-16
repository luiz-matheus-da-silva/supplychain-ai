import { createReadStream } from 'node:fs';
import { parse } from 'csv-parse';

export async function* readCsvRows(
  filePath: string,
): AsyncGenerator<Record<string, string>> {
  const parser = createReadStream(filePath).pipe(
    parse({
      columns: true,
      bom: true,
      skip_empty_lines: true,
      trim: true,
    }),
  );

  for await (const record of parser) {
    yield record as Record<string, string>;
  }
}
