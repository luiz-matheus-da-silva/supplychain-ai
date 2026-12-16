
import { z } from 'zod';
import {
  requiredText,
  requiredDate,
  nullableDate,
} from './csv-fields.js';

export const orderSchema = z.object({
  order_id: requiredText('order_id'),

  customer_id: requiredText('customer_id'),

  order_status: requiredText('order_status'),

  order_purchase_timestamp: requiredDate('order_purchase_timestamp'),

  order_approved_at: nullableDate('order_approved_at'),

  order_delivered_carrier_date: nullableDate(
    'order_delivered_carrier_date',
  ),

  order_delivered_customer_date: nullableDate(
    'order_delivered_customer_date',
  ),

  order_estimated_delivery_date: nullableDate(
    'order_estimated_delivery_date',
  ),
});

export type OrderInput = z.infer<typeof orderSchema>;
