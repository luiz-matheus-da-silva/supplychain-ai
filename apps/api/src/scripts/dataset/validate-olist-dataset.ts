import { validateDataset } from '../../infrastructure/dataset/olist/validators/validate-dataset.js';
import { runCli } from '../shared/run-cli.js';

// Valida a estrutura dos CSVs (cabeçalhos e tipos), sem gravar nada no banco.
async function validateOlistDataset(): Promise<void> {
  console.log('\n=== SupplyChain AI | Validação do Dataset Olist ===\n');

  const result = await validateDataset();

  console.log(`Arquivos encontrados e válidos: ${result.validFiles}/${result.totalFiles}`);

  if (result.valid) {
    console.log('\nTodos os arquivos passaram na validação.');
    return;
  }

  console.error('\nForam encontrados problemas:\n');

  for (const error of result.errors) {
    console.error(`Arquivo: ${error.file}`);
    console.error(`Problema: ${error.message}\n`);
  }

  // Sinaliza falha para o shell sem lançar exceção (o relatório já foi impresso).
  process.exitCode = 1;
}

void runCli('Falha ao executar a validação', validateOlistDataset);
