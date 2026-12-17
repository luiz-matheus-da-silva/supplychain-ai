
import { pool } from '../infrastructure/database/connection.js';

interface ForeignKeyCheck {
  name: string;
  query: string;
}

const checks: ForeignKeyCheck[] = [
  {
    name: 'orders -> customers',
    query: `
      SELECT COUNT(*)::int AS total
      FROM orders o
      LEFT JOIN customers c ON c.customer_id = o.customer_id
      WHERE c.customer_id IS NULL
    `,
  },
  {
    name: 'order_items -> orders',
    query: `
      SELECT COUNT(*)::int AS total
      FROM order_items oi
      LEFT JOIN orders o ON o.order_id = oi.order_id
      WHERE o.order_id IS NULL
    `,
  },
  {
    name: 'order_items -> products',
    query: `
      SELECT COUNT(*)::int AS total
      FROM order_items oi
      LEFT JOIN products p ON p.product_id = oi.product_id
      WHERE p.product_id IS NULL
    `,
  },
  {
    name: 'order_items -> sellers',
    query: `
      SELECT COUNT(*)::int AS total
      FROM order_items oi
      LEFT JOIN sellers s ON s.seller_id = oi.seller_id
      WHERE s.seller_id IS NULL
    `,
  },
  {
    name: 'payments -> orders',
    query: `
      SELECT COUNT(*)::int AS total
      FROM payments p
      LEFT JOIN orders o ON o.order_id = p.order_id
      WHERE o.order_id IS NULL
    `,
  },
  {
    name: 'reviews -> orders',
    query: `
      SELECT COUNT(*)::int AS total
      FROM reviews r
      LEFT JOIN orders o ON o.order_id = r.order_id
      WHERE o.order_id IS NULL
    `,
  },
];

async function validateForeignKeys(): Promise<void> {
  let allValid = true;

  console.log('\n========================================');
  console.log('   FOREIGN KEY INTEGRITY VALIDATION');
  console.log('========================================\n');

  for (const check of checks) {
    const result = await pool.query<{ total: number }>(check.query);
    const orphanRecords = result.rows[0]?.total ?? 0;
    const valid = orphanRecords === 0;

    allValid = allValid && valid;

    console.log(
      `${valid ? '[OK]' : '[ERRO]'} ${check.name.padEnd(30)} ` +
      `Registros órfãos: ${orphanRecords}`,
    );
  }

  console.log('\n----------------------------------------');
  console.log(
    `Resultado: ${allValid ? 'INTEGRIDADE REFERENCIAL VALIDADA' : 'REGISTROS ÓRFÃOS ENCONTRADOS'}`,
  );
  console.log('----------------------------------------\n');

  if (!allValid) {
    process.exitCode = 1;
  }
}

validateForeignKeys()
  .catch((error: unknown) => {
    console.error('Erro durante a validação:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
