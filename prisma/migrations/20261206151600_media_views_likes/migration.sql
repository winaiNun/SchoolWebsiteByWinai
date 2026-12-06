-- AlterTable
ALTER TABLE "central_media_items" ADD COLUMN     "like_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "view_count" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "school_media_items" ADD COLUMN     "like_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "view_count" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "central_media_likes" (
    "media_id" UUID NOT NULL,
    "visitor_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "central_media_likes_pkey" PRIMARY KEY ("media_id","visitor_id")
);

-- CreateTable
CREATE TABLE "school_media_likes" (
    "media_id" UUID NOT NULL,
    "visitor_id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "school_media_likes_pkey" PRIMARY KEY ("media_id","visitor_id")
);

-- CreateIndex
CREATE INDEX "school_media_likes_school_id_idx" ON "school_media_likes"("school_id");

-- AddForeignKey
ALTER TABLE "central_media_likes" ADD CONSTRAINT "central_media_likes_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "central_media_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "school_media_likes" ADD CONSTRAINT "school_media_likes_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "school_media_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

