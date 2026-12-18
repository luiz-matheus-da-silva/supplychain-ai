import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Gera um dataset Olist minúsculo (alguns registros por arquivo) numa pasta temporária.
 * Cada arquivo é um array de linhas CSV, o que permite a um teste trocar só o que
 * quer estragar (uma data inválida, um item órfão...).
 */
export interface OlistDatasetRows {
  customers: string[];
  sellers: string[];
  products: string[];
  categoryTranslation: string[];
  orders: string[];
  orderItems: string[];
  payments: string[];
  reviews: string[];
  geolocation: string[];
}

export function validOlistRows(): OlistDatasetRows {
  return {
    customers: ['c1,u1,01000,sao paulo,SP', 'c2,u2,02000,rio de janeiro,RJ'],
    sellers: ['s1,13000,campinas,SP'],
    products: ['p1,cama_mesa_banho,40,200,2,500,20,10,15'],
    categoryTranslation: ['cama_mesa_banho,bed_bath_table'],
    orders: [
      'o1,c1,delivered,2018-01-01 10:00:00,2018-01-01 11:00:00,2018-01-02 10:00:00,2018-01-10 10:00:00,2018-01-20 00:00:00',
      'o2,c2,delivered,2018-01-02 10:00:00,2018-01-02 11:00:00,2018-01-03 10:00:00,2018-01-25 10:00:00,2018-01-20 00:00:00',
    ],
    orderItems: [
      'o1,1,p1,s1,2018-01-05 10:00:00,100.00,10.00',
      'o2,1,p1,s1,2018-01-06 10:00:00,200.00,20.00',
    ],
    payments: ['o1,1,credit_card,1,110.00', 'o2,1,boleto,1,220.00'],
    reviews: [
      'r1,o1,5,,,2018-01-11 00:00:00,2018-01-12 00:00:00',
      'r2,o2,2,,,2018-01-26 00:00:00,2018-01-27 00:00:00',
    ],
    geolocation: ['01000,-23.5,-46.6,sao paulo,SP', '02000,-22.9,-43.2,rio de janeiro,RJ'],
  };
}

const FILES = {
  customers: [
    'olist_customers_dataset.csv',
    'customer_id,customer_unique_id,customer_zip_code_prefix,customer_city,customer_state',
  ],
  sellers: [
    'olist_sellers_dataset.csv',
    'seller_id,seller_zip_code_prefix,seller_city,seller_state',
  ],
  products: [
    'olist_products_dataset.csv',
    'product_id,product_category_name,product_name_lenght,product_description_lenght,product_photos_qty,product_weight_g,product_length_cm,product_height_cm,product_width_cm',
  ],
  categoryTranslation: [
    'product_category_name_translation.csv',
    'product_category_name,product_category_name_english',
  ],
  orders: [
    'olist_orders_dataset.csv',
    'order_id,customer_id,order_status,order_purchase_timestamp,order_approved_at,order_delivered_carrier_date,order_delivered_customer_date,order_estimated_delivery_date',
  ],
  orderItems: [
    'olist_order_items_dataset.csv',
    'order_id,order_item_id,product_id,seller_id,shipping_limit_date,price,freight_value',
  ],
  payments: [
    'olist_order_payments_dataset.csv',
    'order_id,payment_sequential,payment_type,payment_installments,payment_value',
  ],
  reviews: [
    'olist_order_reviews_dataset.csv',
    'review_id,order_id,review_score,review_comment_title,review_comment_message,review_creation_date,review_answer_timestamp',
  ],
  geolocation: [
    'olist_geolocation_dataset.csv',
    'geolocation_zip_code_prefix,geolocation_lat,geolocation_lng,geolocation_city,geolocation_state',
  ],
} as const satisfies Record<keyof OlistDatasetRows, readonly [string, string]>;

/** Escreve os CSVs na pasta indicada (criando-a se preciso). */
export async function writeOlistDataset(directory: string, rows: OlistDatasetRows): Promise<void> {
  await mkdir(directory, { recursive: true });

  for (const key of Object.keys(FILES) as (keyof OlistDatasetRows)[]) {
    const [fileName, header] = FILES[key];

    await writeFile(path.join(directory, fileName), [header, ...rows[key]].join('\n'), 'utf8');
  }
}
