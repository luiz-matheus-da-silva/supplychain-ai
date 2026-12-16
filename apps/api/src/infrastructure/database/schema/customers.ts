import { pgTable, varchar, index } from 'drizzle-orm/pg-core';

export const customers = pgTable(
  'customers',
  {
    customerId: varchar('customer_id', { length: 50 }).primaryKey(),

    customerUniqueId: varchar('customer_unique_id', {
      length: 50,
    }).notNull(),

    zipCodePrefix: varchar('zip_code_prefix', { length: 10 }),

    city: varchar('city', { length: 100 }),

    state: varchar('state', { length: 2 }),
  },
  (table) => [
    index('customers_unique_id_idx').on(table.customerUniqueId),
    index('customers_zip_code_idx').on(table.zipCodePrefix),
  ],
);