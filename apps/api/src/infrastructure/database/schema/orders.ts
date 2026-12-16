
import {
    pgTable,
    varchar,
    timestamp,
    index,
  } from 'drizzle-orm/pg-core';
  
  import { customers } from './customers.js';
  
  export const orders = pgTable(
    'orders',
    {
      orderId: varchar('order_id', { length: 50 }).primaryKey(),
  
      customerId: varchar('customer_id', { length: 50 })
        .notNull()
        .references(() => customers.customerId),
  
      status: varchar('order_status', { length: 30 }).notNull(),
  
      purchaseTimestamp: timestamp('order_purchase_timestamp'),
  
      approvedAt: timestamp('order_approved_at'),
  
      deliveredCarrierAt: timestamp('order_delivered_carrier_date'),
  
      deliveredCustomerAt: timestamp('order_delivered_customer_date'),
  
      estimatedDeliveryAt: timestamp('order_estimated_delivery_date'),
    },
    (table) => [
      index('orders_customer_id_idx').on(table.customerId),
      index('orders_status_idx').on(table.status),
      index('orders_purchase_timestamp_idx').on(table.purchaseTimestamp),
      index('orders_delivered_customer_at_idx').on(table.deliveredCustomerAt),
    ],
  );
  