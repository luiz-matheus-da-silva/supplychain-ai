
import { z } from 'zod';
import {
  requiredText,
  requiredInteger,
  requiredDecimal,
  requiredDate,
} from './csv-fields.js';

export const orderItemSchema = z.object({
  order_id: requiredText('order_id'),

  order_item_id: requiredInteger('order_item_id', 1),

  product_id: requiredText('product_id'),

  seller_id: requiredText('seller_id'),

  shipping_limit_date: requiredDate('shipping_limit_date'),

  price: requiredDecimal('price'),

  freight_value: requiredDecimal('freight_value'),
});

export type OrderItemInput = z.infer<typeof orderItemSchema>;
