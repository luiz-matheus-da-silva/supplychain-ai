import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import type { DemandPeriods } from '#src/application/demand/models/demand.types.js';
import { PostgresCategoriesRepository } from '#src/infrastructure/categories/repositories/postgres-categories.repository.js';
import { pool } from '#src/infrastructure/database/connection.js';
import { PostgresDemandInsightsRepository } from '#src/infrastructure/demand/repositories/postgres-demand-insights.repository.js';

import { prepareTestDatabase, resetTestDatabase } from '../../support/database/test-database.js';
import { seedOrder } from '../../support/database/seed.js';

const databaseAvailable = await prepareTestDatabase();

const utc = (day: string) => new Date(`${day}T00:00:00.000Z`);

/** Janeiro de 2018 (atual) contra janeiro de 2017 (comparação). `to` é exclusivo. */
const JANUARY_AGAINST_JANUARY: DemandPeriods = {
  current: { from: utc('2018-01-01'), to: utc('2018-02-01') },
  comparison: { from: utc('2017-01-01'), to: utc('2017-02-01') },
};

/** Janeiro e fevereiro de 2018 contra janeiro de 2017. */
const TWO_MONTHS: DemandPeriods = {
  current: { from: utc('2018-01-01'), to: utc('2018-03-01') },
  comparison: JANUARY_AGAINST_JANUARY.comparison,
};

const item = (productId: string, category: string | null, price: number) => ({
  productId,
  category,
  price,
  freight: 1,
});

/**
 * Cenário. As categorias são A, B e C; "sem" é um produto sem categoria.
 *
 * | pedido | compra           | status   | itens                  | observação                                  |
 * | ------ | ---------------- | -------- | ---------------------- | ------------------------------------------- |
 * | C1     | 2018-01-02 10:00 | delivered| A 10, A 20             | 2 itens da mesma categoria: 1 pedido        |
 * | C2     | 2018-01-02 15:00 | delivered| A 5, B 7               | 2 categorias: conta uma vez em cada         |
 * | C3     | 2018-01-31 23:00 | delivered| B 100                  | colado no fim do período, ainda dentro      |
 * | C4     | 2018-02-01 00:00 | delivered| A 999                  | no limite exclusivo: fora de janeiro        |
 * | C5     | 2018-02-10 10:00 | delivered| C 40                   | só aparece quando o período inclui fevereiro|
 * | P1     | 2017-01-05 10:00 | delivered| A 10                   |                                             |
 * | P2     | 2017-01-05 11:00 | delivered| B 20, sem categoria 4  |                                             |
 * | P3     | 2017-01-20 10:00 | canceled | A 50                   | todos os status contam                      |
 * | P4     | 2017-01-10 10:00 | delivered| (sem itens)            | não é demanda nem dia ativo                 |
 * | X1     | 2017-12-31 23:00 | delivered| A 1                    | fora dos dois períodos                      |
 */
async function seedScenario() {
  const delivered = { delivered: null, estimated: null };

  await seedOrder(pool, {
    id: 'C1',
    purchase: '2018-01-02 10:00:00',
    ...delivered,
    items: [item('pA', 'A', 10), item('pA', 'A', 20)],
  });
  await seedOrder(pool, {
    id: 'C2',
    purchase: '2018-01-02 15:00:00',
    ...delivered,
    items: [item('pA', 'A', 5), item('pB', 'B', 7)],
  });
  await seedOrder(pool, {
    id: 'C3',
    purchase: '2018-01-31 23:00:00',
    ...delivered,
    items: [item('pB', 'B', 100)],
  });
  await seedOrder(pool, {
    id: 'C4',
    purchase: '2018-02-01 00:00:00',
    ...delivered,
    items: [item('pA', 'A', 999)],
  });
  await seedOrder(pool, {
    id: 'C5',
    purchase: '2018-02-10 10:00:00',
    ...delivered,
    items: [item('pC', 'C', 40)],
  });
  await seedOrder(pool, {
    id: 'P1',
    purchase: '2017-01-05 10:00:00',
    ...delivered,
    items: [item('pA', 'A', 10)],
  });
  await seedOrder(pool, {
    id: 'P2',
    purchase: '2017-01-05 11:00:00',
    ...delivered,
    items: [item('pB', 'B', 20), item('pSem', null, 4)],
  });
  await seedOrder(pool, {
    id: 'P3',
    purchase: '2017-01-20 10:00:00',
    status: 'canceled',
    ...delivered,
    items: [item('pA', 'A', 50)],
  });
  await seedOrder(pool, { id: 'P4', purchase: '2017-01-10 10:00:00', ...delivered, items: [] });
  await seedOrder(pool, {
    id: 'X1',
    purchase: '2017-12-31 23:00:00',
    ...delivered,
    items: [item('pA', 'A', 1)],
  });
}

