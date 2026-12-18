import path from 'node:path';

import type { InferInsertModel } from 'drizzle-orm';
import type { AnyPgTable } from 'drizzle-orm/pg-core';

import { env } from '../../../config/env.js';

import type { DatasetImportCounts } from '../../../database/schema/dataset-imports.js';
import { categoryTranslation } from '../../../database/schema/category-translation.js';
import { customers } from '../../../database/schema/customers.js';
import { orderItems } from '../../../database/schema/order-items.js';
import { orders } from '../../../database/schema/orders.js';
import { payments } from '../../../database/schema/payments.js';
import { products } from '../../../database/schema/products.js';
import { reviews } from '../../../database/schema/reviews.js';
import { sellers } from '../../../database/schema/sellers.js';

import { PostgresImportHistory, type ImportHistory } from '../history/import-history.js';
import { olistFiles } from '../manifest/olist-files.js';

import { mapCategoryTranslation } from '../mappers/category-translation.mapper.js';
import { mapCustomer } from '../mappers/customer.mapper.js';
import { mapOrderItem } from '../mappers/order-item.mapper.js';
import { mapOrder } from '../mappers/order.mapper.js';
import { mapPayment } from '../mappers/payment.mapper.js';
import { mapProduct } from '../mappers/product.mapper.js';
import { mapReview } from '../mappers/review.mapper.js';
import { mapSeller } from '../mappers/seller.mapper.js';

import { importCsv, type ImportCsvResult } from './import-csv.js';
import { importGeolocation } from './import-geolocation.js';

export interface OlistImportResult {
  importId: string;
  startedAt: Date;
  finishedAt: Date;
  durationMs: number;
  files: ImportCsvResult[];
}

export interface OlistImportOptions {
  /** Pasta com os CSVs. Padrão: `DATASET_PATH` do ambiente. */
  datasetPath?: string;
  /** Onde gravar o histórico. Padrão: tabela `dataset_imports`. */
  history?: ImportHistory;
  /** Destino das mensagens de progresso. Padrão: console. Testes passam uma função vazia. */
  log?: (message: string) => void;
}

/** Fonte e versão gravadas no histórico de cada execução. */
const IMPORT_SOURCE = 'olist';
const IMPORT_VERSION = 'brazilian-ecommerce';

/** Descreve como importar um CSV. Adicionar um arquivo novo = adicionar uma entrada (OCP). */
interface CsvImportStep<TTable extends AnyPgTable = AnyPgTable> {
  label: string;
  fileName: string;
  table: TTable;
  mapper: (record: Record<string, string>) => InferInsertModel<TTable>;
}

function step<TTable extends AnyPgTable>(config: CsvImportStep<TTable>): CsvImportStep {
  return config as unknown as CsvImportStep;
}

/**
 * A ORDEM IMPORTA: tabelas referenciadas (customers, sellers, products) vêm antes das
 * que têm chave estrangeira para elas (orders, order_items, reviews...).
 */
const csvSteps: CsvImportStep[] = [
  step({
    label: 'Customers',
    fileName: olistFiles.customers.fileName,
    table: customers,
    mapper: mapCustomer,
  }),
  step({
    label: 'Sellers',
    fileName: olistFiles.sellers.fileName,
    table: sellers,
    mapper: mapSeller,
  }),
  step({
    label: 'Products',
    fileName: olistFiles.products.fileName,
    table: products,
    mapper: mapProduct,
  }),
  step({
    label: 'Category translation',
    fileName: olistFiles.categoryTranslation.fileName,
    table: categoryTranslation,
    mapper: mapCategoryTranslation,
  }),
  step({
    label: 'Orders',
    fileName: olistFiles.orders.fileName,
    table: orders,
    mapper: mapOrder,
  }),
  step({
    label: 'Order items',
    fileName: olistFiles.orderItems.fileName,
    table: orderItems,
    mapper: mapOrderItem,
  }),
  step({
    label: 'Payments',
    fileName: olistFiles.payments.fileName,
    table: payments,
    mapper: mapPayment,
  }),
  step({
    label: 'Reviews',
    fileName: olistFiles.reviews.fileName,
    table: reviews,
    mapper: mapReview,
  }),
];

function toCounts(files: ImportCsvResult[]): DatasetImportCounts {
  return Object.fromEntries(
    files.map((file) => [
      file.fileName,
      {
        read: file.read,
        inserted: file.inserted,
        ignored: file.ignored,
        rejected: file.rejected,
      },
    ]),
  );
}

function logFile(log: (message: string) => void, result: ImportCsvResult): void {
  log(`Arquivo: ${result.fileName}`);
  log(`Lidos: ${result.read}`);
  log(`Inseridos: ${result.inserted}`);
  log(`Ignorados (já existiam): ${result.ignored}`);
  log(`Rejeitados: ${result.rejected}`);
}

/**
 * Importa o dataset Olist e registra o histórico da execução.
 *
 * Fluxo: registra o início -> importa arquivo por arquivo -> registra o fim.
 * Se algo falhar, o histórico fica como `failed` com a mensagem do erro, e o erro
 * continua subindo para quem chamou (o script de linha de comando).
 */
export async function importOlistDataset(
  options: OlistImportOptions = {},
): Promise<OlistImportResult> {
  const log = options.log ?? ((message: string) => console.log(message));
  const history = options.history ?? new PostgresImportHistory();
  const datasetPath =
    options.datasetPath ?? path.resolve(process.cwd(), '../../', env.DATASET_PATH);

  const startedAt = new Date();
  const importId = await history.start({ source: IMPORT_SOURCE, version: IMPORT_VERSION });
  const files: ImportCsvResult[] = [];

  log('====================================');
  log('       SUPPLYCHAIN AI IMPORTER');
  log('====================================');

  try {
    for (const csvStep of csvSteps) {
      log(`\nImportando ${csvStep.label}...`);

      const result = await importCsv({ ...csvStep, datasetPath });
      files.push(result);
      logFile(log, result);
    }

    log('\nImportando Geolocation (transacional)...');

    const geolocationResult = await importGeolocation(olistFiles.geolocation.fileName, datasetPath);
    files.push(geolocationResult);
    logFile(log, geolocationResult);
  } catch (error) {
    await history.finish(importId, {
      status: 'failed',
      counts: toCounts(files),
      errorSummary: error instanceof Error ? error.message : String(error),
    });

    throw error;
  }

  const samples = files.flatMap((file) => file.errorSamples);

  await history.finish(importId, {
    status: 'completed',
    counts: toCounts(files),
    ...(samples.length > 0 && { errorSummary: samples.join('\n') }),
  });

  const finishedAt = new Date();

  return {
    importId,
    startedAt,
    finishedAt,
    durationMs: finishedAt.getTime() - startedAt.getTime(),
    files,
  };
}
