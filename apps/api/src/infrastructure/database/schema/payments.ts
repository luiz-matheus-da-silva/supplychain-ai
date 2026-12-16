
import {
    pgTable,
    varchar,
    integer,
    numeric,
    index,
    primaryKey,
  } from 'drizzle-orm/pg-core';
  
  import { orders } from './orders.js';
  
  export const payments = pgTable(
    'payments',
    {
      orderId: varchar('order_id', { length: 50 })
        .notNull()
        .references(() => orders.orderId),
  
      paymentSequential: integer('payment_sequential').notNull(),
  
      paymentType: varchar('payment_type', { length: 50 }).notNull(),
  
      paymentInstallments: integer('payment_installments').notNull(),
  
      paymentValue: numeric('payment_value', {
        precision: 10,
        scale: 2,
      }).notNull(),
    },
    (table) => [
      primaryKey({
        columns: [table.orderId, table.paymentSequential],
      }),
  
      index('payments_order_id_idx').on(table.orderId),
      index('payments_payment_type_idx').on(table.paymentType),
    ],
  );
  