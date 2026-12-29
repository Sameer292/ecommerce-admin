CREATE TABLE "commerce_admin"."collection_products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"collection_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "collection_products_collection_id_product_id_unique" UNIQUE("collection_id","product_id")
);
--> statement-breakpoint
CREATE TABLE "commerce_admin"."collections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"image_url" text DEFAULT '' NOT NULL,
	"seo_title" text DEFAULT '' NOT NULL,
	"seo_description" text DEFAULT '' NOT NULL,
	"status" "commerce_admin"."product_status" DEFAULT 'draft' NOT NULL,
	"version" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "collections_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "commerce_admin"."collection_products" ADD CONSTRAINT "collection_products_collection_id_collections_id_fk" FOREIGN KEY ("collection_id") REFERENCES "commerce_admin"."collections"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "commerce_admin"."collection_products" ADD CONSTRAINT "collection_products_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "commerce_admin"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "collection_products_product_id_index" ON "commerce_admin"."collection_products" USING btree ("product_id");
--> statement-breakpoint
CREATE TRIGGER collections_audit AFTER INSERT OR UPDATE OR DELETE ON commerce_admin.collections
FOR EACH ROW EXECUTE FUNCTION commerce_admin.record_audit_event('slug','name','description','image_url','seo_title','seo_description','status');
--> statement-breakpoint
CREATE TRIGGER collection_products_audit AFTER INSERT OR UPDATE OR DELETE ON commerce_admin.collection_products
FOR EACH ROW EXECUTE FUNCTION commerce_admin.record_audit_event('collection_id','product_id','position');
