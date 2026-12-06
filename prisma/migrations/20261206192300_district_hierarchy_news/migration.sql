-- CreateEnum
CREATE TYPE "DistrictShareStatus" AS ENUM ('NONE', 'PENDING', 'APPROVED', 'REJECTED');

-- AlterTable: schools
ALTER TABLE "schools" ADD COLUMN "parent_site_id" UUID;

-- AlterTable: posts
ALTER TABLE "posts"
  ADD COLUMN "district_share_status" "DistrictShareStatus" NOT NULL DEFAULT 'NONE',
  ADD COLUMN "district_shared_at" TIMESTAMP(3),
  ADD COLUMN "district_reviewed_at" TIMESTAMP(3),
  ADD COLUMN "district_reviewed_by_id" TEXT;

-- CreateIndex
CREATE INDEX "schools_parent_site_id_idx" ON "schools"("parent_site_id");
CREATE INDEX "posts_district_share_status_published_at_idx" ON "posts"("district_share_status", "published_at" DESC);

-- AddForeignKey
ALTER TABLE "schools"
  ADD CONSTRAINT "schools_parent_site_id_fkey"
  FOREIGN KEY ("parent_site_id") REFERENCES "schools"("id") ON DELETE SET NULL ON UPDATE CASCADE;
