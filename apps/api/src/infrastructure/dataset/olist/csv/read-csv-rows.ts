import { createReadStream } from 'node:fs';
import { parse } from 'csv-parse';

/**
 * Lê um CSV linha a linha (streaming), sem carregar o arquivo inteiro na memória.
 */
export async function* readCsvRows(filePath: string): AsyncGenerator<Record<string, string>> {
  const input = createReadStream(filePath);

  const parser = parse({
    columns: true,
    bom: true,
    skip_empty_lines: true,
    trim: true,
  });

  // `pipe` NÃO repassa erros do stream de origem. Sem isto, um arquivo ausente ou ilegível
  // vira uma exceção não tratada que derruba o processo, em vez de um erro que o chamador
  // consegue capturar (e registrar no histórico como `failed`).
  input.on('error', (error) => parser.destroy(error));

  input.pipe(parser);

  for await (const record of parser) {
    yield record as Record<string, string>;
  }
}
