import { importOlistDataset } from '../../infrastructure/dataset/olist/importers/import-olist.js';
import { runCli } from '../shared/run-cli.js';

// Importa os CSVs do Olist para o PostgreSQL e imprime um resumo.
async function importOlist(): Promise<void> {
  const result = await importOlistDataset();

  // Soma os totais de todos os arquivos processados.
  const totalRead = result.files.reduce((total, file) => total + file.read, 0);
  const totalInserted = result.files.reduce((total, file) => total + file.inserted, 0);
  const totalIgnored = result.files.reduce((total, file) => total + file.ignored, 0);
  const totalRejected = result.files.reduce((total, file) => total + file.rejected, 0);

  console.log('\n====================================');
  console.log('       IMPORTAÇÃO FINALIZADA');
  console.log('====================================');

  console.log(`Arquivos processados: ${result.files.length}`);
  console.log(`Total lido: ${totalRead}`);
  console.log(`Total inserido: ${totalInserted}`);
  console.log(`Total ignorado (já existia): ${totalIgnored}`);
  console.log(`Total rejeitado: ${totalRejected}`);
  console.log(`Histórico gravado em dataset_imports (id ${result.importId}).`);
  console.log(`Duração: ${result.durationMs} ms`);
}

void runCli('Falha na importação do dataset', importOlist);
