
import path from 'node:path';

import { env } from '../infrastructure/config/env.js';
import { olistFiles } from '../infrastructure/dataset/olist/manifest/olist-files.js';
import { readCsvRows } from '../infrastructure/dataset/olist/csv/read-csv-rows.js';

async function main(): Promise<void> {
  const datasetPath = path.resolve(
    process.cwd(),
    '../../',
    env.DATASET_PATH,
  );

  console.log('\n=== SupplyChain AI | Contagem de Registros ===\n');

  for (const dataset of Object.values(olistFiles)) {
    const filePath = path.join(datasetPath, dataset.fileName);

    let totalRecords = 0;

    for await (const _record of readCsvRows(filePath)) {
      totalRecords++;
    }

    console.log(`${dataset.fileName}: ${totalRecords} registros`);
  }

  console.log('\nLeitura dos arquivos concluída.');
}

main().catch((error: unknown) => {
  console.error('Erro ao ler os arquivos CSV:', error);
  process.exitCode = 1;
});
