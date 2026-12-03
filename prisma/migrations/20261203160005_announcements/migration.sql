-- CreateEnum
CREATE TYPE "AnnouncementAudience" AS ENUM ('ADMINS', 'MEMBERS');

-- CreateEnum
CREATE TYPE "AnnouncementEventKind" AS ENUM ('VIEW', 'CLICK', 'DISMISS');

-- CreateTable
CREATE TABLE "announcements" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "image_key" TEXT,
    "button_text" TEXT,
    "link" TEXT,
    "published" BOOLEAN NOT NULL DEFAULT false,
    "starts_at" TIMESTAMP(3),
    "ends_at" TIMESTAMP(3),
    "priority" INTEGER NOT NULL DEFAULT 0,
    "dismissible" BOOLEAN NOT NULL DEFAULT true,
    "audience" "AnnouncementAudience" NOT NULL DEFAULT 'ADMINS',
    "province_codes" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "area_ids" UUID[] DEFAULT ARRAY[]::UUID[],
    "affiliations" "SchoolAffiliation"[] DEFAULT ARRAY[]::"SchoolAffiliation"[],
    "missing_module" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "announcements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "announcement_events" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "announcement_id" UUID NOT NULL,
    "user_id" TEXT NOT NULL,
    "kind" "AnnouncementEventKind" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "announcement_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "announcement_events_school_id_idx" ON "announcement_events"("school_id");

-- CreateIndex
CREATE UNIQUE INDEX "announcement_events_announcement_id_user_id_kind_key" ON "announcement_events"("announcement_id", "user_id", "kind");

-- AddForeignKey
ALTER TABLE "announcement_events" ADD CONSTRAINT "announcement_events_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_events" ADD CONSTRAINT "announcement_events_announcement_id_fkey" FOREIGN KEY ("announcement_id") REFERENCES "announcements"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "announcement_events" ADD CONSTRAINT "announcement_events_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS: events belong to one school (announcements itself is platform-level)
ALTER TABLE "announcement_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "announcement_events" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "announcement_events"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));
