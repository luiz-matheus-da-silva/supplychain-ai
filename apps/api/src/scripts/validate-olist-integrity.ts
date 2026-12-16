
import path from 'node:path';

import { env } from '../infrastructure/config/env.js';
import { olistFiles } from '../infrastructure/dataset/olist/manifest/olist-files.js';

import {
    loadKeys,
    validateForeignKey,
    validateUniqueKey,
    type IntegrityResult,
} from '../infrastructure/dataset/olist/validators/validate-olist-integrity.js';

async function main(): Promise<void> {
    const datasetPath = path.resolve(
        process.cwd(),
        '../../',
        env.DATASET_PATH,
    );

    const file = (name: keyof typeof olistFiles) =>
        path.join(datasetPath, olistFiles[name].fileName);

    console.log('\n==========================================');
    console.log(' SUPPLYCHAIN AI | INTEGRIDADE DO DATASET');
    console.log('==========================================\n');

    // 1. Carrega as chaves das entidades referenciadas.
    console.log('Carregando chaves de referência...');

    const customerIds = await loadKeys(
        file('customers'),
        ['customer_id'],
    );

    const sellerIds = await loadKeys(
        file('sellers'),
        ['seller_id'],
    );

    const productIds = await loadKeys(
        file('products'),
        ['product_id'],
    );

    const orderIds = await loadKeys(
        file('orders'),
        ['order_id'],
    );

    console.log('\nChaves carregadas:');
    console.log(`Customers: ${customerIds.size}`);
    console.log(`Sellers: ${sellerIds.size}`);
    console.log(`Products: ${productIds.size}`);
    console.log(`Orders: ${orderIds.size}`);

    // 2. Verifica unicidade das chaves.
    console.log('\nVerificando chaves únicas...');

    const uniqueChecks: IntegrityResult[] = [];

    uniqueChecks.push(
        await validateUniqueKey(
            file('customers'),
            ['customer_id'],
            'Customers.customer_id',
        ),
    );

    uniqueChecks.push(
        await validateUniqueKey(
            file('sellers'),
            ['seller_id'],
            'Sellers.seller_id',
        ),
    );

    uniqueChecks.push(
        await validateUniqueKey(
            file('products'),
            ['product_id'],
            'Products.product_id',
        ),
    );

    uniqueChecks.push(
        await validateUniqueKey(
            file('orders'),
            ['order_id'],
            'Orders.order_id',
        ),
    );

    uniqueChecks.push(
        await validateUniqueKey(
            file('categoryTranslation'),
            ['product_category_name'],
            'CategoryTranslation.product_category_name',
        ),
    );

    uniqueChecks.push(
        await validateUniqueKey(
            file('orderItems'),
            ['order_id', 'order_item_id'],
            'OrderItems.order_id + order_item_id',
        ),
    );

    uniqueChecks.push(
        await validateUniqueKey(
            file('payments'),
            ['order_id', 'payment_sequential'],
            'Payments.order_id + payment_sequential',
        ),
    );

    uniqueChecks.push(
        await validateUniqueKey(
            file('reviews'),
            ['review_id', 'order_id'],
            'Reviews.review_id + order_id',
        ),
    );

    // 3. Verifica integridade referencial.
    console.log('\nVerificando relacionamentos...');

    const foreignChecks: IntegrityResult[] = [];

    foreignChecks.push(
        await validateForeignKey(
            file('orders'),
            'customer_id',
            customerIds,
            'Orders.customer_id -> Customers',
        ),
    );

    foreignChecks.push(
        await validateForeignKey(
            file('orderItems'),
            'order_id',
            orderIds,
            'OrderItems.order_id -> Orders',
        ),
    );

    foreignChecks.push(
        await validateForeignKey(
            file('orderItems'),
            'product_id',
            productIds,
            'OrderItems.product_id -> Products',
        ),
    );

    foreignChecks.push(
        await validateForeignKey(
            file('orderItems'),
            'seller_id',
            sellerIds,
            'OrderItems.seller_id -> Sellers',
        ),
    );

    foreignChecks.push(
        await validateForeignKey(
            file('payments'),
            'order_id',
            orderIds,
            'Payments.order_id -> Orders',
        ),
    );

    foreignChecks.push(
        await validateForeignKey(
            file('reviews'),
            'order_id',
            orderIds,
            'Reviews.order_id -> Orders',
        ),
    );

    // 4. Exibe os resultados.
    const results = [...uniqueChecks, ...foreignChecks];

    let totalRecords = 0;
    let totalInvalid = 0;

    console.log('\n==========================================');
    console.log(' RESULTADOS DAS VERIFICAÇÕES');
    console.log('==========================================');

    for (const result of results) {
        totalRecords += result.total;
        totalInvalid += result.invalid;

        const status = result.invalid === 0 ? 'OK' : 'ERRO';

        console.log(`\n[${status}] ${result.name}`);
        console.log(`Registros analisados: ${result.total}`);
        console.log(`Inconsistências: ${result.invalid}`);

        for (const example of result.examples) {
            console.log(
                `  Linha ${example.row}: ${example.value}`,
            );
        }

        if (result.invalid > result.examples.length) {
            console.log(
                `  Mais ${result.invalid - result.examples.length} ocorrências não exibidas.`,
            );
        }
    }

    console.log('\n==========================================');
    console.log(' RESULTADO GERAL');
    console.log('==========================================');

    console.log(`Verificações realizadas: ${results.length}`);
    console.log(`Registros analisados: ${totalRecords}`);
    console.log(`Inconsistências encontradas: ${totalInvalid}`);

    if (totalInvalid > 0) {
        console.log(
            '\nA integridade do dataset precisa ser analisada.',
        );

        process.exitCode = 1;
    } else {
        console.log('\nTodas as verificações passaram!');
    }
}

main().catch((error: unknown) => {
    console.error(
        '\nFalha na verificação de integridade:',
        error,
    );

    process.exitCode = 1;
});
