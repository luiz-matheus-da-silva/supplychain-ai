
import {
    pgTable,
    varchar,
    integer,
    numeric,
    timestamp,
    index,
    primaryKey,
  } from 'drizzle-orm/pg-core';
  
  import { orders } from './orders.js';
  import { products } from './products.js';
  import { sellers } from './sellers.js';
  
  export const orderItems = pgTable(
    'order_items',
    {
      orderId: varchar('order_id', { length: 50 })
        .notNull()
        .references(() => orders.orderId),
  
      orderItemId: integer('order_item_id').notNull(),
  
      productId: varchar('product_id', { length: 50 })
        .notNull()
        .references(() => products.productId),
  
      sellerId: varchar('seller_id', { length: 50 })
        .notNull()
        .references(() => sellers.sellerId),
  
      shippingLimitDate: timestamp('shipping_limit_date'),
  
      price: numeric('price', {
        precision: 10,
        scale: 2,
      }).notNull(),
  
      freightValue: numeric('freight_value', {
        precision: 10,
        scale: 2,
      }).notNull(),
    },
    (table) => [
      primaryKey({
        columns: [table.orderId, table.orderItemId],
      }),
  
      index('order_items_product_id_idx').on(table.productId),
      index('order_items_seller_id_idx').on(table.sellerId),
    ],
  );
  