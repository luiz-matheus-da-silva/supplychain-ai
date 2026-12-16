
export const olistFiles = {
    customers: {
      fileName: 'olist_customers_dataset.csv',
      requiredColumns: [
        'customer_id',
        'customer_unique_id',
        'customer_zip_code_prefix',
        'customer_city',
        'customer_state',
      ],
    },
  
    geolocation: {
      fileName: 'olist_geolocation_dataset.csv',
      requiredColumns: [
        'geolocation_zip_code_prefix',
        'geolocation_lat',
        'geolocation_lng',
        'geolocation_city',
        'geolocation_state',
      ],
    },
  
    orderItems: {
      fileName: 'olist_order_items_dataset.csv',
      requiredColumns: [
        'order_id',
        'order_item_id',
        'product_id',
        'seller_id',
        'shipping_limit_date',
        'price',
        'freight_value',
      ],
    },
  
    payments: {
      fileName: 'olist_order_payments_dataset.csv',
      requiredColumns: [
        'order_id',
        'payment_sequential',
        'payment_type',
        'payment_installments',
        'payment_value',
      ],
    },
  
    reviews: {
      fileName: 'olist_order_reviews_dataset.csv',
      requiredColumns: [
        'review_id',
        'order_id',
        'review_score',
        'review_comment_title',
        'review_comment_message',
        'review_creation_date',
        'review_answer_timestamp',
      ],
    },
  
    orders: {
      fileName: 'olist_orders_dataset.csv',
      requiredColumns: [
        'order_id',
        'customer_id',
        'order_status',
        'order_purchase_timestamp',
        'order_approved_at',
        'order_delivered_carrier_date',
        'order_delivered_customer_date',
        'order_estimated_delivery_date',
      ],
    },
  
    products: {
      fileName: 'olist_products_dataset.csv',
      requiredColumns: [
        'product_id',
        'product_category_name',
        'product_name_lenght',
        'product_description_lenght',
        'product_photos_qty',
        'product_weight_g',
        'product_length_cm',
        'product_height_cm',
        'product_width_cm',
      ],
    },
  
    sellers: {
      fileName: 'olist_sellers_dataset.csv',
      requiredColumns: [
        'seller_id',
        'seller_zip_code_prefix',
        'seller_city',
        'seller_state',
      ],
    },
  
    categoryTranslation: {
      fileName: 'product_category_name_translation.csv',
      requiredColumns: [
        'product_category_name',
        'product_category_name_english',
      ],
    },
  } as const;
  