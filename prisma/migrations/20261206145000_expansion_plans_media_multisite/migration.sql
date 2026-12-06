-- CreateEnum
CREATE TYPE "SiteType" AS ENUM ('SCHOOL', 'EDUCATION_AREA', 'ORGANIZATION', 'PERSONAL');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('ACTIVE', 'GRACE', 'EXPIRED', 'CANCELED');

-- CreateEnum
CREATE TYPE "EntitlementKind" AS ENUM ('MODULE', 'MEDIA_ITEM', 'MEDIA_COLLECTION');

-- CreateEnum
CREATE TYPE "MediaAccessTier" AS ENUM ('FREE', 'PLAN', 'PAID');

-- CreateEnum
CREATE TYPE "MediaItemKind" AS ENUM ('DOCUMENT', 'VIDEO', 'INTERACTIVE', 'IMAGE', 'AUDIO', 'LINK');

-- CreateEnum
CREATE TYPE "MediaVisibility" AS ENUM ('PUBLIC', 'MEMBERS');

-- AlterTable
ALTER TABLE "schools" ADD COLUMN     "site_type" "SiteType" NOT NULL DEFAULT 'SCHOOL',
ADD COLUMN     "slug" VARCHAR(60);

-- CreateTable
CREATE TABLE "plans" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(300),
    "rank" INTEGER NOT NULL DEFAULT 0,
    "storage_quota_mb" INTEGER NOT NULL DEFAULT 1024,
    "included_modules" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_subscriptions" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "status" "SubscriptionStatus" NOT NULL DEFAULT 'ACTIVE',
    "starts_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ends_at" TIMESTAMP(3),
    "grace_ends_at" TIMESTAMP(3),
    "note" VARCHAR(500),
    "updated_by_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "school_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_entitlements" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "kind" "EntitlementKind" NOT NULL,
    "target_id" VARCHAR(80) NOT NULL,
    "granted_by_user_id" TEXT,
    "starts_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ends_at" TIMESTAMP(3),
    "note" VARCHAR(500),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "school_entitlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "central_media_collections" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "slug" VARCHAR(80) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "description" VARCHAR(500),
    "cover_key" TEXT,
    "access_tier" "MediaAccessTier" NOT NULL DEFAULT 'FREE',
    "min_plan_rank" INTEGER NOT NULL DEFAULT 0,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "central_media_collections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "central_media_items" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "collection_id" UUID,
    "title" VARCHAR(200) NOT NULL,
    "summary" VARCHAR(500),
    "kind" "MediaItemKind" NOT NULL DEFAULT 'DOCUMENT',
    "category" VARCHAR(80),
    "subject_group" VARCHAR(80),
    "grade_levels" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "cover_key" TEXT,
    "file_key" TEXT,
    "external_url" VARCHAR(500),
    "preview_url" VARCHAR(500),
    "access_tier" "MediaAccessTier" NOT NULL DEFAULT 'FREE',
    "min_plan_rank" INTEGER NOT NULL DEFAULT 0,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "central_media_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_media_items" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "summary" VARCHAR(500),
    "kind" "MediaItemKind" NOT NULL DEFAULT 'DOCUMENT',
    "category" VARCHAR(80),
    "subject_group" VARCHAR(80),
    "grade_levels" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "cover_key" TEXT,
    "file_key" TEXT,
    "external_url" VARCHAR(500),
    "visibility" "MediaVisibility" NOT NULL DEFAULT 'PUBLIC',
    "published" BOOLEAN NOT NULL DEFAULT true,
    "created_by_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "school_media_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "school_central_media_picks" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "central_media_id" UUID NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "custom_label" VARCHAR(120),
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "school_central_media_picks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "plans_code_key" ON "plans"("code");

-- CreateIndex
CREATE UNIQUE INDEX "school_subscriptions_school_id_key" ON "school_subscriptions"("school_id");

-- CreateIndex
CREATE INDEX "school_subscriptions_plan_id_idx" ON "school_subscriptions"("plan_id");

-- CreateIndex
CREATE INDEX "school_subscriptions_ends_at_idx" ON "school_subscriptions"("ends_at");

-- CreateIndex
CREATE INDEX "school_entitlements_school_id_kind_idx" ON "school_entitlements"("school_id", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "school_entitlements_school_id_kind_target_id_key" ON "school_entitlements"("school_id", "kind", "target_id");

-- CreateIndex
CREATE UNIQUE INDEX "central_media_collections_slug_key" ON "central_media_collections"("slug");

-- CreateIndex
CREATE INDEX "central_media_collections_published_sort_order_idx" ON "central_media_collections"("published", "sort_order");

-- CreateIndex
CREATE INDEX "central_media_items_published_access_tier_idx" ON "central_media_items"("published", "access_tier");

-- CreateIndex
CREATE INDEX "central_media_items_collection_id_idx" ON "central_media_items"("collection_id");

-- CreateIndex
CREATE INDEX "school_media_items_school_id_published_created_at_idx" ON "school_media_items"("school_id", "published", "created_at");

-- CreateIndex
CREATE INDEX "school_central_media_picks_school_id_enabled_sort_order_idx" ON "school_central_media_picks"("school_id", "enabled", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "school_central_media_picks_school_id_central_media_id_key" ON "school_central_media_picks"("school_id", "central_media_id");

-- CreateIndex
CREATE UNIQUE INDEX "schools_slug_key" ON "schools"("slug");

-- AddForeignKey
ALTER TABLE "school_subscriptions" ADD CONSTRAINT "school_subscriptions_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "school_subscriptions" ADD CONSTRAINT "school_subscriptions_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "school_entitlements" ADD CONSTRAINT "school_entitlements_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "central_media_items" ADD CONSTRAINT "central_media_items_collection_id_fkey" FOREIGN KEY ("collection_id") REFERENCES "central_media_collections"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "school_media_items" ADD CONSTRAINT "school_media_items_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "school_central_media_picks" ADD CONSTRAINT "school_central_media_picks_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "school_central_media_picks" ADD CONSTRAINT "school_central_media_picks_central_media_id_fkey" FOREIGN KEY ("central_media_id") REFERENCES "central_media_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

