import type {
  SellerInsightsFilters,
  SellerOrderReviewRow,
  SellerPeerRow,
} from '../../../application/sellers/models/seller-insights.types.js';
import type { SellerInsightsRepository } from '../../../application/sellers/ports/seller-insights.repository.js';
import { pool } from '../../database/connection.js';
import { SqlParams } from '../../database/sql-params.js';

interface PeerQueryRow {
  sellerId: string;
  eligibleDeliveredOrders: number;
  lateDeliveredOrders: number;
  reviewCount: number;
  scoreSum: number;
}

interface OrderQueryRow {
  orderId: string;
  purchasedAt: Date;
  eligible: boolean;
  late: boolean;
  score: number | null;
}

/** Período sobre a data de compra: início inclusivo, fim exclusivo, sem `OR` com parâmetro nulo. */
function periodConditions(filters: SellerInsightsFilters, params: SqlParams): string {
  const conditions: string[] = [];

  if (filters.from) {
    conditions.push(`AND o.order_purchase_timestamp >= ${params.add(filters.from)}`);
  }

  if (filters.to) {
    conditions.push(`AND o.order_purchase_timestamp < ${params.add(filters.to)}`);
  }

  return conditions.join('\n          ');
}

/**
 * Roda a consulta com o JIT do PostgreSQL desligado, só nesta transação.
 *
 * O planejador superestima o join da base de pares (cerca de 32 milhões de linhas estimadas,
 * contra 100 mil reais) e passa a compilar a consulta com JIT. Medido no histórico completo:
 * 717 ms com JIT e 250 ms sem. `SET LOCAL` vale só até o COMMIT, então não afeta outras consultas
 * da conexão devolvida ao pool.
 */
async function queryWithoutJit<Row extends object>(
  sql: string,
  values: unknown[],
): Promise<{ rows: Row[] }> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL jit = off');
    const result = await client.query<Row>(sql, values);
    await client.query('COMMIT');

    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Consultas do Seller Intelligence que alimentam a regra `seller-insights`.
 *
 * Definições (as mesmas da listagem de vendedores, para os números baterem):
 * - Um pedido conta uma vez por vendedor (DISTINCT), mesmo com vários itens dele.
 * - Elegível: tem data real e estimada de entrega. Atrasado: real > estimada.
 * - A avaliação pertence ao PEDIDO: em pedido com vários vendedores, a mesma avaliação conta
 *   para cada um. `reviewCount` usa o mesmo critério de `seller_review_metrics` da listagem.
 *
 * Desempenho (medido com EXPLAIN ANALYZE no dataset completo, 99 mil pedidos):
 * - Pares: ~250 ms no histórico inteiro (sem JIT, ver `queryWithoutJit`); as avaliações são somadas por pedido ANTES de ligar ao vendedor, então o join não
 *   multiplica linhas, e só sai uma linha por vendedor (cerca de 3 mil), com contagens.
 * - Vendedor: ~43 ms; filtra `order_items` pelo índice de `seller_id` e devolve só os pedidos dele
 *   (poucos milhares no maior caso). Distribuição, prazo × nota e trimestres saem do código.
 */
export class PostgresSellerInsightsRepository implements SellerInsightsRepository {
  async getPeerRows(filters: SellerInsightsFilters): Promise<SellerPeerRow[]> {
    const params = new SqlParams();
    const period = periodConditions(filters, params);

    const sql = `
      WITH seller_orders AS (
        SELECT DISTINCT
          oi.seller_id,
          o.order_id,
          o.order_delivered_customer_date AS delivered_at,
          o.order_estimated_delivery_date AS estimated_at
        FROM order_items oi
        INNER JOIN orders o ON o.order_id = oi.order_id
        WHERE 1 = 1
          ${period}
      ),

      order_reviews AS (
        SELECT order_id, COUNT(*) AS review_count, SUM(score) AS score_sum
        FROM reviews
        GROUP BY order_id
      )

      SELECT
        so.seller_id AS "sellerId",
        COUNT(*) FILTER (
          WHERE so.delivered_at IS NOT NULL AND so.estimated_at IS NOT NULL
        )::int AS "eligibleDeliveredOrders",
        COUNT(*) FILTER (
          WHERE so.delivered_at IS NOT NULL
            AND so.estimated_at IS NOT NULL
            AND so.delivered_at > so.estimated_at
        )::int AS "lateDeliveredOrders",
        COALESCE(SUM(orv.review_count), 0)::int AS "reviewCount",
        COALESCE(SUM(orv.score_sum), 0)::int AS "scoreSum"
      FROM seller_orders so
      LEFT JOIN order_reviews orv ON orv.order_id = so.order_id
      GROUP BY so.seller_id
      `;

    const result = await queryWithoutJit<PeerQueryRow>(sql, params.values);

    return result.rows.map((row) => ({
      sellerId: row.sellerId,
      // O driver pode devolver inteiros como string; converte explicitamente.
      eligibleDeliveredOrders: Number(row.eligibleDeliveredOrders),
      lateDeliveredOrders: Number(row.lateDeliveredOrders),
      reviewCount: Number(row.reviewCount),
      scoreSum: Number(row.scoreSum),
    }));
  }

  async getSellerOrderRows(
    sellerId: string,
    filters: SellerInsightsFilters,
  ): Promise<SellerOrderReviewRow[]> {
    const params = new SqlParams();
    const sellerPlaceholder = params.add(sellerId);
    const period = periodConditions(filters, params);

    const result = await pool.query<OrderQueryRow>(
      `
      SELECT
        o.order_id AS "orderId",
        o.order_purchase_timestamp AS "purchasedAt",
        (o.order_delivered_customer_date IS NOT NULL
          AND o.order_estimated_delivery_date IS NOT NULL) AS eligible,
        COALESCE(o.order_delivered_customer_date > o.order_estimated_delivery_date, false) AS late,
        r.score AS score
      FROM (
        SELECT DISTINCT order_id FROM order_items WHERE seller_id = ${sellerPlaceholder}
      ) so
      INNER JOIN orders o ON o.order_id = so.order_id
      LEFT JOIN reviews r ON r.order_id = o.order_id
      WHERE o.order_purchase_timestamp IS NOT NULL
        ${period}
      ORDER BY o.order_purchase_timestamp, o.order_id, r.score
      `,
      params.values,
    );

    return result.rows.map((row) => ({
      orderId: row.orderId,
      purchasedAt: new Date(row.purchasedAt),
      eligible: row.eligible,
      late: row.late,
      score: row.score === null ? null : Number(row.score),
    }));
  }
}
