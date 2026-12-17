import type { InferInsertModel } from 'drizzle-orm';

import { categoryTranslation } from '../../../database/schema/category-translation.js';
import { requiredText } from './record-fields.js';

type CategoryTranslationInsert = InferInsertModel<typeof categoryTranslation>;

export function mapCategoryTranslation(record: Record<string, string>): CategoryTranslationInsert {
  return {
    categoryName: requiredText(record, 'product_category_name'),
    categoryNameEnglish: requiredText(record, 'product_category_name_english'),
  };
}
