-- Platform-wide central slideshows (managed by Super Admin)
CREATE TABLE "central_slideshows" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "name" VARCHAR(100) NOT NULL,
    "category" VARCHAR(60) NOT NULL DEFAULT 'ทั่วไป',
    "description" VARCHAR(240),
    "aspect" TEXT NOT NULL DEFAULT '16/9',
    "interval_sec" INTEGER NOT NULL DEFAULT 6,
    "effect" VARCHAR(20) NOT NULL DEFAULT 'kenburns',
    "text_pos" VARCHAR(20) NOT NULL DEFAULT 'bottom-left',
    "shade" VARCHAR(20) NOT NULL DEFAULT 'medium',
    "show_arrows" BOOLEAN NOT NULL DEFAULT true,
    "show_dots" BOOLEAN NOT NULL DEFAULT true,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "central_slideshows_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "central_slideshows_published_sort_order_idx" ON "central_slideshows"("published", "sort_order");

CREATE TABLE "central_slides" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "slideshow_id" UUID NOT NULL,
    "image_key" TEXT NOT NULL,
    "mobile_image_key" TEXT,
    "focus_x" INTEGER NOT NULL DEFAULT 50,
    "focus_y" INTEGER NOT NULL DEFAULT 50,
    "title" TEXT,
    "caption" TEXT,
    "link_url" TEXT,
    "link_new_tab" BOOLEAN NOT NULL DEFAULT true,
    "button_text" TEXT,
    "text_pos" VARCHAR(20),
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "central_slides_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "central_slides_slideshow_id_fkey" FOREIGN KEY ("slideshow_id") REFERENCES "central_slideshows"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "central_slides_slideshow_id_sort_order_idx" ON "central_slides"("slideshow_id", "sort_order");

-- Allow EDUCATION_AREA districts to share slideshows with affiliated schools + track provenance
ALTER TABLE "slideshows"
  ADD COLUMN "share_with_children" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "source_central_id" UUID,
  ADD COLUMN "source_slideshow_id" UUID,
  ADD COLUMN "source_label" VARCHAR(100);

CREATE INDEX "slideshows_school_id_share_with_children_idx" ON "slideshows"("school_id", "share_with_children");
