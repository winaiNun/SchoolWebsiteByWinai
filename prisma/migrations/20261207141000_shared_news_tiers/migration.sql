-- Allow EDUCATION_AREA districts to share news posts with affiliated schools
ALTER TABLE "posts"
  ADD COLUMN "share_with_children" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "posts_school_id_share_with_children_idx" ON "posts"("school_id", "share_with_children");

-- Platform-wide central news posts (managed by Super Admin)
CREATE TABLE "central_posts" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "title" VARCHAR(220) NOT NULL,
    "body" TEXT NOT NULL DEFAULT '',
    "cover_key" TEXT,
    "external_url" VARCHAR(600),
    "category" VARCHAR(60) NOT NULL DEFAULT 'ข่าวส่วนกลาง',
    "published" BOOLEAN NOT NULL DEFAULT true,
    "published_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "view_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "central_posts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "central_posts_published_published_at_idx" ON "central_posts"("published", "published_at" DESC);

-- Per-school picks of central news posts (RLS-protected)
CREATE TABLE "school_central_post_picks" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "central_post_id" UUID NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "school_central_post_picks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "school_central_post_picks_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "school_central_post_picks_central_post_id_fkey" FOREIGN KEY ("central_post_id") REFERENCES "central_posts"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "school_central_post_picks_school_id_central_post_id_key" ON "school_central_post_picks"("school_id", "central_post_id");
CREATE INDEX "school_central_post_picks_school_id_enabled_idx" ON "school_central_post_picks"("school_id", "enabled");

-- Per-school picks of parent district shared news posts (RLS-protected)
CREATE TABLE "school_district_post_picks" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "district_post_id" UUID NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "school_district_post_picks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "school_district_post_picks_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "school_district_post_picks_school_id_district_post_id_key" ON "school_district_post_picks"("school_id", "district_post_id");
CREATE INDEX "school_district_post_picks_school_id_enabled_idx" ON "school_district_post_picks"("school_id", "enabled");