describe.skipIf(!databaseAvailable)('demanda histórica (PostgreSQL)', () => {
  const repository = new PostgresDemandInsightsRepository();

  beforeEach(async () => {
    await resetTestDatabase(pool);
    await seedScenario();
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('getMonthRows', () => {
    it('soma pedidos, itens e receita por período, contando o pedido uma vez e todos os status', async () => {
      const rows = await repository.getMonthRows({ periods: JANUARY_AGAINST_JANUARY });

      // Ordem: por período (comparison antes de current, alfabética) e por mês.
      expect(rows).toEqual([
        // P1, P2 e P3 (cancelado conta). P4 não tem itens e X1 está fora do período.
        { period: 'comparison', month: '2017-01', orders: 3, items: 4, revenue: 84, activeDays: 2 },
        // C1, C2 e C3 (C4 está no limite exclusivo e fica de fora): 2 + 2 + 1 itens.
        { period: 'current', month: '2018-01', orders: 3, items: 5, revenue: 142, activeDays: 2 },
      ]);
    });

    it('o fim do período é exclusivo e o pedido das 23h do último dia entra', async () => {
      const rows = await repository.getMonthRows({ periods: JANUARY_AGAINST_JANUARY });
      const current = rows.find((row) => row.period === 'current');

      // C3 (31/01 às 23h) está dentro; C4 (01/02 às 00h) está fora.
      expect(current?.items).toBe(5);
      expect(rows.map((row) => row.month)).not.toContain('2018-02');
    });

    it('devolve um mês por linha quando o período atravessa meses, em ordem', async () => {
      const rows = await repository.getMonthRows({ periods: TWO_MONTHS });

      expect(rows.map((row) => [row.period, row.month])).toEqual([
        ['comparison', '2017-01'],
        ['current', '2018-01'],
        ['current', '2018-02'],
      ]);
      // Fevereiro: C4 (A 999) e C5 (C 40).
      expect(rows[2]).toMatchObject({ orders: 2, items: 2, revenue: 1039 });
    });

    it('com categoria, conta só os itens dela, e um pedido de duas categorias conta nas duas', async () => {
      const a = await repository.getMonthRows({ periods: JANUARY_AGAINST_JANUARY, category: 'A' });
      const b = await repository.getMonthRows({ periods: JANUARY_AGAINST_JANUARY, category: 'B' });

      // A, janeiro de 2018: C1 (2 itens) e C2 (1 item de A) = 2 pedidos, 3 itens, 35.
      expect(a[1]).toMatchObject({ period: 'current', orders: 2, items: 3, revenue: 35 });
      // A, janeiro de 2017: P1 e P3 (cancelado).
      expect(a[0]).toMatchObject({ period: 'comparison', orders: 2, items: 2, revenue: 60 });
      // B, janeiro de 2018: C2 (a MESMA compra que também está em A) e C3.
      expect(b[1]).toMatchObject({ orders: 2, items: 2, revenue: 107 });
    });

    it('com categoria, a cobertura continua sendo a do dataset todo, e mês sem a categoria tem zeros', async () => {
      // A categoria C só vende em fevereiro: em janeiro não há demanda dela, mas há dias com dados.
      const rows = await repository.getMonthRows({ periods: TWO_MONTHS, category: 'C' });
      const january = rows.find((row) => row.month === '2018-01');

      expect(january).toEqual({
        period: 'current',
        month: '2018-01',
        orders: 0,
        items: 0,
        revenue: 0,
        activeDays: 2,
      });
    });
  });

  describe('getCategoryRows', () => {
    it('conta itens por categoria nos dois períodos em uma só consulta', async () => {
      const rows = await repository.getCategoryRows(JANUARY_AGAINST_JANUARY);
      const byCategory = Object.fromEntries(rows.map((row) => [String(row.category), row]));

      expect(byCategory['A']).toMatchObject({ currentItems: 3, comparisonItems: 2 });
      expect(byCategory['B']).toMatchObject({ currentItems: 2, comparisonItems: 1 });
      // C só vende em fevereiro: não aparece em janeiro.
      expect(byCategory['C']).toBeUndefined();
    });

    it('agrega os produtos sem categoria numa linha de categoria nula', async () => {
      const rows = await repository.getCategoryRows(JANUARY_AGAINST_JANUARY);
      const uncategorized = rows.find((row) => row.category === null);

      expect(uncategorized).toMatchObject({ currentItems: 0, comparisonItems: 1 });
    });

    it('traz a tradução da categoria quando existe', async () => {
      await pool.query(
        `INSERT INTO category_translation (product_category_name, product_category_name_english)
         VALUES ('A', 'category_a')`,
      );

      const rows = await repository.getCategoryRows(JANUARY_AGAINST_JANUARY);

      expect(rows.find((row) => row.category === 'A')?.categoryEnglish).toBe('category_a');
      expect(rows.find((row) => row.category === 'B')?.categoryEnglish).toBeNull();
    });

    it('bate com a listagem de categorias do mesmo período (mesma definição de demanda)', async () => {
      const listing = await new PostgresCategoriesRepository().list({
        page: 1,
        limit: 50,
        from: JANUARY_AGAINST_JANUARY.current.from,
        to: JANUARY_AGAINST_JANUARY.current.to,
      });
      const rows = await repository.getCategoryRows(JANUARY_AGAINST_JANUARY);

      for (const category of listing.data) {
        const row = rows.find((candidate) => candidate.category === category.categoryName);
        // A listagem inclui categorias sem itens no período (zero); a consulta da análise não.
        expect(row?.currentItems ?? 0, category.categoryName).toBe(category.totalItems);
      }
    });
  });

  describe('categoryExists', () => {
    it('reconhece categoria existente e recusa a que não existe', async () => {
      expect(await repository.categoryExists('A')).toBe(true);
      expect(await repository.categoryExists('inexistente')).toBe(false);
    });
  });
});
