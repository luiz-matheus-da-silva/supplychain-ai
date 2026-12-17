import type { InferInsertModel } from 'drizzle-orm';

import { sellers } from '../../../database/schema/sellers.js';

type SellerInsert = InferInsertModel<typeof sellers>;

function requiredField(record: Record<string, string>, field: string): string {
  const value = record[field]?.trim();

  if (!value) {
    throw new Error(`Campo obrigatório ausente: ${field}`);
  }

  return value;
}

export function mapSeller(record: Record<string, string>): SellerInsert {
  return {
    sellerId: requiredField(record, 'seller_id'),
    zipCodePrefix: requiredField(record, 'seller_zip_code_prefix'),
    city: requiredField(record, 'seller_city'),
    state: requiredField(record, 'seller_state'),
  };
}
