
import { database } from '../infrastructure/database/connection.js';
import { importOlistDataset } from '../infrastructure/dataset/olist/importers/import-olist.js';

async function main(): Promise<void> {
  try {
    const result = await importOlistDataset();

    const totalRead = result.files.reduce(
      (total, file) => total + file.read,
      0,
    );

    const totalInserted = result.files.reduce(
      (total, file) => total + file.inserted,
      0,
    );

    const totalIgnored = result.files.reduce(
      (total, file) => total + file.ignored,
      0,
    );

    console.log('\n====================================');
    console.log('       IMPORTAÇÃO FINALIZADA');
    console.log('====================================');

    console.log(`Arquivos processados: ${result.files.length}`);
    console.log(`Total lido: ${totalRead}`);
    console.log(`Total inserido: ${totalInserted}`);
    console.log(`Total ignorado: ${totalIgnored}`);
    console.log(`Duração: ${result.durationMs} ms`);
  } catch (error: unknown) {
    console.error('\nFalha na importação do dataset:', error);
    process.exitCode = 1;
  } finally {
    await database.$client.end();
  }
}

main();
