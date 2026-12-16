import {
    pgTable,
    varchar,
    integer,
    text,
    timestamp,
    primaryKey,
    index,
  } from 'drizzle-orm/pg-core';
  
  import { orders } from './orders.js';
  
  export const reviews = pgTable(
    'reviews',
    {
      reviewId: varchar('review_id', { length: 50 }).notNull(),
  
      orderId: varchar('order_id', { length: 50 })
        .notNull()
        .references(() => orders.orderId),
  
      score: integer('score').notNull(),
  
      commentTitle: text('comment_title'),
  
      commentMessage: text('comment_message'),
  
      creationDate: timestamp('creation_date'),
  
      answerTimestamp: timestamp('answer_timestamp'),
    },
    (table) => [
      primaryKey({
        columns: [table.reviewId, table.orderId],
      }),
      index('reviews_order_id_idx').on(table.orderId),
      index('reviews_score_idx').on(table.score),
    ],
  );