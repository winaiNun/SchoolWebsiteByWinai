-- AlterTable
ALTER TABLE "school_settings" ADD COLUMN     "hero_video_key" TEXT;

-- AlterTable
ALTER TABLE "slides" ADD COLUMN     "link_new_tab" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "video_key" TEXT,
ADD COLUMN     "video_on_phone" BOOLEAN NOT NULL DEFAULT false;
