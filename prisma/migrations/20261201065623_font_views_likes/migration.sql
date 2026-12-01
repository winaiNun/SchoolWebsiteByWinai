-- AlterTable
ALTER TABLE "posts" ADD COLUMN     "like_count" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "view_count" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "school_settings" ADD COLUMN     "font" TEXT NOT NULL DEFAULT 'sarabun';

-- CreateTable
CREATE TABLE "post_likes" (
    "post_id" UUID NOT NULL,
    "visitor_id" UUID NOT NULL,
    "school_id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "post_likes_pkey" PRIMARY KEY ("post_id","visitor_id")
);

-- CreateIndex
CREATE INDEX "post_likes_school_id_idx" ON "post_likes"("school_id");

-- AddForeignKey
ALTER TABLE "post_likes" ADD CONSTRAINT "post_likes_post_id_fkey" FOREIGN KEY ("post_id") REFERENCES "posts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
