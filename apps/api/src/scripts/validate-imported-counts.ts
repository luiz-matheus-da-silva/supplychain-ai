
import { pool } from '../infrastructure/database/connection.js';

interface TableCheck {
  table: string;
  expected: number;
}

const checks: TableCheck[] = [
  { table: 'customers', expected: 99_441 },
  { table: 'sellers', expected: 3_095 },
  { table: 'products', expected: 32_951 },
  { table: 'category_translation', expected: 71 },
  { table: 'orders', expected: 99_441 },
  { table: 'order_items', expected: 112_650 },
  { table: 'payments', expected: 103_886 },
  { table: 'reviews', expected: 99_224 },
  { table: 'geolocation', expected: 1_000_163 },
];

async function validateImportedCounts(): Promise<void> {
  let totalRecords = 0;
  let allValid = true;

  console.log('\n========================================');
  console.log('   SUPPLYCHAIN AI - DATABASE VALIDATION');
  console.log('========================================\n');

  for (const check of checks) {
    const result = await pool.query<{ total: number }>(
      `SELECT COUNT(*)::int AS total FROM "${check.table}"`,
    );

    const actual = result.rows[0]?.total ?? 0;
    const valid = actual === check.expected;

    totalRecords += actual;
    allValid = allValid && valid;

    console.log(
      `${valid ? '[OK]' : '[ERRO]'} ${check.table.padEnd(22)} ` +
      `Esperado: ${check.expected.toLocaleString('pt-BR').padStart(10)} | ` +
      `Encontrado: ${actual.toLocaleString('pt-BR')}`,
    );
  }

  console.log('\n----------------------------------------');
  console.log(`Total encontrado: ${totalRecords.toLocaleString('pt-BR')}`);
  console.log(`Resultado: ${allValid ? 'TODAS AS TABELAS VALIDAS' : 'DIVERGENCIAS ENCONTRADAS'}`);
  console.log('----------------------------------------\n');

  if (!allValid) {
    process.exitCode = 1;
  }
}

validateImportedCounts()
  .catch((error: unknown) => {
    console.error('Erro durante a validação:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
