import type { InferInsertModel } from 'drizzle-orm';

import { customers } from '../../../database/schema/customers.js';

type CustomerInsert = InferInsertModel<typeof customers>;

function requiredField(record: Record<string, string>, field: string): string {
  const value = record[field]?.trim();

  if (!value) {
    throw new Error(`Campo obrigatório ausente: ${field}`);
  }

  return value;
}

export function mapCustomer(record: Record<string, string>): CustomerInsert {
  return {
    customerId: requiredField(record, 'customer_id'),
    customerUniqueId: requiredField(record, 'customer_unique_id'),
    zipCodePrefix: requiredField(record, 'customer_zip_code_prefix'),
    city: requiredField(record, 'customer_city'),
    state: requiredField(record, 'customer_state'),
  };
}
