import type { InferInsertModel } from 'drizzle-orm';

import { reviews } from '../../../database/schema/reviews.js';
import { optionalDate, optionalText, requiredInteger, requiredText } from './record-fields.js';

type ReviewInsert = InferInsertModel<typeof reviews>;

export function mapReview(record: Record<string, string>): ReviewInsert {
  const score = requiredInteger(record, 'review_score', 1);

  if (score > 5) {
    throw new Error('Campo numérico inválido: review_score');
  }

  return {
    reviewId: requiredText(record, 'review_id'),
    orderId: requiredText(record, 'order_id'),
    score,
    commentTitle: optionalText(record, 'review_comment_title'),
    commentMessage: optionalText(record, 'review_comment_message'),
    creationDate: optionalDate(record, 'review_creation_date'),
    answerTimestamp: optionalDate(record, 'review_answer_timestamp'),
  };
}
