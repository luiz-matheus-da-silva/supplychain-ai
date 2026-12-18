
import path from 'node:path';
import { z } from 'zod';

import { resolveDatasetPath } from '../../infrastructure/dataset/olist/manifest/dataset-path.js';
import { runCli } from '../shared/run-cli.js';
import { olistFiles } from '../../infrastructure/dataset/olist/manifest/olist-files.js';
import { validateCsvRows } from '../../infrastructure/dataset/olist/validators/validate-csv-rows.js';

import { customerSchema } from '../../infrastructure/dataset/olist/schemas/customer.schema.js';
import { sellerSchema } from '../../infrastructure/dataset/olist/schemas/seller.schema.js';
import { productSchema } from '../../infrastructure/dataset/olist/schemas/product.schema.js';
import { orderSchema } from '../../infrastructure/dataset/olist/schemas/order.schema.js';
import { orderItemSchema } from '../../infrastructure/dataset/olist/schemas/order-item.schema.js';
import { paymentSchema } from '../../infrastructure/dataset/olist/schemas/payment.schema.js';
import { reviewSchema } from '../../infrastructure/dataset/olist/schemas/review.schema.js';
import { geolocationSchema } from '../../infrastructure/dataset/olist/schemas/geolocation.schema.js';
import { categoryTranslationSchema } from '../../infrastructure/dataset/olist/schemas/category-translation.schema.js';

interface DatasetValidation {
  name: string;
  fileName: string;
  schema: z.ZodType;
}

async function main(): Promise<void> {
  const datasetPath = resolveDatasetPath();

  const validations: DatasetValidation[] = [
    {
      name: 'Customers',
      fileName: olistFiles.customers.fileName,
      schema: customerSchema,
    },
    {
      name: 'Sellers',
      fileName: olistFiles.sellers.fileName,
      schema: sellerSchema,
    },
    {
      name: 'Products',
      fileName: olistFiles.products.fileName,
      schema: productSchema,
    },
    {
      name: 'Orders',
      fileName: olistFiles.orders.fileName,
      schema: orderSchema,
    },
    {
      name: 'Order Items',
      fileName: olistFiles.orderItems.fileName,
      schema: orderItemSchema,
    },
    {
      name: 'Payments',
      fileName: olistFiles.payments.fileName,
      schema: paymentSchema,
    },
    {
      name: 'Reviews',
      fileName: olistFiles.reviews.fileName,
      schema: reviewSchema,
    },
    {
      name: 'Geolocation',
      fileName: olistFiles.geolocation.fileName,
      schema: geolocationSchema,
    },
    {
      name: 'Category Translation',
      fileName: olistFiles.categoryTranslation.fileName,
      schema: categoryTranslationSchema,
    },
  ];

  let totalRecords = 0;
  let totalValid = 0;
  let totalInvalid = 0;

  console.log('\n==========================================');
  console.log(' SUPPLYCHAIN AI | VALIDAÇÃO DO DATASET OLIST');
  console.log('==========================================\n');

  for (const dataset of validations) {
    const filePath = path.join(datasetPath, dataset.fileName);

    console.log(`\n--- ${dataset.name} ---`);

    const result = await validateCsvRows(
      filePath,
      dataset.schema,
    );

    totalRecords += result.totalRecords;
    totalValid += result.validRecords;
    totalInvalid += result.invalidRecords;

    console.log(`Arquivo: ${dataset.fileName}`);
    console.log(`Total: ${result.totalRecords}`);
    console.log(`Válidos: ${result.validRecords}`);
    console.log(`Inválidos: ${result.invalidRecords}`);

    for (const error of result.errors) {
      console.log(`\nLinha ${error.row}:`);
      console.log(error.message);
    }

    if (result.invalidRecords > result.errors.length) {
      console.log(
        `\nMais ${result.invalidRecords - result.errors.length} erros não exibidos.`,
      );
    }
  }

  console.log('\n==========================================');
  console.log(' RESULTADO GERAL');
  console.log('==========================================');
  console.log(`Arquivos analisados: ${validations.length}`);
  console.log(`Total de registros: ${totalRecords}`);
  console.log(`Registros válidos: ${totalValid}`);
  console.log(`Registros inválidos: ${totalInvalid}`);

  if (totalInvalid > 0) {
    console.log('\nA validação encontrou registros inválidos.');
    process.exitCode = 1;
  } else {
    console.log('\nTodos os registros passaram na validação!');
  }
}

void runCli('Falha na validação do dataset', main);
