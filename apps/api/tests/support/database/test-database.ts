import path from 'node:path';

import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Client, Pool } from 'pg';

import { assertIsTestDatabase, resolveTestDatabaseUrl } from '../test-database-url.js';

const MIGRATIONS_FOLDER = path.resolve(process.cwd(), 'src/infrastructure/database/migrations');

/** Tabelas esvaziadas entre os cenários. TRUNCATE ... CASCADE cuida das chaves estrangeiras. */
const TABLES = [
  'payments',
  'reviews',
  'order_items',
  'orders',
  'customers',
  'sellers',
  'products',
  'category_translation',
  'geolocation',
  'dataset_imports',
  'ai_analyses',
  'workflow_executions',
];

/**
 * Prepara o banco de teste: cria se não existir e aplica as migrations.
 *
 * Devolve `false` quando o PostgreSQL não está acessível, para os testes de banco serem
 * pulados em máquinas sem Docker. No CI definimos REQUIRE_TEST_DATABASE=true e, nesse
 * caso, a indisponibilidade vira falha (um teste pulado em silêncio não protege nada).
 */
export async function prepareTestDatabase(): Promise<boolean> {
  const testUrl = new URL(resolveTestDatabaseUrl());
  assertIsTestDatabase(testUrl);

  const databaseName = testUrl.pathname.replace(/^\//, '');

  // Para criar o banco precisamos conectar em outro (o `postgres` padrão).
  const adminUrl = new URL(testUrl);
  adminUrl.pathname = '/postgres';

  const admin = new Client({ connectionString: adminUrl.toString() });

  try {
    await admin.connect();
  } catch (error) {
    if (process.env.REQUIRE_TEST_DATABASE === 'true') {
      throw new Error(`PostgreSQL de teste indisponível: ${String(error)}`);
    }

    return false;
  }

  try {
    const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [
      databaseName,
    ]);

    if (exists.rowCount === 0) {
      // O nome vem da trava `assertIsTestDatabase` (termina em _test), não de entrada externa.
      await admin.query(`CREATE DATABASE "${databaseName.replace(/"/g, '')}"`);
    }
  } finally {
    await admin.end();
  }

  const pool = new Pool({ connectionString: testUrl.toString() });

  try {
    await migrate(drizzle(pool), { migrationsFolder: MIGRATIONS_FOLDER });
  } finally {
    await pool.end();
  }

  return true;
}

/** Esvazia todas as tabelas para o próximo cenário começar do zero. */
export async function resetTestDatabase(pool: Pool): Promise<void> {
  await pool.query(`TRUNCATE TABLE ${TABLES.join(', ')} RESTART IDENTITY CASCADE`);
}
