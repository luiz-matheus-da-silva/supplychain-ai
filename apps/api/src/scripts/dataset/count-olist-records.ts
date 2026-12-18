import path from 'node:path';

import { olistFiles } from '../../infrastructure/dataset/olist/manifest/olist-files.js';
import { resolveDatasetPath } from '../../infrastructure/dataset/olist/manifest/dataset-path.js';
import { readCsvRows } from '../../infrastructure/dataset/olist/csv/read-csv-rows.js';
import { runCli } from '../shared/run-cli.js';

// Conta quantas linhas cada CSV tem, sem validar o conteúdo.
async function countOlistRecords(): Promise<void> {
  const datasetPath = resolveDatasetPath();

  console.log('\n=== SupplyChain AI | Contagem de Registros ===\n');

  for (const dataset of Object.values(olistFiles)) {
    const filePath = path.join(datasetPath, dataset.fileName);

    let totalRecords = 0;

    // `for await` lê o arquivo em streaming: não carrega tudo na memória.
    for await (const _record of readCsvRows(filePath)) {
      totalRecords++;
    }

    console.log(`${dataset.fileName}: ${totalRecords} registros`);
  }

  console.log('\nLeitura dos arquivos concluída.');
}

void runCli('Erro ao ler os arquivos CSV', countOlistRecords);
