import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { pool } from '#src/infrastructure/database/connection.js';
import { PostgresDeliveryBreakdownsRepository } from '#src/infrastructure/analytics/repositories/postgres-delivery-breakdowns.repository.js';

import { prepareTestDatabase, resetTestDatabase } from '../../support/database/test-database.js';
import { JANUARY_2018 } from '../../support/database/metrics-scenario.js';
import { seedOrder } from '../../support/database/seed.js';

const databaseAvailable = await prepareTestDatabase();

/**
 * Cenário de recortes (todos em janeiro de 2018, salvo indicação):
 *
 * | pedido | cliente | vendedores (UF)          | entrega      | observação                       |
 * | ------ | ------- | ------------------------ | ------------ | -------------------------------- |
 * | O1     | AL      | V-SP (2 itens)           | atrasada     | 2 itens do mesmo vendedor        |
 * | O2     | AL      | V-SP e V-RJ              | no prazo     | entra nas duas rotas             |
 * | O3     | SP      | V-SP                     | no prazo     |                                  |
 * | O4     | sem UF  | V-SP                     | atrasada     | fora dos recortes                |
 * | O5     | AL      | V-SP                     | não entregue | não é elegível                   |
 * | O6     | AL      | V-SP                     | atrasada     | dezembro de 2017: fora do período |
 */
async function seedBreakdownScenario() {
  const delivered = { delivered: '2018-01-10 10:00:00', purchase: '2018-01-02 10:00:00' };
  const onTime = { ...delivered, estimated: '2018-01-20 00:00:00' };
  const late = { ...delivered, estimated: '2018-01-05 00:00:00' };
  const item = (sellerId: string, sellerState: string) => ({
    sellerId,
    sellerState,
    price: 10,
    freight: 1,
  });

  await seedOrder(pool, {
    id: 'O1',
    customerState: 'AL',
    ...late,
    items: [item('V-SP', 'SP'), item('V-SP', 'SP')],
  });
  await seedOrder(pool, {
    id: 'O2',
    customerState: 'AL',
    ...onTime,
    items: [item('V-SP', 'SP'), item('V-RJ', 'RJ')],
  });
  await seedOrder(pool, { id: 'O3', customerState: 'SP', ...onTime, items: [item('V-SP', 'SP')] });
  await seedOrder(pool, { id: 'O4', customerState: null, ...late, items: [item('V-SP', 'SP')] });
  await seedOrder(pool, {
    id: 'O5',
    customerState: 'AL',
    status: 'shipped',
    purchase: '2018-01-03 10:00:00',
    delivered: null,
    estimated: '2018-02-01 00:00:00',
    items: [item('V-SP', 'SP')],
  });
  await seedOrder(pool, {
    id: 'O6',
    customerState: 'AL',
    purchase: '2017-12-20 10:00:00',
    delivered: '2017-12-30 10:00:00',
    estimated: '2017-12-25 00:00:00',
    items: [item('V-SP', 'SP')],
  });
}

const sorted = <T extends { key: string }>(rows: T[]) =>
  [...rows].sort((a, b) => a.key.localeCompare(b.key));

describe.skipIf(!databaseAvailable)('recortes geográficos de entrega (PostgreSQL)', () => {
  const repository = new PostgresDeliveryBreakdownsRepository();

  beforeEach(async () => {
    await resetTestDatabase(pool);
    await seedBreakdownScenario();
  });

  afterAll(async () => {
    await pool.end();
  });

  it('agrupa por UF do cliente e por rota, sem multiplicar pedidos por itens', async () => {
    const rows = await repository.getDeliveryGroups(JANUARY_2018);

    expect(sorted(rows.filter((row) => row.dimension === 'customerState'))).toEqual([
      { dimension: 'customerState', key: 'AL', totalDeliveredOrders: 2, lateDeliveredOrders: 1 },
      { dimension: 'customerState', key: 'SP', totalDeliveredOrders: 1, lateDeliveredOrders: 0 },
    ]);

    // O1 tem 2 itens do mesmo vendedor: conta 1 vez. O2 tem 2 vendedores: conta nas duas rotas.
    expect(sorted(rows.filter((row) => row.dimension === 'route'))).toEqual([
      { dimension: 'route', key: 'RJ→AL', totalDeliveredOrders: 1, lateDeliveredOrders: 0 },
      { dimension: 'route', key: 'SP→AL', totalDeliveredOrders: 2, lateDeliveredOrders: 1 },
      { dimension: 'route', key: 'SP→SP', totalDeliveredOrders: 1, lateDeliveredOrders: 0 },
    ]);
  });

  it('deixa de fora pedido sem UF do cliente, não entregue e fora do período', async () => {
    const rows = await repository.getDeliveryGroups(JANUARY_2018);
    const total = rows
      .filter((row) => row.dimension === 'customerState')
      .reduce((sum, row) => sum + row.totalDeliveredOrders, 0);

    expect(total).toBe(3); // só O1, O2 e O3
  });

  it('inclui o período inteiro quando não há filtro (O6 de dezembro entra)', async () => {
    const rows = await repository.getDeliveryGroups({});
    const al = rows.find((row) => row.dimension === 'customerState' && row.key === 'AL');

    expect(al).toMatchObject({ totalDeliveredOrders: 3, lateDeliveredOrders: 2 });
  });

  it('respeita a borda do período: início inclusivo e fim exclusivo', async () => {
    const rows = await repository.getDeliveryGroups({
      from: new Date('2018-01-02T10:00:00.000Z'),
      to: new Date('2018-01-02T10:00:00.001Z'),
    });

    // Os pedidos O1, O2, O3 e O4 foram comprados exatamente em 2018-01-02 10:00.
    expect(rows.find((row) => row.key === 'AL')).toMatchObject({ totalDeliveredOrders: 2 });
    expect(
      await repository.getDeliveryGroups({
        from: new Date('2018-01-02T10:00:00.001Z'),
        to: new Date('2018-01-03T00:00:00.000Z'),
      }),
    ).toEqual([]);
  });

  it('devolve lista vazia quando não há pedidos elegíveis', async () => {
    const rows = await repository.getDeliveryGroups({
      from: new Date('2030-01-01T00:00:00.000Z'),
      to: new Date('2030-02-01T00:00:00.000Z'),
    });

    expect(rows).toEqual([]);
  });
});
