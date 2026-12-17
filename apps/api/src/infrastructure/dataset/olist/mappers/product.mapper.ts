import type { InferInsertModel } from 'drizzle-orm';

import { products } from '../../../database/schema/products.js';
import { optionalInteger, optionalText, requiredText } from './record-fields.js';

type ProductInsert = InferInsertModel<typeof products>;

export function mapProduct(record: Record<string, string>): ProductInsert {
  return {
    productId: requiredText(record, 'product_id'),
    categoryName: optionalText(record, 'product_category_name'),
    nameLength: optionalInteger(record, 'product_name_lenght'),
    descriptionLength: optionalInteger(record, 'product_description_lenght'),
    photosQuantity: optionalInteger(record, 'product_photos_qty'),
    weightG: optionalInteger(record, 'product_weight_g'),
    lengthCm: optionalInteger(record, 'product_length_cm'),
    heightCm: optionalInteger(record, 'product_height_cm'),
    widthCm: optionalInteger(record, 'product_width_cm'),
  };
}
