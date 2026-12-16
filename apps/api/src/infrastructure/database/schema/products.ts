import {
    pgTable,
    varchar,
    integer,
    index,
  } from 'drizzle-orm/pg-core';
  
  export const products = pgTable(
    'products',
    {
      productId: varchar('product_id', { length: 50 }).primaryKey(),
  
      categoryName: varchar('product_category_name', {
        length: 150,
      }),
  
      nameLength: integer('product_name_length'),
  
      descriptionLength: integer('product_description_length'),
  
      photosQuantity: integer('product_photos_qty'),
  
      weightG: integer('product_weight_g'),
  
      lengthCm: integer('product_length_cm'),
  
      heightCm: integer('product_height_cm'),
  
      widthCm: integer('product_width_cm'),
    },
    (table) => [
      index('products_category_idx').on(table.categoryName),
    ],
  );