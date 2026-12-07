-- Welcome / Announcement Popup Modal per school (with district sharing)
CREATE TABLE "school_popups" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "media_kind" VARCHAR(16) NOT NULL DEFAULT 'IMAGE',
    "image_key" VARCHAR(255),
    "video_key" VARCHAR(255),
    "youtube_url" VARCHAR(500),
    "aspect_ratio" VARCHAR(10) NOT NULL DEFAULT '4:5',
    "link_url" VARCHAR(500),
    "link_label" VARCHAR(80),
    "frequency" VARCHAR(16) NOT NULL DEFAULT 'daily',
    "starts_at" VARCHAR(10),
    "ends_at" VARCHAR(10),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "share_with_children" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "school_popups_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "school_popups_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "school_popups_school_id_active_sort_order_idx" ON "school_popups"("school_id", "active", "sort_order");
CREATE INDEX "school_popups_school_id_share_with_children_idx" ON "school_popups"("school_id", "share_with_children");

ALTER TABLE "school_popups" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_popups" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "school_popups"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));

-- Public Q&A / FAQ per school (with visitor moderation and district sharing)
CREATE TABLE "school_faqs" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "category" VARCHAR(60) NOT NULL DEFAULT 'ทั่วไป',
    "question" VARCHAR(300) NOT NULL,
    "answer" TEXT,
    "status" VARCHAR(16) NOT NULL DEFAULT 'PUBLISHED',
    "asked_by_name" VARCHAR(80),
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "share_with_children" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "school_faqs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "school_faqs_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "school_faqs_school_id_status_pinned_sort_order_idx" ON "school_faqs"("school_id", "status", "pinned", "sort_order");
CREATE INDEX "school_faqs_school_id_share_with_children_idx" ON "school_faqs"("school_id", "share_with_children");

ALTER TABLE "school_faqs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_faqs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "school_faqs"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));
