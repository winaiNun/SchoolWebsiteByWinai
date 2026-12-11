-- Per-unit scoring structure + unit scores JSON + Midterm/Final ratio change requests (RLS FORCE)

ALTER TABLE "academic_course_offerings"
  ADD COLUMN IF NOT EXISTS "scoring_config" JSONB;

ALTER TABLE "academic_course_enrollments"
  ADD COLUMN IF NOT EXISTS "unit_scores" JSONB;

CREATE TABLE "academic_score_ratio_requests" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "offering_id" UUID NOT NULL,
    "requested_by_user_id" TEXT,
    "collect_max" INTEGER NOT NULL,
    "midterm_max" INTEGER NOT NULL,
    "final_max" INTEGER NOT NULL,
    "reason" VARCHAR(300),
    "status" VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    "reviewed_by_user_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_score_ratio_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "academic_score_ratio_requests_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_score_ratio_requests_offering_id_fkey" FOREIGN KEY ("offering_id") REFERENCES "academic_course_offerings"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "academic_score_ratio_requests_school_id_status_created_at_idx" ON "academic_score_ratio_requests"("school_id", "status", "created_at");
CREATE INDEX "academic_score_ratio_requests_offering_id_idx" ON "academic_score_ratio_requests"("offering_id");

ALTER TABLE "academic_score_ratio_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "academic_score_ratio_requests" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "academic_score_ratio_requests"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));
