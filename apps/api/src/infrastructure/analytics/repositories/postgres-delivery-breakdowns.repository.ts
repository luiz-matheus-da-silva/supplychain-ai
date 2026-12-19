import type { AnalyticsDateFilter } from '../../../application/analytics/models/analytics.types.js';
import type {
  DeliveryBreakdownDimension,
  DeliveryGroupRow,
} from '../../../application/analytics/models/delivery-breakdown.types.js';
import type { DeliveryBreakdownsRepository } from '../../../application/analytics/ports/delivery-breakdowns.repository.js';
import { pool } from '../../database/connection.js';
import { SqlParams } from '../../database/sql-params.js';

interface GroupRow {
  dimension: DeliveryBreakdownDimension;
  key: string;
  totalDeliveredOrders: number;
  lateDeliveredOrders: number;
}

/**
 * Recortes geográficos das entregas, em UMA consulta (um único acesso ao banco).
 *
 * Desempenho:
 * - `eligible_orders` é calculado uma vez e reaproveitado pelos dois recortes (o PostgreSQL
 *   materializa a CTE usada duas vezes). O filtro de período usa `>=` e `<` direto na coluna,
 *   sem `OR` com parâmetro nulo, para poder usar `orders_purchase_timestamp_idx`.
 * - Medido com EXPLAIN ANALYZE no dataset completo (99 mil pedidos): ~130 ms para um ano e
 *   ~270 ms para todo o histórico. Filtrar `order_items` com semi-join sobre os pedidos elegíveis
 *   não ganhou nada (143 ms contra 131 ms), então a consulta ficou sem ele.
 * - Só contagens saem do banco: no máximo 27 UFs e cerca de 700 rotas. Ordenar, cortar e calcular
 *   taxas é trabalho do código (regra pura), então não há ORDER BY/LIMIT nem pivot aqui.
 *
 * Definições (as mesmas do restante do projeto):
 * - Elegível: tem data real e estimada de entrega. Atrasado: real > estimada.
 * - Período: data de compra, início inclusivo e fim exclusivo, em UTC.
 * - UF do cliente ou do vendedor ausente deixa o pedido fora do recorte correspondente.
 * - Rota: um pedido com vendedores de UFs diferentes entra uma vez em cada rota (DISTINCT por
 *   pedido e UF do vendedor), sem multiplicar por itens.
 */
export class PostgresDeliveryBreakdownsRepository implements DeliveryBreakdownsRepository {
  async getDeliveryGroups(filters: AnalyticsDateFilter): Promise<DeliveryGroupRow[]> {
    const params = new SqlParams();
    const period: string[] = [];

    if (filters.from) {
      period.push(`AND o.order_purchase_timestamp >= ${params.add(filters.from)}`);
    }

    if (filters.to) {
      period.push(`AND o.order_purchase_timestamp < ${params.add(filters.to)}`);
    }

    const result = await pool.query<GroupRow>(
      `
      WITH eligible_orders AS (
        SELECT
          o.order_id,
          c.state AS customer_state,
          (o.order_delivered_customer_date > o.order_estimated_delivery_date) AS is_late
        FROM orders o
        INNER JOIN customers c ON c.customer_id = o.customer_id
        WHERE o.order_delivered_customer_date IS NOT NULL
          AND o.order_estimated_delivery_date IS NOT NULL
          AND c.state IS NOT NULL
          ${period.join('\n          ')}
      ),

      seller_states AS (
        -- Um pedido pode ter vários itens do mesmo vendedor; DISTINCT evita contar em dobro.
        SELECT DISTINCT oi.order_id, s.state AS seller_state
        FROM order_items oi
        INNER JOIN sellers s ON s.seller_id = oi.seller_id
        WHERE s.state IS NOT NULL
      )

      SELECT
        'customerState' AS dimension,
        customer_state AS key,
        COUNT(*)::int AS "totalDeliveredOrders",
        COUNT(*) FILTER (WHERE is_late)::int AS "lateDeliveredOrders"
      FROM eligible_orders
      GROUP BY customer_state

      UNION ALL

      SELECT
        'route' AS dimension,
        ss.seller_state || '→' || e.customer_state AS key,
        COUNT(*)::int,
        COUNT(*) FILTER (WHERE e.is_late)::int
      FROM eligible_orders e
      INNER JOIN seller_states ss ON ss.order_id = e.order_id
      GROUP BY ss.seller_state, e.customer_state
      `,
      params.values,
    );

    return result.rows.map((row) => ({
      dimension: row.dimension,
      key: row.key,
      // O driver pode devolver inteiros como string; converte explicitamente.
      totalDeliveredOrders: Number(row.totalDeliveredOrders),
      lateDeliveredOrders: Number(row.lateDeliveredOrders),
    }));
  }
}
