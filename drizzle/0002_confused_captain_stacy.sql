CREATE TABLE "shipments" (
	"id" text PRIMARY KEY NOT NULL,
	"order_id" text NOT NULL,
	"provider" text DEFAULT 'upaya' NOT NULL,
	"environment" text DEFAULT 'staging' NOT NULL,
	"order_type" text DEFAULT 'delivery_order' NOT NULL,
	"order_reference_id" text NOT NULL,
	"tracking_code" text,
	"upaya_order_id" text,
	"service_type_id" integer DEFAULT 3 NOT NULL,
	"product_category_id" integer DEFAULT 5 NOT NULL,
	"location_id" integer,
	"area_id" integer NOT NULL,
	"area_name" text,
	"current_hub" text,
	"status" text DEFAULT 'pending-dispatch' NOT NULL,
	"status_display" text DEFAULT 'Pending Dispatch' NOT NULL,
	"is_final" boolean DEFAULT false NOT NULL,
	"cod_amount" integer DEFAULT 0 NOT NULL,
	"declared_value" integer DEFAULT 0 NOT NULL,
	"weight_kg" double precision DEFAULT 0.5 NOT NULL,
	"length_cm" double precision,
	"breadth_cm" double precision,
	"height_cm" double precision,
	"estimated_charge" integer,
	"actual_service_charge" integer,
	"service_charge_status" text,
	"cod_settlement_status" text,
	"chargeable_weight_label" text,
	"tracking_history" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"comments" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"proof" jsonb,
	"raw_last_response" jsonb,
	"last_error" text,
	"last_synced_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "shipments_tracking_code_unique" UNIQUE("tracking_code")
);
--> statement-breakpoint
CREATE TABLE "upaya_areas" (
	"id" integer PRIMARY KEY NOT NULL,
	"location_id" integer NOT NULL,
	"name" text NOT NULL,
	"search_title" text NOT NULL,
	"location_name" text NOT NULL,
	"hub_name" text,
	"synced_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "upaya_locations" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"hub_name" text,
	"areas" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"synced_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "upaya_webhook_events" (
	"id" text PRIMARY KEY NOT NULL,
	"dedupe_key" text NOT NULL,
	"update_type" text NOT NULL,
	"tracking_code" text,
	"order_reference_id" text,
	"status" text,
	"payload" jsonb NOT NULL,
	"processed" boolean DEFAULT false NOT NULL,
	"error" text,
	"received_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "upaya_webhook_events_dedupe_key_unique" UNIQUE("dedupe_key")
);
--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "weight_kg" double precision;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "length_cm" double precision;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "breadth_cm" double precision;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "height_cm" double precision;--> statement-breakpoint
ALTER TABLE "addresses" ADD COLUMN "upaya_location_id" integer;--> statement-breakpoint
ALTER TABLE "addresses" ADD COLUMN "upaya_area_id" integer;--> statement-breakpoint
ALTER TABLE "addresses" ADD COLUMN "upaya_area_name" text;--> statement-breakpoint
ALTER TABLE "shipments" ADD CONSTRAINT "shipments_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "upaya_areas" ADD CONSTRAINT "upaya_areas_location_id_upaya_locations_id_fk" FOREIGN KEY ("location_id") REFERENCES "public"."upaya_locations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "shipment_tracking_code_idx" ON "shipments" USING btree ("tracking_code");--> statement-breakpoint
CREATE INDEX "shipment_order_idx" ON "shipments" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "shipment_order_ref_idx" ON "shipments" USING btree ("order_reference_id");--> statement-breakpoint
CREATE INDEX "shipment_status_idx" ON "shipments" USING btree ("status");--> statement-breakpoint
CREATE INDEX "shipment_is_final_idx" ON "shipments" USING btree ("is_final");--> statement-breakpoint
CREATE INDEX "shipment_last_synced_idx" ON "shipments" USING btree ("last_synced_at");--> statement-breakpoint
CREATE INDEX "upaya_areas_location_idx" ON "upaya_areas" USING btree ("location_id");--> statement-breakpoint
CREATE INDEX "upaya_areas_search_idx" ON "upaya_areas" USING btree ("search_title");--> statement-breakpoint
CREATE INDEX "upaya_locations_name_idx" ON "upaya_locations" USING btree ("name");--> statement-breakpoint
CREATE UNIQUE INDEX "upaya_webhook_dedupe_idx" ON "upaya_webhook_events" USING btree ("dedupe_key");--> statement-breakpoint
CREATE INDEX "upaya_webhook_tracking_idx" ON "upaya_webhook_events" USING btree ("tracking_code");--> statement-breakpoint
CREATE INDEX "upaya_webhook_received_idx" ON "upaya_webhook_events" USING btree ("received_at");