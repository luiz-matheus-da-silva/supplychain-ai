CREATE TABLE "dataset_imports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"source" varchar(50) NOT NULL,
	"version" varchar(100) NOT NULL,
	"status" varchar(20) DEFAULT 'running' NOT NULL,
	"started_at" timestamp DEFAULT now() NOT NULL,
	"finished_at" timestamp,
	"counts" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"error_summary" text
);
--> statement-breakpoint
DROP INDEX "reviews_score_idx";--> statement-breakpoint
ALTER TABLE "reviews" DROP CONSTRAINT "reviews_pkey";--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_review_id_order_id_pk" PRIMARY KEY("review_id","order_id");--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "score" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "comment_title" text;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "comment_message" text;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "creation_date" timestamp;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "answer_timestamp" timestamp;--> statement-breakpoint
CREATE INDEX "dataset_imports_source_idx" ON "dataset_imports" USING btree ("source");--> statement-breakpoint
CREATE INDEX "dataset_imports_status_idx" ON "dataset_imports" USING btree ("status");--> statement-breakpoint
CREATE INDEX "dataset_imports_started_at_idx" ON "dataset_imports" USING btree ("started_at");--> statement-breakpoint
CREATE INDEX "reviews_score_idx" ON "reviews" USING btree ("score");--> statement-breakpoint
ALTER TABLE "reviews" DROP COLUMN "review_score";--> statement-breakpoint
ALTER TABLE "reviews" DROP COLUMN "review_comment_title";--> statement-breakpoint
ALTER TABLE "reviews" DROP COLUMN "review_comment_message";--> statement-breakpoint
ALTER TABLE "reviews" DROP COLUMN "review_creation_date";--> statement-breakpoint
ALTER TABLE "reviews" DROP COLUMN "review_answer_timestamp";