
import {
    pgTable,
    varchar,
    integer,
    timestamp,
    text,
    index,
  } from 'drizzle-orm/pg-core';
  
  import { orders } from './orders.js';
  
  export const reviews = pgTable(
    'reviews',
    {
      reviewId: varchar('review_id', { length: 50 }).primaryKey(),
  
      orderId: varchar('order_id', { length: 50 })
        .notNull()
        .references(() => orders.orderId),
  
      score: integer('review_score').notNull(),
  
      commentTitle: text('review_comment_title'),
  
      commentMessage: text('review_comment_message'),
  
      creationDate: timestamp('review_creation_date'),
  
      answerTimestamp: timestamp('review_answer_timestamp'),
    },
    (table) => [
      index('reviews_order_id_idx').on(table.orderId),
      index('reviews_score_idx').on(table.score),
    ],
  );
  