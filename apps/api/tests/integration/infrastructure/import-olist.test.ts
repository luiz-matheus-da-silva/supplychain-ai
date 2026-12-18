import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { pool } from '#src/infrastructure/database/connection.js';
import { importOlistDataset } from '#src/infrastructure/dataset/olist/importers/import-olist.js';

import { prepareTestDatabase, resetTestDatabase } from '../../support/database/test-database.js';
import {
  validOlistRows,
  writeOlistDataset,
} from '../../support/fixtures/olist-dataset.fixtures.js';

// Sem PostgreSQL acessível (ex.: Docker desligado) estes testes são pulados.
// No CI, REQUIRE_TEST_DATABASE=true transforma a indisponibilidade em falha.
const databaseAvailable = await prepareTestDatabase();

async function countRows(table: string): Promise<number> {
  const result = await pool.query<{ total: number }>(`SELECT COUNT(*)::int AS total FROM ${table}`);

  return result.rows[0]?.total ?? 0;
}

// `log` vazio: a importação imprime progresso, e não queremos poluir a saída dos testes.
const silent = { log: () => undefined };

describe.skipIf(!databaseAvailable)('importação do dataset Olist', () => {
  let datasetDirectory: string;

  beforeAll(async () => {
    datasetDirectory = await mkdtemp(path.join(os.tmpdir(), 'olist-test-'));
  });

  beforeEach(async () => {
    await resetTestDatabase(pool);
  });

  afterAll(async () => {
    await rm(datasetDirectory, { recursive: true, force: true });
    await pool.end();
  });

  it('importa todos os arquivos e preserva os relacionamentos', async () => {
    await writeOlistDataset(datasetDirectory, validOlistRows());

    const result = await importOlistDataset({ datasetPath: datasetDirectory, ...silent });

    expect(result.files).toHaveLength(9);
    expect(await countRows('orders')).toBe(2);
    expect(await countRows('order_items')).toBe(2);

    // Os itens estão ligados ao pedido, ao produto e ao vendedor certos.
    const joined = await pool.query(
      `SELECT 1 FROM order_items oi
       JOIN orders o ON o.order_id = oi.order_id
       JOIN products p ON p.product_id = oi.product_id
       JOIN sellers s ON s.seller_id = oi.seller_id`,
    );
    expect(joined.rowCount).toBe(2);
  });

  it('é idempotente: reexecutar a importação não duplica registros', async () => {
    await writeOlistDataset(datasetDirectory, validOlistRows());

    await importOlistDataset({ datasetPath: datasetDirectory, ...silent });
    const second = await importOlistDataset({ datasetPath: datasetDirectory, ...silent });

    // Mesmas contagens de antes: nada foi duplicado.
    expect(await countRows('customers')).toBe(2);
    expect(await countRows('orders')).toBe(2);
    expect(await countRows('order_items')).toBe(2);
    expect(await countRows('reviews')).toBe(2);
    expect(await countRows('geolocation')).toBe(2);

    // Na 2ª execução os arquivos com chave única inserem 0 e "ignoram" tudo o que leram.
    const orders = second.files.find((file) => file.fileName.includes('orders_dataset'));
    expect(orders).toMatchObject({ read: 2, inserted: 0, ignored: 2, rejected: 0 });
  });

  it('grava o histórico da importação com as contagens por arquivo', async () => {
    await writeOlistDataset(datasetDirectory, validOlistRows());

    const result = await importOlistDataset({ datasetPath: datasetDirectory, ...silent });

    const history = await pool.query<{
      status: string;
      finished_at: Date | null;
      counts: Record<string, { read: number; inserted: number }>;
    }>('SELECT status, finished_at, counts FROM dataset_imports WHERE id = $1', [result.importId]);

    const row = history.rows[0];
    expect(row?.status).toBe('completed');
    expect(row?.finished_at).not.toBeNull();
    expect(row?.counts['olist_orders_dataset.csv']).toMatchObject({ read: 2, inserted: 2 });
  });

  it('rejeita linhas inválidas, conta cada uma e importa as demais', async () => {
    const rows = validOlistRows();
    // Pedido com data de compra impossível.
    rows.orders.push('o3,c1,delivered,not-a-date,,,,2018-01-20 00:00:00');
    await writeOlistDataset(datasetDirectory, rows);

    const result = await importOlistDataset({ datasetPath: datasetDirectory, ...silent });

    const orders = result.files.find((file) => file.fileName.includes('orders_dataset'));
    expect(orders).toMatchObject({ read: 3, inserted: 2, rejected: 1 });
    expect(await countRows('orders')).toBe(2);

    // A causa fica registrada no histórico, com o número da linha.
    const history = await pool.query<{ error_summary: string | null }>(
      'SELECT error_summary FROM dataset_imports WHERE id = $1',
      [result.importId],
    );
    expect(history.rows[0]?.error_summary).toContain('olist_orders_dataset.csv linha 3');
  });

  it('trata registros órfãos: rejeita o item sem pedido e mantém os itens válidos', async () => {
    const rows = validOlistRows();
    // Item de um pedido que não existe em orders.
    rows.orderItems.push('pedido-inexistente,1,p1,s1,2018-01-05 10:00:00,50.00,5.00');
    await writeOlistDataset(datasetDirectory, rows);

    const result = await importOlistDataset({ datasetPath: datasetDirectory, ...silent });

    const items = result.files.find((file) => file.fileName.includes('order_items'));
    expect(items).toMatchObject({ read: 3, inserted: 2, rejected: 1 });
    expect(await countRows('order_items')).toBe(2);
  });

  it('marca o histórico como failed quando um arquivo obrigatório não existe', async () => {
    const emptyDirectory = await mkdtemp(path.join(os.tmpdir(), 'olist-empty-'));

    try {
      await expect(
        importOlistDataset({ datasetPath: emptyDirectory, ...silent }),
      ).rejects.toThrow();

      const history = await pool.query<{ status: string; error_summary: string | null }>(
        'SELECT status, error_summary FROM dataset_imports',
      );
      expect(history.rows).toHaveLength(1);
      expect(history.rows[0]?.status).toBe('failed');
      expect(history.rows[0]?.error_summary).toBeTruthy();
    } finally {
      await rm(emptyDirectory, { recursive: true, force: true });
    }
  });
});
