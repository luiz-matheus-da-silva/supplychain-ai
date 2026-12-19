import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { pool } from '#src/infrastructure/database/connection.js';
import { PostgresCategoriesRepository } from '#src/infrastructure/categories/repositories/postgres-categories.repository.js';
import { PostgresOrdersRepository } from '#src/infrastructure/orders/repositories/postgres-orders.repository.js';
import { PostgresProductsRepository } from '#src/infrastructure/products/repositories/postgres-products.repository.js';
import { PostgresSellersRepository } from '#src/infrastructure/sellers/repositories/postgres-sellers.repository.js';

import { prepareTestDatabase, resetTestDatabase } from '../../support/database/test-database.js';
import { JANUARY_2018, seedMetricsScenario } from '../../support/database/metrics-scenario.js';

const databaseAvailable = await prepareTestDatabase();

/** Listagens (pedidos, vendedores, produtos): filtros, paginação e ordenação em SQL real. */
describe.skipIf(!databaseAvailable)('listagens (PostgreSQL)', () => {
  const orders = new PostgresOrdersRepository();
  const sellers = new PostgresSellersRepository();
  const products = new PostgresProductsRepository();
  const categories = new PostgresCategoriesRepository();

  beforeEach(async () => {
    await resetTestDatabase(pool);
    await seedMetricsScenario(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('pedidos', () => {
    it('ordena por data de compra decrescente por padrão', async () => {
      const result = await orders.list({ page: 1, limit: 20 });

      expect(result.data.map((order) => order.orderId)).toEqual(['D', 'F', 'C', 'B', 'A', 'E']);
    });

    it('ordena por valor dos itens, nas duas direções', async () => {
      const desc = await orders.list({
        page: 1,
        limit: 20,
        sortBy: 'totalItemValue',
        sortOrder: 'desc',
      });
      const asc = await orders.list({
        page: 1,
        limit: 20,
        sortBy: 'totalItemValue',
        sortOrder: 'asc',
      });

      expect(desc.data.map((order) => order.orderId)).toEqual(['D', 'F', 'B', 'A', 'C', 'E']);
      expect(asc.data.map((order) => order.orderId)).toEqual(['E', 'C', 'A', 'B', 'F', 'D']);
    });

    it('pagina com total de itens e de páginas corretos', async () => {
      const secondPage = await orders.list({
        page: 2,
        limit: 2,
        sortBy: 'totalItemValue',
        sortOrder: 'desc',
      });

      expect(secondPage.data.map((order) => order.orderId)).toEqual(['B', 'A']);
      expect(secondPage.pagination).toEqual({ page: 2, limit: 2, totalItems: 6, totalPages: 3 });
    });

    it('filtra por status e por período, e o total acompanha o filtro', async () => {
      const shipped = await orders.list({ page: 1, limit: 20, status: 'shipped' });
      expect(shipped.data.map((order) => order.orderId)).toEqual(['C']);
      expect(shipped.pagination.totalItems).toBe(1);

      const january = await orders.list({ page: 1, limit: 20, ...JANUARY_2018 });
      expect(january.pagination.totalItems).toBe(4);
    });

    it('trata texto de busca malicioso como valor, nunca como SQL', async () => {
      const result = await orders.list({ page: 1, limit: 20, search: "x'; DROP TABLE orders; --" });

      expect(result.data).toEqual([]);

      const stillThere = await pool.query('SELECT COUNT(*)::int AS total FROM orders');
      expect(stillThere.rows[0].total).toBe(6);
    });

    it('agrega itens do pedido sem duplicar linhas', async () => {
      const result = await orders.list({ page: 1, limit: 20, search: 'A' });
      const orderA = result.data.find((order) => order.orderId === 'A');

      expect(orderA).toMatchObject({ itemCount: 2, totalItemValue: 150, totalFreight: 15 });
    });
  });

  describe('categorias', () => {
    it('conta pedidos distintos por categoria, sem multiplicar por itens', async () => {
      await pool.query(
        `INSERT INTO category_translation (product_category_name, product_category_name_english)
         VALUES ('cama_mesa_banho', 'bed_bath_table')`,
      );

      const result = await categories.list({ page: 1, limit: 20, ...JANUARY_2018 });

      // Janeiro: pedidos A (2 itens), B, C e F. E e D ficam fora do período.
      expect(result.data).toEqual([
        {
          categoryName: 'cama_mesa_banho',
          categoryNameEnglish: 'bed_bath_table',
          productCount: 2,
          totalOrders: 4,
          totalItems: 5,
          totalItemRevenue: 660,
          // C não foi entregue; B e F chegaram depois do prometido.
          eligibleDeliveredOrders: 3,
          lateDeliveredOrders: 2,
          lateDeliveryRate: 66.67,
        },
      ]);
      expect(result.pagination.totalItems).toBe(1);
    });

    it('devolve taxa nula quando não há entregas elegíveis e filtra pela tradução', async () => {
      await pool.query(
        `INSERT INTO category_translation (product_category_name, product_category_name_english)
         VALUES ('cama_mesa_banho', 'bed_bath_table')`,
      );

      const empty = await categories.list({
        page: 1,
        limit: 20,
        from: new Date('2019-01-01T00:00:00.000Z'),
        to: new Date('2019-02-01T00:00:00.000Z'),
        search: 'bed_bath',
      });

      expect(empty.data[0]).toMatchObject({
        totalOrders: 0,
        totalItemRevenue: 0,
        lateDeliveryRate: null,
      });

      const none = await categories.list({ page: 1, limit: 20, search: 'inexistente' });
      expect(none.data).toEqual([]);
      expect(none.pagination.totalItems).toBe(0);
    });
  });

  describe('vendedores', () => {
    it('calcula as métricas de cada vendedor no período, sem duplicar por avaliações', async () => {
      const result = await sellers.list({ page: 1, limit: 20, ...JANUARY_2018 });

      const s1 = result.data.find((seller) => seller.sellerId === 'S1');
      const s2 = result.data.find((seller) => seller.sellerId === 'S2');

      // S1 em janeiro: pedidos A (2 itens) e C. Receita 150 + 10.
      expect(s1).toMatchObject({
        totalOrders: 2,
        totalItems: 3,
        totalItemRevenue: 160,
        totalFreight: 16,
        eligibleDeliveredOrders: 1,
        lateDeliveredOrders: 0,
        lateDeliveryRate: 0,
        averageReviewScore: 5,
        reviewCount: 1,
      });

      // S2: pedidos B (2 avaliações, 1 item) e F. Receita 200 + 300, sem multiplicar.
      expect(s2).toMatchObject({
        totalOrders: 2,
        totalItems: 2,
        totalItemRevenue: 500,
        eligibleDeliveredOrders: 2,
        lateDeliveredOrders: 2,
        lateDeliveryRate: 100,
        averageReviewScore: 2,
        reviewCount: 2,
      });
    });

    it('ordena por receita nas duas direções', async () => {
      const desc = await sellers.list({
        page: 1,
        limit: 20,
        ...JANUARY_2018,
        sortBy: 'totalItemRevenue',
        sortOrder: 'desc',
      });
      const asc = await sellers.list({
        page: 1,
        limit: 20,
        ...JANUARY_2018,
        sortBy: 'totalItemRevenue',
        sortOrder: 'asc',
      });

      expect(desc.data.map((seller) => seller.sellerId)).toEqual(['S2', 'S1']);
      expect(asc.data.map((seller) => seller.sellerId)).toEqual(['S1', 'S2']);
    });

    it('ordena por taxa de atraso mantendo vendedores sem taxa (null) no fim', async () => {
      await pool.query(
        `INSERT INTO sellers (seller_id, city, state) VALUES ('S3', 'recife', 'PE')`,
      );

      const result = await sellers.list({
        page: 1,
        limit: 20,
        ...JANUARY_2018,
        sortBy: 'lateDeliveryRate',
        sortOrder: 'desc',
      });

      // S3 não vendeu nada: taxa nula, e nulo não é "0%", então vai para o fim.
      expect(result.data.map((seller) => seller.sellerId)).toEqual(['S2', 'S1', 'S3']);
      expect(result.data[2]?.lateDeliveryRate).toBeNull();
    });

    it('filtra por estado e informa o total do filtro', async () => {
      await pool.query(
        `INSERT INTO sellers (seller_id, city, state) VALUES ('S3', 'recife', 'PE')`,
      );

      const result = await sellers.list({ page: 1, limit: 20, state: 'PE' });

      expect(result.data.map((seller) => seller.sellerId)).toEqual(['S3']);
      expect(result.pagination.totalItems).toBe(1);
    });
  });

  describe('produtos', () => {
    beforeEach(async () => {
      await pool.query(
        `UPDATE products SET product_weight_g = 300, product_category_name = 'cama_mesa_banho' WHERE product_id = 'p2'`,
      );
      await pool.query(`UPDATE products SET product_weight_g = 500 WHERE product_id = 'p1'`);
      await pool.query(
        `INSERT INTO category_translation (product_category_name, product_category_name_english)
         VALUES ('cama_mesa_banho', 'bed_bath_table')`,
      );
    });

    it('ordena por peso nas duas direções', async () => {
      const asc = await products.list({ page: 1, limit: 20, sortBy: 'weightG', sortOrder: 'asc' });
      const desc = await products.list({
        page: 1,
        limit: 20,
        sortBy: 'weightG',
        sortOrder: 'desc',
      });

      expect(asc.data.map((product) => product.productId)).toEqual(['p2', 'p1']);
      expect(desc.data.map((product) => product.productId)).toEqual(['p1', 'p2']);
    });

    it('busca a categoria pelo nome original e pela tradução', async () => {
      const byOriginal = await products.list({ page: 1, limit: 20, category: 'cama_mesa' });
      const byTranslation = await products.list({ page: 1, limit: 20, category: 'bed_bath' });

      expect(byOriginal.pagination.totalItems).toBe(2);
      expect(byTranslation.pagination.totalItems).toBe(2);
      expect(byTranslation.data[0]?.categoryNameEnglish).toBe('bed_bath_table');
    });
  });
});
