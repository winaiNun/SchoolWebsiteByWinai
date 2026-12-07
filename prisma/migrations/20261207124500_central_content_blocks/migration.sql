-- Platform-wide central content block templates (managed by Super Admin)
CREATE TABLE "central_content_blocks" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "kind" VARCHAR(24) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "category" VARCHAR(60) NOT NULL DEFAULT 'ทั่วไป',
    "description" VARCHAR(240),
    "style" VARCHAR(30) NOT NULL DEFAULT 'default',
    "config" JSONB NOT NULL DEFAULT '{}',
    "published" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "central_content_blocks_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "central_content_blocks_published_kind_sort_order_idx" ON "central_content_blocks"("published", "kind", "sort_order");

-- Allow EDUCATION_AREA districts to share blocks with affiliated schools + track provenance
ALTER TABLE "school_content_blocks"
  ADD COLUMN "share_with_children" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "source_central_id" UUID,
  ADD COLUMN "source_block_id" UUID,
  ADD COLUMN "source_label" VARCHAR(100);

CREATE INDEX "school_content_blocks_school_id_share_with_children_idx" ON "school_content_blocks"("school_id", "share_with_children");
