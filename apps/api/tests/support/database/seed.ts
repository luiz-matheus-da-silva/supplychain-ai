import type { Pool } from 'pg';

/**
 * Construtores de cenário para os testes de banco.
 *
 * Cada pedido é descrito só pelo que importa para o teste; o resto (cliente, produto,
 * vendedor) é criado automaticamente para satisfazer as chaves estrangeiras.
 */
export interface SeedItem {
  sellerId?: string;
  /** UF do vendedor (padrão SP). Vale só na primeira vez que o vendedor aparece. */
  sellerState?: string;
  productId?: string;
  /**
   * Categoria do produto (padrão "cama_mesa_banho"; `null` = produto sem categoria). Vale só na
   * primeira vez que o produto aparece.
   */
  category?: string | null;
  price: number;
  freight: number;
}

export interface SeedOrder {
  id: string;
  status?: string;
  /** UF do cliente (padrão SP). */
  customerState?: string | null;
  purchase: string;
  delivered?: string | null;
  estimated?: string | null;
  items?: SeedItem[];
  /** Notas das avaliações do pedido (uma entrada por avaliação). */
  reviewScores?: number[];
}

export async function seedOrder(pool: Pool, order: SeedOrder): Promise<void> {
  const customerId = `customer-${order.id}`;

  await pool.query(
    `INSERT INTO customers (customer_id, customer_unique_id, city, state)
     VALUES ($1, $1, 'sao paulo', $2) ON CONFLICT DO NOTHING`,
    [customerId, order.customerState === undefined ? 'SP' : order.customerState],
  );

  await pool.query(
    `INSERT INTO orders (order_id, customer_id, order_status, order_purchase_timestamp,
                         order_delivered_customer_date, order_estimated_delivery_date)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [
      order.id,
      customerId,
      order.status ?? 'delivered',
      order.purchase,
      order.delivered ?? null,
      order.estimated ?? null,
    ],
  );

  let itemNumber = 0;

  for (const item of order.items ?? []) {
    itemNumber++;
    const sellerId = item.sellerId ?? 'seller-1';
    const productId = item.productId ?? 'product-1';

    await pool.query(
      `INSERT INTO sellers (seller_id, city, state) VALUES ($1, 'campinas', $2)
       ON CONFLICT DO NOTHING`,
      [sellerId, item.sellerState ?? 'SP'],
    );
    await pool.query(
      `INSERT INTO products (product_id, product_category_name) VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [productId, item.category === undefined ? 'cama_mesa_banho' : item.category],
    );
    await pool.query(
      `INSERT INTO order_items (order_id, order_item_id, product_id, seller_id, price, freight_value)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [order.id, itemNumber, productId, sellerId, item.price, item.freight],
    );
  }

  let reviewNumber = 0;

  for (const score of order.reviewScores ?? []) {
    reviewNumber++;

    await pool.query(`INSERT INTO reviews (review_id, order_id, score) VALUES ($1, $2, $3)`, [
      `review-${order.id}-${reviewNumber}`,
      order.id,
      score,
    ]);
  }
}
