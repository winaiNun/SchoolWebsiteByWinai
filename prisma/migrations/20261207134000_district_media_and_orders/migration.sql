-- Allow EDUCATION_AREA districts to share Media Library items & Official Orders with affiliated schools
ALTER TABLE "school_media_items"
  ADD COLUMN "share_with_children" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "source_media_id" UUID,
  ADD COLUMN "source_label" VARCHAR(100);

CREATE INDEX "school_media_items_school_id_share_with_children_idx" ON "school_media_items"("school_id", "share_with_children");

ALTER TABLE "school_orders"
  ADD COLUMN "share_with_children" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "source_order_id" UUID,
  ADD COLUMN "source_label" VARCHAR(100);

CREATE INDEX "school_orders_school_id_share_with_children_idx" ON "school_orders"("school_id", "share_with_children");
