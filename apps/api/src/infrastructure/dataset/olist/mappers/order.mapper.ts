import type { InferInsertModel } from 'drizzle-orm';

import { orders } from '../../../database/schema/orders.js';
import { optionalDate, requiredDate, requiredText } from './record-fields.js';

type OrderInsert = InferInsertModel<typeof orders>;

export function mapOrder(record: Record<string, string>): OrderInsert {
  return {
    orderId: requiredText(record, 'order_id'),
    customerId: requiredText(record, 'customer_id'),
    status: requiredText(record, 'order_status'),
    purchaseTimestamp: requiredDate(record, 'order_purchase_timestamp'),
    approvedAt: optionalDate(record, 'order_approved_at'),
    deliveredCarrierAt: optionalDate(record, 'order_delivered_carrier_date'),
    deliveredCustomerAt: optionalDate(record, 'order_delivered_customer_date'),
    estimatedDeliveryAt: optionalDate(record, 'order_estimated_delivery_date'),
  };
}
