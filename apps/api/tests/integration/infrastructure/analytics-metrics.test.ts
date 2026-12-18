import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { pool } from '#src/infrastructure/database/connection.js';
import { PostgresAnalyticsRepository } from '#src/infrastructure/analytics/repositories/postgres-analytics.repository.js';

import { prepareTestDatabase, resetTestDatabase } from '../../support/database/test-database.js';
import { JANUARY_2018, seedMetricsScenario } from '../../support/database/metrics-scenario.js';

const databaseAvailable = await prepareTestDatabase();

/**
 * Valida as DEFINIÇÕES OFICIAIS das métricas contra um banco PostgreSQL de verdade, com
 * um cenário pequeno e conferível de cabeça (ver metrics-scenario.ts).
 *
 * Por que banco real e não mock: o risco aqui são os JOINs e filtros do SQL, e um mock
 * não executa SQL.
 */
describe.skipIf(!databaseAvailable)('métricas analíticas (PostgreSQL)', () => {
  const repository = new PostgresAnalyticsRepository();

  beforeAll(async () => {
    await resetTestDatabase(pool);
  });

  beforeEach(async () => {
    await resetTestDatabase(pool);
    await seedMetricsScenario(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('resumo do dashboard', () => {
    it('conta pedidos distintos, sem multiplicar por itens ou avaliações', async () => {
      const summary = await repository.getDashboardSummary(JANUARY_2018);

      // A, B, C e F. E (31/12 23:00) e D (março) ficam de fora.
      expect(summary.totalOrders).toBe(4);
    });

    it('soma receita de itens e frete uma única vez por item', async () => {
      const summary = await repository.getDashboardSummary(JANUARY_2018);

      // 150 (A, dois itens) + 200 (B, duas avaliações) + 10 (C) + 300 (F).
      // Se o JOIN multiplicasse por avaliações, B valeria 400.
      expect(summary.totalItemRevenue).toBe(660);
      expect(summary.totalFreight).toBe(66);
    });

    it('calcula o ticket médio como receita de itens / pedidos', async () => {
      const summary = await repository.getDashboardSummary(JANUARY_2018);

      expect(summary.averageOrderValue).toBe(165);
    });

    it('calcula a taxa de atraso só entre os pedidos entregues com as duas datas', async () => {
      const summary = await repository.getDashboardSummary(JANUARY_2018);

      // Elegíveis: A, B, F (C não foi entregue). Atrasados: B e F. 2/3 = 66,67%.
      expect(summary.lateDeliveredOrders).toBe(2);
      expect(summary.lateDeliveryRate).toBe(66.67);
    });

    it('calcula a nota média sobre as avaliações do período', async () => {
      const summary = await repository.getDashboardSummary(JANUARY_2018);

      // Notas 5 (A), 1 e 3 (B): média 3.
      expect(summary.averageReviewScore).toBe(3);
    });

    it('sem filtro de período considera todo o histórico', async () => {
      const summary = await repository.getDashboardSummary({});

      expect(summary.totalOrders).toBe(6);
      expect(summary.totalItemRevenue).toBe(1661);
    });

    it('devolve zeros e nota nula quando o período não tem pedidos', async () => {
      const summary = await repository.getDashboardSummary({
        from: new Date('2020-01-01T00:00:00.000Z'),
        to: new Date('2020-02-01T00:00:00.000Z'),
      });

      expect(summary).toEqual({
        totalOrders: 0,
        totalItemRevenue: 0,
        totalFreight: 0,
        averageOrderValue: 0,
        lateDeliveredOrders: 0,
        lateDeliveryRate: 0,
        averageReviewScore: null,
      });
    });
  });

  describe('métricas de entrega', () => {
    it('separa entregues no prazo, atrasados e ignora o não entregue', async () => {
      const metrics = await repository.getDeliveryMetrics(JANUARY_2018);

      expect(metrics).toMatchObject({
        totalDeliveredOrders: 3,
        onTimeDeliveredOrders: 1,
        lateDeliveredOrders: 2,
        lateDeliveryRate: 66.67,
      });
    });

    it('calcula o tempo médio de entrega em dias (compra até entrega ao cliente)', async () => {
      const metrics = await repository.getDeliveryMetrics(JANUARY_2018);

      // A: 10 dias. B: 20 dias. F: 10 dias. Média = 13,33.
      expect(metrics.averageDeliveryDays).toBe(13.33);
    });

    it('entregue no prazo + atrasado = total entregue', async () => {
      const metrics = await repository.getDeliveryMetrics({});

      expect(metrics.onTimeDeliveredOrders + metrics.lateDeliveredOrders).toBe(
        metrics.totalDeliveredOrders,
      );
    });

    it('ignora entrega anterior à compra (dado inconsistente) no tempo médio', async () => {
      await pool.query(
        `UPDATE orders SET order_delivered_customer_date = '2017-01-01 00:00:00' WHERE order_id = 'A'`,
      );

      const metrics = await repository.getDeliveryMetrics(JANUARY_2018);

      // A sai do cálculo do tempo médio: (20 + 10) / 2 = 15.
      expect(metrics.averageDeliveryDays).toBe(15);
    });

    it('devolve tempo médio nulo (e não zero) quando nada foi entregue', async () => {
      const metrics = await repository.getDeliveryMetrics({
        from: new Date('2020-01-01T00:00:00.000Z'),
        to: new Date('2020-02-01T00:00:00.000Z'),
      });

      expect(metrics).toEqual({
        totalDeliveredOrders: 0,
        onTimeDeliveredOrders: 0,
        lateDeliveredOrders: 0,
        lateDeliveryRate: 0,
        averageDeliveryDays: null,
      });
    });
  });

  describe('limites do período', () => {
    it('inclui o último dia inteiro e exclui o instante seguinte ao fim', async () => {
      // F foi comprado em 31/01 às 23:00: dentro. E em 31/12 às 23:00: fora.
      const january = await repository.getDashboardSummary(JANUARY_2018);
      expect(january.totalOrders).toBe(4);

      const december31 = await repository.getDashboardSummary({
        from: new Date('2017-12-31T00:00:00.000Z'),
        to: new Date('2018-01-01T00:00:00.000Z'),
      });
      expect(december31.totalOrders).toBe(1);
    });
  });
});
