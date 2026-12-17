import path from 'node:path';

import type { InferInsertModel } from 'drizzle-orm';
import type { AnyPgTable } from 'drizzle-orm/pg-core';

import { env } from '../../../config/env.js';

import { categoryTranslation } from '../../../database/schema/category-translation.js';
import { customers } from '../../../database/schema/customers.js';
import { orderItems } from '../../../database/schema/order-items.js';
import { orders } from '../../../database/schema/orders.js';
import { payments } from '../../../database/schema/payments.js';
import { products } from '../../../database/schema/products.js';
import { reviews } from '../../../database/schema/reviews.js';
import { sellers } from '../../../database/schema/sellers.js';

import { olistFiles } from '../manifest/olist-files.js';

import { mapCategoryTranslation } from '../mappers/category-translation.mapper.js';
import { mapCustomer } from '../mappers/customer.mapper.js';
import { mapOrderItem } from '../mappers/order-item.mapper.js';
import { mapOrder } from '../mappers/order.mapper.js';
import { mapPayment } from '../mappers/payment.mapper.js';
import { mapProduct } from '../mappers/product.mapper.js';
import { mapReview } from '../mappers/review.mapper.js';
import { mapSeller } from '../mappers/seller.mapper.js';

import { importCsv } from './import-csv.js';
import { importGeolocation } from './import-geolocation.js';

export interface OlistImportResult {
    startedAt: Date;
    finishedAt: Date;
    durationMs: number;
    files: Awaited<ReturnType<typeof importCsv>>[];
}

export async function importOlistDataset(): Promise<OlistImportResult> {
    const startedAt = new Date();

    const datasetPath = path.resolve(process.cwd(), '../../', env.DATASET_PATH);

    const results: OlistImportResult['files'] = [];

    console.log('====================================');
    console.log('       SUPPLYCHAIN AI IMPORTER');
    console.log('====================================');

    async function importFile<TTable extends AnyPgTable>(
        name: string,
        fileName: string,
        table: TTable,
        mapper: (record: Record<string, string>) => InferInsertModel<TTable>,
    ): Promise<void> {
        console.log(`\nImportando ${name}...`);

        const result = await importCsv({
            fileName,
            datasetPath,
            table,
            mapper,
        });

        results.push(result);

        console.log(`Arquivo: ${result.fileName}`);
        console.log(`Lidos: ${result.read}`);
        console.log(`Inseridos: ${result.inserted}`);
        console.log(`Ignorados: ${result.ignored}`);
    }

    await importFile('Customers', olistFiles.customers.fileName, customers, mapCustomer);
    await importFile('Sellers', olistFiles.sellers.fileName, sellers, mapSeller);
    await importFile('Products', olistFiles.products.fileName, products, mapProduct);
    await importFile(
        'Category translation',
        olistFiles.categoryTranslation.fileName,
        categoryTranslation,
        mapCategoryTranslation,
    );
    await importFile('Orders', olistFiles.orders.fileName, orders, mapOrder);
    await importFile('Order items', olistFiles.orderItems.fileName, orderItems, mapOrderItem);
    await importFile('Payments', olistFiles.payments.fileName, payments, mapPayment);
    await importFile('Reviews', olistFiles.reviews.fileName, reviews, mapReview);
    console.log('\nImportando Geolocation (transacional)...');

    const geolocationResult = await importGeolocation(
        olistFiles.geolocation.fileName,
        datasetPath,
    );

    results.push(geolocationResult);

    console.log(`Arquivo: ${geolocationResult.fileName}`);
    console.log(`Lidos: ${geolocationResult.read}`);
    console.log(`Inseridos: ${geolocationResult.inserted}`);
    console.log(`Ignorados: ${geolocationResult.ignored}`);

    const finishedAt = new Date();

    return {
        startedAt,
        finishedAt,
        durationMs: finishedAt.getTime() - startedAt.getTime(),
        files: results,
    };
}
