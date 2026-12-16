CREATE TABLE "customers" (
	"customer_id" varchar(50) PRIMARY KEY NOT NULL,
	"customer_unique_id" varchar(50) NOT NULL,
	"zip_code_prefix" varchar(10),
	"city" varchar(100),
	"state" varchar(2)
);
--> statement-breakpoint
CREATE TABLE "sellers" (
	"seller_id" varchar(50) PRIMARY KEY NOT NULL,
	"zip_code_prefix" varchar(10),
	"city" varchar(100),
	"state" varchar(2)
);
--> statement-breakpoint
CREATE TABLE "products" (
	"product_id" varchar(50) PRIMARY KEY NOT NULL,
	"product_category_name" varchar(150),
	"product_name_length" integer,
	"product_description_length" integer,
	"product_photos_qty" integer,
	"product_weight_g" integer,
	"product_length_cm" integer,
	"product_height_cm" integer,
	"product_width_cm" integer
);
--> statement-breakpoint
CREATE TABLE "category_translation" (
	"product_category_name" varchar(150) PRIMARY KEY NOT NULL,
	"product_category_name_english" varchar(150) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"order_id" varchar(50) PRIMARY KEY NOT NULL,
	"customer_id" varchar(50) NOT NULL,
	"order_status" varchar(30) NOT NULL,
	"order_purchase_timestamp" timestamp,
	"order_approved_at" timestamp,
	"order_delivered_carrier_date" timestamp,
	"order_delivered_customer_date" timestamp,
	"order_estimated_delivery_date" timestamp
);
--> statement-breakpoint
CREATE TABLE "order_items" (
	"order_id" varchar(50) NOT NULL,
	"order_item_id" integer NOT NULL,
	"product_id" varchar(50) NOT NULL,
	"seller_id" varchar(50) NOT NULL,
	"shipping_limit_date" timestamp,
	"price" numeric(10, 2) NOT NULL,
	"freight_value" numeric(10, 2) NOT NULL,
	CONSTRAINT "order_items_order_id_order_item_id_pk" PRIMARY KEY("order_id","order_item_id")
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"order_id" varchar(50) NOT NULL,
	"payment_sequential" integer NOT NULL,
	"payment_type" varchar(50) NOT NULL,
	"payment_installments" integer NOT NULL,
	"payment_value" numeric(10, 2) NOT NULL,
	CONSTRAINT "payments_order_id_payment_sequential_pk" PRIMARY KEY("order_id","payment_sequential")
);
--> statement-breakpoint
CREATE TABLE "reviews" (
	"review_id" varchar(50) PRIMARY KEY NOT NULL,
	"order_id" varchar(50) NOT NULL,
	"review_score" integer NOT NULL,
	"review_comment_title" text,
	"review_comment_message" text,
	"review_creation_date" timestamp,
	"review_answer_timestamp" timestamp
);
--> statement-breakpoint
CREATE TABLE "geolocation" (
	"id" serial PRIMARY KEY NOT NULL,
	"geolocation_zip_code_prefix" varchar(10) NOT NULL,
	"geolocation_lat" double precision NOT NULL,
	"geolocation_lng" double precision NOT NULL,
	"geolocation_city" varchar(100),
	"geolocation_state" varchar(2)
);
--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_customers_customer_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("customer_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_order_id_orders_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("order_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_product_id_products_product_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("product_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_items" ADD CONSTRAINT "order_items_seller_id_sellers_seller_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."sellers"("seller_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_orders_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("order_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_order_id_orders_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("order_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "customers_unique_id_idx" ON "customers" USING btree ("customer_unique_id");--> statement-breakpoint
CREATE INDEX "customers_zip_code_idx" ON "customers" USING btree ("zip_code_prefix");--> statement-breakpoint
CREATE INDEX "sellers_zip_code_idx" ON "sellers" USING btree ("zip_code_prefix");--> statement-breakpoint
CREATE INDEX "sellers_state_idx" ON "sellers" USING btree ("state");--> statement-breakpoint
CREATE INDEX "products_category_idx" ON "products" USING btree ("product_category_name");--> statement-breakpoint
CREATE INDEX "orders_customer_id_idx" ON "orders" USING btree ("customer_id");--> statement-breakpoint
CREATE INDEX "orders_status_idx" ON "orders" USING btree ("order_status");--> statement-breakpoint
CREATE INDEX "orders_purchase_timestamp_idx" ON "orders" USING btree ("order_purchase_timestamp");--> statement-breakpoint
CREATE INDEX "orders_delivered_customer_at_idx" ON "orders" USING btree ("order_delivered_customer_date");--> statement-breakpoint
CREATE INDEX "order_items_product_id_idx" ON "order_items" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "order_items_seller_id_idx" ON "order_items" USING btree ("seller_id");--> statement-breakpoint
CREATE INDEX "payments_order_id_idx" ON "payments" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "payments_payment_type_idx" ON "payments" USING btree ("payment_type");--> statement-breakpoint
CREATE INDEX "reviews_order_id_idx" ON "reviews" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "reviews_score_idx" ON "reviews" USING btree ("review_score");--> statement-breakpoint
CREATE INDEX "geolocation_zip_code_idx" ON "geolocation" USING btree ("geolocation_zip_code_prefix");--> statement-breakpoint
CREATE INDEX "geolocation_city_state_idx" ON "geolocation" USING btree ("geolocation_city","geolocation_state");