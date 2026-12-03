-- AlterTable
ALTER TABLE "school_settings" ADD COLUMN     "page_sections" JSONB;

-- CreateTable
CREATE TABLE "slideshows" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "aspect" TEXT NOT NULL DEFAULT '16/9',
    "interval_sec" INTEGER NOT NULL DEFAULT 6,
    "show_arrows" BOOLEAN NOT NULL DEFAULT true,
    "show_dots" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "slideshows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "slides" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "slideshow_id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "image_key" TEXT NOT NULL,
    "mobile_image_key" TEXT,
    "focus_x" INTEGER NOT NULL DEFAULT 50,
    "focus_y" INTEGER NOT NULL DEFAULT 50,
    "title" TEXT,
    "caption" TEXT,
    "link_url" TEXT,
    "button_text" TEXT,
    "starts_at" TIMESTAMP(3),
    "ends_at" TIMESTAMP(3),
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "slides_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "slideshows_school_id_idx" ON "slideshows"("school_id");

-- CreateIndex
CREATE INDEX "slides_slideshow_id_sort_order_idx" ON "slides"("slideshow_id", "sort_order");

-- CreateIndex
CREATE INDEX "slides_school_id_idx" ON "slides"("school_id");

-- AddForeignKey
ALTER TABLE "slideshows" ADD CONSTRAINT "slideshows_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "slides" ADD CONSTRAINT "slides_slideshow_id_fkey" FOREIGN KEY ("slideshow_id") REFERENCES "slideshows"("id") ON DELETE CASCADE ON UPDATE CASCADE;
