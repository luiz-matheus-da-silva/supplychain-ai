
import {
    pgTable,
    uuid,
    varchar,
    timestamp,
    jsonb,
    text,
    index,
  } from 'drizzle-orm/pg-core';
  
  export interface DatasetImportCounts {
    [fileName: string]: {
      read: number;
      inserted: number;
      ignored: number;
      rejected: number;
    };
  }
  
  export const datasetImports = pgTable(
    'dataset_imports',
    {
      id: uuid('id').defaultRandom().primaryKey(),
  
      source: varchar('source', { length: 50 })
        .notNull(),
  
      version: varchar('version', { length: 100 })
        .notNull(),
  
      status: varchar('status', { length: 20 })
        .notNull()
        .default('running'),
  
      startedAt: timestamp('started_at')
        .notNull()
        .defaultNow(),
  
      finishedAt: timestamp('finished_at'),
  
      counts: jsonb('counts')
        .$type<DatasetImportCounts>()
        .notNull()
        .default({}),
  
      errorSummary: text('error_summary'),
    },
    (table) => [
      index('dataset_imports_source_idx').on(table.source),
      index('dataset_imports_status_idx').on(table.status),
      index('dataset_imports_started_at_idx').on(table.startedAt),
    ],
  );
  