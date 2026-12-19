import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { pool } from '#src/infrastructure/database/connection.js';
import { PostgresSellerInsightsRepository } from '#src/infrastructure/sellers/repositories/postgres-seller-insights.repository.js';
import { PostgresSellersRepository } from '#src/infrastructure/sellers/repositories/postgres-sellers.repository.js';

import { prepareTestDatabase, resetTestDatabase } from '../../support/database/test-database.js';
import { JANUARY_2018 } from '../../support/database/metrics-scenario.js';
import { seedOrder } from '../../support/database/seed.js';

const databaseAvailable = await prepareTestDatabase();

/**
 * Cenário (janeiro de 2018, salvo indicação). V1 é o vendedor analisado.
 *
 * | pedido | vendedores | entrega      | avaliações | observação                          |
 * | ------ | ---------- | ------------ | ---------- | ----------------------------------- |
 * | A1     | V1 (2 itens) | atrasada   | 1 e 2      | 2 itens do mesmo vendedor, 2 avaliações |
 * | A2     | V1         | no prazo     | 5          |                                     |
 * | A3     | V1         | não entregue | 3          | não é elegível, mas tem avaliação   |
 * | A4     | V1         | atrasada     | 5          | dezembro de 2017: fora do período   |
 * | A5     | V1 e V2    | no prazo     | 4          | a avaliação conta para os dois      |
 */
async function seedScenario() {
  const item = (sellerId: string) => ({ sellerId, price: 10, freight: 1 });
  const onTime = {
    purchase: '2018-01-02 10:00:00',
    delivered: '2018-01-10 10:00:00',
    estimated: '2018-01-20 00:00:00',
  };
  const late = { ...onTime, estimated: '2018-01-05 00:00:00' };

  await seedOrder(pool, {
    id: 'A1',
    ...late,
    items: [item('V1'), item('V1')],
    reviewScores: [1, 2],
  });
  await seedOrder(pool, { id: 'A2', ...onTime, items: [item('V1')], reviewScores: [5] });
  await seedOrder(pool, {
    id: 'A3',
    status: 'shipped',
    purchase: '2018-01-03 10:00:00',
    delivered: null,
    estimated: '2018-02-01 00:00:00',
    items: [item('V1')],
    reviewScores: [3],
  });
  await seedOrder(pool, {
    id: 'A4',
    purchase: '2017-12-20 10:00:00',
    delivered: '2017-12-30 10:00:00',
    estimated: '2017-12-25 00:00:00',
    items: [item('V1')],
    reviewScores: [5],
  });
  await seedOrder(pool, {
    id: 'A5',
    ...onTime,
    items: [item('V1'), item('V2')],
    reviewScores: [4],
  });
}

describe.skipIf(!databaseAvailable)('insights de vendedor (PostgreSQL)', () => {
  const repository = new PostgresSellerInsightsRepository();

  beforeEach(async () => {
    await resetTestDatabase(pool);
    await seedScenario();
  });

  afterAll(async () => {
    await pool.end();
  });

  it('devolve uma linha por vendedor, com contagens e soma de notas, sem multiplicar por itens', async () => {
    const rows = await repository.getPeerRows(JANUARY_2018);
    const byId = Object.fromEntries(rows.map((row) => [row.sellerId, row]));

    // V1: A1, A2, A3 e A5. Elegíveis: A1, A2, A5. Atrasado: A1. Avaliações: 2 + 1 + 1 + 1.
    expect(byId['V1']).toEqual({
      sellerId: 'V1',
      eligibleDeliveredOrders: 3,
      lateDeliveredOrders: 1,
      reviewCount: 5,
      scoreSum: 15,
    });
    // V2 só aparece em A5; a avaliação do pedido conta para os dois vendedores.
    expect(byId['V2']).toEqual({
      sellerId: 'V2',
      eligibleDeliveredOrders: 1,
      lateDeliveredOrders: 0,
      reviewCount: 1,
      scoreSum: 4,
    });
  });

  it('bate com a listagem de vendedores (mesmo reviewCount, mesma nota e mesma taxa)', async () => {
    const [peer] = (await repository.getPeerRows(JANUARY_2018)).filter(
      (row) => row.sellerId === 'V1',
    );
    const { data } = await new PostgresSellersRepository().list({
      page: 1,
      limit: 1,
      sellerId: 'V1',
      ...JANUARY_2018,
    });

    expect(peer?.reviewCount).toBe(data[0]?.reviewCount);
    expect(peer ? peer.scoreSum / peer.reviewCount : null).toBeCloseTo(
      data[0]?.averageReviewScore ?? 0,
      2,
    );
    expect(peer?.lateDeliveredOrders).toBe(data[0]?.lateDeliveredOrders);
    expect(peer?.eligibleDeliveredOrders).toBe(data[0]?.eligibleDeliveredOrders);
  });

  it('devolve um par (pedido, avaliação) por linha, só do vendedor e só do período', async () => {
    const rows = await repository.getSellerOrderRows('V1', JANUARY_2018);

    expect(rows.map((row) => [row.orderId, row.score, row.eligible, row.late])).toEqual([
      ['A1', 1, true, true],
      ['A1', 2, true, true],
      ['A2', 5, true, false],
      ['A5', 4, true, false],
      ['A3', 3, false, false],
    ]);
    expect(rows[0]?.purchasedAt).toBeInstanceOf(Date);
  });

  it('pedido sem avaliação aparece uma vez, com nota nula', async () => {
    await seedOrder(pool, {
      id: 'A6',
      purchase: '2018-01-15 10:00:00',
      delivered: '2018-01-20 10:00:00',
      estimated: '2018-01-25 00:00:00',
      items: [{ sellerId: 'V1', price: 10, freight: 1 }],
    });

    const rows = await repository.getSellerOrderRows('V1', JANUARY_2018);

    expect(rows.filter((row) => row.orderId === 'A6')).toEqual([
      expect.objectContaining({ orderId: 'A6', score: null, eligible: true, late: false }),
    ]);
  });

  it('inclui o período inteiro quando não há filtro e vendedor inexistente volta vazio', async () => {
    const all = await repository.getSellerOrderRows('V1', {});

    expect(all.some((row) => row.orderId === 'A4')).toBe(true);
    expect(await repository.getSellerOrderRows('NAO-EXISTE', {})).toEqual([]);
  });

  it('respeita a borda do período: início inclusivo e fim exclusivo', async () => {
    const included = await repository.getSellerOrderRows('V1', {
      from: new Date('2018-01-02T10:00:00.000Z'),
      to: new Date('2018-01-02T10:00:00.001Z'),
    });
    const excluded = await repository.getSellerOrderRows('V1', {
      from: new Date('2018-01-02T10:00:00.001Z'),
      to: new Date('2018-01-03T00:00:00.000Z'),
    });

    expect(new Set(included.map((row) => row.orderId))).toEqual(new Set(['A1', 'A2', 'A5']));
    expect(excluded).toEqual([]);
  });
});
