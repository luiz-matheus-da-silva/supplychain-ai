import { pgTable, varchar } from 'drizzle-orm/pg-core';

export const categoryTranslation = pgTable(
  'category_translation',
  {
    categoryName: varchar('product_category_name', {
      length: 150,
    }).primaryKey(),

    categoryNameEnglish: varchar('product_category_name_english', {
      length: 150,
    }).notNull(),
  },
);