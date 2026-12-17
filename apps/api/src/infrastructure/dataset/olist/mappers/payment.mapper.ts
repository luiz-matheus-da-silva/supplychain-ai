import type { InferInsertModel } from 'drizzle-orm';

import { payments } from '../../../database/schema/payments.js';
import { requiredDecimal, requiredInteger, requiredText } from './record-fields.js';

type PaymentInsert = InferInsertModel<typeof payments>;

export function mapPayment(record: Record<string, string>): PaymentInsert {
  return {
    orderId: requiredText(record, 'order_id'),
    paymentSequential: requiredInteger(record, 'payment_sequential', 1),
    paymentType: requiredText(record, 'payment_type'),
    paymentInstallments: requiredInteger(record, 'payment_installments'),
    paymentValue: requiredDecimal(record, 'payment_value'),
  };
}
