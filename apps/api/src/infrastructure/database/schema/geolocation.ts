
import {
    pgTable,
    serial,
    varchar,
    doublePrecision,
    index,
  } from 'drizzle-orm/pg-core';
  
  export const geolocation = pgTable(
    'geolocation',
    {
      id: serial('id').primaryKey(),
  
      zipCodePrefix: varchar('geolocation_zip_code_prefix', {
        length: 10,
      }).notNull(),
  
      latitude: doublePrecision('geolocation_lat').notNull(),
  
      longitude: doublePrecision('geolocation_lng').notNull(),
  
      city: varchar('geolocation_city', { length: 100 }),
  
      state: varchar('geolocation_state', { length: 2 }),
    },
    (table) => [
      index('geolocation_zip_code_idx').on(table.zipCodePrefix),
      index('geolocation_city_state_idx').on(table.city, table.state),
    ],
  );
  