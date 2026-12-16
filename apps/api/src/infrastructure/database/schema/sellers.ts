import { pgTable, varchar, index } from 'drizzle-orm/pg-core';

export const sellers = pgTable(
  'sellers',
  {
    sellerId: varchar('seller_id', { length: 50 }).primaryKey(),

    zipCodePrefix: varchar('zip_code_prefix', { length: 10 }),

    city: varchar('city', { length: 100 }),

    state: varchar('state', { length: 2 }),
  },
  (table) => [
    index('sellers_zip_code_idx').on(table.zipCodePrefix),
    index('sellers_state_idx').on(table.state),
  ],
);