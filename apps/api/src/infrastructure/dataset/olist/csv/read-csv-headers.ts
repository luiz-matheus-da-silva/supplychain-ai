
import { createReadStream } from 'node:fs';
import { parse } from 'csv-parse';

export async function readCsvHeaders(
  filePath: string,
): Promise<string[]> {
  const parser = createReadStream(filePath).pipe(
    parse({
      bom: true,
      to_line: 1,
      skip_empty_lines: true,
      trim: true,
    }),
  );

  for await (const record of parser) {
    if (!Array.isArray(record)) {
      throw new Error(`Cabeçalho inválido no arquivo: ${filePath}`);
    }

    return record.map((column: unknown) => String(column));
  }

  throw new Error(`Não foi possível ler o cabeçalho: ${filePath}`);
}
