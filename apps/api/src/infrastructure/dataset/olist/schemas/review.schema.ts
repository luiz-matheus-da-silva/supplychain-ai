
import { z } from 'zod';
import {
  requiredText,
  nullableText,
  nullableDate,
} from './csv-fields.js';

export const reviewSchema = z.object({
  review_id: requiredText('review_id'),

  order_id: requiredText('order_id'),

  review_score: z.preprocess(
    Number,
    z.number().int().min(1).max(5),
  ),

  review_comment_title: nullableText(),

  review_comment_message: nullableText(),

  review_creation_date: nullableDate('review_creation_date'),

  review_answer_timestamp: nullableDate('review_answer_timestamp'),
});

export type ReviewInput = z.infer<typeof reviewSchema>;
