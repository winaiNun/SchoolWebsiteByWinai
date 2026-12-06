-- CreateEnum
CREATE TYPE "TopicItemMode" AS ENUM ('LINK_LIST', 'IMAGE_LINK', 'GDRIVE_FOLDER');

-- CreateEnum
CREATE TYPE "TopicImageLayout" AS ENUM ('BANNER_SINGLE', 'GRID_2', 'GRID_3', 'GRID_4');

-- CreateEnum
CREATE TYPE "TopicImageAspect" AS ENUM ('RATIO_4_1', 'RATIO_3_1', 'RATIO_16_9', 'RATIO_4_3', 'RATIO_1_1');

-- CreateEnum
CREATE TYPE "TopicListView" AS ENUM ('CARDS', 'ROWS');

-- CreateTable
CREATE TABLE "topic_boards" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" VARCHAR(500),
    "slideshow_id" UUID,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "topic_boards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "topic_sections" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "board_id" UUID NOT NULL,
    "parent_id" UUID,
    "title" VARCHAR(200) NOT NULL,
    "description" VARCHAR(500),
    "item_mode" "TopicItemMode" NOT NULL DEFAULT 'LINK_LIST',
    "image_layout" "TopicImageLayout" NOT NULL DEFAULT 'GRID_3',
    "image_aspect" "TopicImageAspect" NOT NULL DEFAULT 'RATIO_16_9',
    "default_view" "TopicListView" NOT NULL DEFAULT 'CARDS',
    "allow_teacher" BOOLEAN NOT NULL DEFAULT true,
    "require_approval" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "topic_sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "topic_items" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" VARCHAR(500),
    "url" VARCHAR(600),
    "image_key" VARCHAR(200),
    "drive_folder_id" VARCHAR(100),
    "drive_cache" JSONB,
    "drive_synced_at" TIMESTAMP(3),
    "open_new_tab" BOOLEAN NOT NULL DEFAULT true,
    "approval_status" "MediaApprovalStatus" NOT NULL DEFAULT 'APPROVED',
    "review_note" VARCHAR(300),
    "created_by_user_id" TEXT,
    "author_name" VARCHAR(120),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "topic_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "topic_boards_school_id_published_sort_order_idx" ON "topic_boards"("school_id", "published", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "topic_boards_school_id_slug_key" ON "topic_boards"("school_id", "slug");

-- CreateIndex
CREATE INDEX "topic_sections_board_id_sort_order_idx" ON "topic_sections"("board_id", "sort_order");

-- CreateIndex
CREATE INDEX "topic_sections_school_id_idx" ON "topic_sections"("school_id");

-- CreateIndex
CREATE INDEX "topic_items_section_id_approval_status_sort_order_idx" ON "topic_items"("section_id", "approval_status", "sort_order");

-- CreateIndex
CREATE INDEX "topic_items_school_id_idx" ON "topic_items"("school_id");

-- AddForeignKey
ALTER TABLE "topic_boards" ADD CONSTRAINT "topic_boards_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_boards" ADD CONSTRAINT "topic_boards_slideshow_id_fkey" FOREIGN KEY ("slideshow_id") REFERENCES "slideshows"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_sections" ADD CONSTRAINT "topic_sections_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_sections" ADD CONSTRAINT "topic_sections_board_id_fkey" FOREIGN KEY ("board_id") REFERENCES "topic_boards"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_sections" ADD CONSTRAINT "topic_sections_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "topic_sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_items" ADD CONSTRAINT "topic_items_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "topic_items" ADD CONSTRAINT "topic_items_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "topic_sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

