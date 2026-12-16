
import path from 'node:path';

import { env } from '../infrastructure/config/env.js';
import { olistFiles } from '../infrastructure/dataset/olist/manifest/olist-files.js';
import { readCsvRows } from '../infrastructure/dataset/olist/csv/read-csv-rows.js';

interface ReviewRecord {
  row: number;
  orderId: string;
  signature: string;
}

async function main(): Promise<void> {
  const datasetPath = path.resolve(
    process.cwd(),
    '../../',
    env.DATASET_PATH,
  );

  const filePath = path.join(
    datasetPath,
    olistFiles.reviews.fileName,
  );

  const reviews = new Map<string, ReviewRecord[]>();

  let totalRecords = 0;

  for await (const record of readCsvRows(filePath)) {
    totalRecords++;

    const reviewId = record.review_id?.trim() ?? '';

    if (!reviewId) {
      continue;
    }

    const review: ReviewRecord = {
      row: totalRecords + 1,
      orderId: record.order_id?.trim() ?? '',
      signature: JSON.stringify(record),
    };

    const existing = reviews.get(reviewId) ?? [];

    existing.push(review);
    reviews.set(reviewId, existing);
  }

  let duplicatedIds = 0;
  let extraOccurrences = 0;
  let exactDuplicateGroups = 0;
  let conflictingGroups = 0;
  let multipleOrderGroups = 0;

  const examples: Array<{
    reviewId: string;
    records: ReviewRecord[];
  }> = [];

  for (const [reviewId, records] of reviews) {
    if (records.length <= 1) {
      continue;
    }

    duplicatedIds++;
    extraOccurrences += records.length - 1;

    const signatures = new Set(
      records.map((record) => record.signature),
    );

    const orderIds = new Set(
      records.map((record) => record.orderId),
    );

    if (signatures.size === 1) {
      exactDuplicateGroups++;
    } else {
      conflictingGroups++;
    }

    if (orderIds.size > 1) {
      multipleOrderGroups++;
    }

    if (examples.length < 20) {
      examples.push({
        reviewId,
        records,
      });
    }
  }

  console.log('\n==========================================');
  console.log(' INVESTIGAÇÃO DE REVIEWS DUPLICADAS');
  console.log('==========================================');

  console.log(`Total de registros: ${totalRecords}`);
  console.log(`IDs de avaliação duplicados: ${duplicatedIds}`);
  console.log(`Ocorrências adicionais: ${extraOccurrences}`);
  console.log(`Grupos com linhas idênticas: ${exactDuplicateGroups}`);
  console.log(`Grupos com dados diferentes: ${conflictingGroups}`);
  console.log(`Grupos associados a pedidos diferentes: ${multipleOrderGroups}`);

  console.log('\n==========================================');
  console.log(' EXEMPLOS');
  console.log('==========================================');

  for (const example of examples) {
    console.log(`\nReview ID: ${example.reviewId}`);

    for (const record of example.records) {
      console.log(
        `  Linha ${record.row} | Pedido: ${record.orderId}`,
      );
    }

    const signatures = new Set(
      example.records.map((record) => record.signature),
    );

    console.log(
      `  Registros diferentes: ${signatures.size}`,
    );
  }
}

main().catch((error: unknown) => {
  console.error('Erro ao investigar avaliações:', error);
  process.exitCode = 1;
});
