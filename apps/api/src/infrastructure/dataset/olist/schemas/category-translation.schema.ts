
import { z } from 'zod';
import { requiredText } from './csv-fields.js';

export const categoryTranslationSchema = z.object({
  product_category_name: requiredText('product_category_name'),

  product_category_name_english: requiredText(
    'product_category_name_english',
  ),
});

export type CategoryTranslationInput = z.infer<
  typeof categoryTranslationSchema
>;
