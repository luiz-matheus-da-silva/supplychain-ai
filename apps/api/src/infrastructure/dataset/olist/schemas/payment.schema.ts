
import { z } from 'zod';
import {
  requiredText,
  requiredInteger,
  requiredDecimal,
} from './csv-fields.js';

export const paymentSchema = z.object({
  order_id: requiredText('order_id'),

  payment_sequential: requiredInteger('payment_sequential', 1),

  payment_type: requiredText('payment_type'),

  payment_installments: requiredInteger('payment_installments'),

  payment_value: requiredDecimal('payment_value'),
});

export type PaymentInput = z.infer<typeof paymentSchema>;
