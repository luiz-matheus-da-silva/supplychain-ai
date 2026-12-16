
import { validateDataset } from '../infrastructure/dataset/olist/validators/validate-dataset.js';

async function main(): Promise<void> {
  console.log('\n=== SupplyChain AI | Validação do Dataset Olist ===\n');

  const result = await validateDataset();

  console.log(
    `Arquivos encontrados e válidos: ${result.validFiles}/${result.totalFiles}`,
  );

  if (result.valid) {
    console.log('\nTodos os arquivos passaram na validação.');
    return;
  }

  console.error('\nForam encontrados problemas:\n');

  for (const error of result.errors) {
    console.error(`Arquivo: ${error.file}`);
    console.error(`Problema: ${error.message}\n`);
  }

  process.exitCode = 1;
}

main().catch((error: unknown) => {
  console.error('Falha ao executar a validação:', error);
  process.exitCode = 1;
});
