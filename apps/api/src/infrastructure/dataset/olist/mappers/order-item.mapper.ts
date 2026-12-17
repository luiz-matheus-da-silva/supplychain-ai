import type { InferInsertModel } from 'drizzle-orm';

import { orderItems } from '../../../database/schema/order-items.js';
import { requiredDate, requiredDecimal, requiredInteger, requiredText } from './record-fields.js';

type OrderItemInsert = InferInsertModel<typeof orderItems>;

export function mapOrderItem(record: Record<string, string>): OrderItemInsert {
  return {
    orderId: requiredText(record, 'order_id'),
    orderItemId: requiredInteger(record, 'order_item_id', 1),
    productId: requiredText(record, 'product_id'),
    sellerId: requiredText(record, 'seller_id'),
    shippingLimitDate: requiredDate(record, 'shipping_limit_date'),
    price: requiredDecimal(record, 'price'),
    freightValue: requiredDecimal(record, 'freight_value'),
  };
}
