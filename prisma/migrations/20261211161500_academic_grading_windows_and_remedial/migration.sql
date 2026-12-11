-- Grading Windows (Global per term) + Per-Teacher/Per-Offering Overrides + Remedial Exam fields (RLS FORCE)

ALTER TABLE "academic_course_enrollments"
  ADD COLUMN IF NOT EXISTS "original_grade" VARCHAR(8),
  ADD COLUMN IF NOT EXISTS "remedial_score" DECIMAL(5,2),
  ADD COLUMN IF NOT EXISTS "remedial_grade" VARCHAR(8),
  ADD COLUMN IF NOT EXISTS "remedial_round" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "remedial_note" VARCHAR(160),
  ADD COLUMN IF NOT EXISTS "remedial_at" TIMESTAMP(3);

CREATE TABLE "academic_grading_windows" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "year_id" UUID NOT NULL,
    "term_number" INTEGER NOT NULL DEFAULT 1,
    "collect_open" BOOLEAN NOT NULL DEFAULT true,
    "midterm_open" BOOLEAN NOT NULL DEFAULT false,
    "final_open" BOOLEAN NOT NULL DEFAULT false,
    "remedial_open" BOOLEAN NOT NULL DEFAULT false,
    "updated_by_id" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_grading_windows_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "academic_grading_windows_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_grading_windows_year_id_fkey" FOREIGN KEY ("year_id") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "academic_grading_windows_year_id_term_number_key" ON "academic_grading_windows"("year_id", "term_number");
CREATE INDEX "academic_grading_windows_school_id_year_id_term_number_idx" ON "academic_grading_windows"("school_id", "year_id", "term_number");

ALTER TABLE "academic_grading_windows" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "academic_grading_windows" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "academic_grading_windows"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));

CREATE TABLE "academic_grading_overrides" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "year_id" UUID NOT NULL,
    "term_number" INTEGER NOT NULL DEFAULT 1,
    "staff_id" UUID,
    "offering_id" UUID,
    "collect_open" BOOLEAN,
    "midterm_open" BOOLEAN,
    "final_open" BOOLEAN,
    "remedial_open" BOOLEAN,
    "expires_at" TIMESTAMP(3),
    "note" VARCHAR(200),
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_grading_overrides_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "academic_grading_overrides_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_grading_overrides_year_id_fkey" FOREIGN KEY ("year_id") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "academic_grading_overrides_school_id_year_id_term_number_st_idx" ON "academic_grading_overrides"("school_id", "year_id", "term_number", "staff_id");
CREATE INDEX "academic_grading_overrides_school_id_year_id_term_number_of_idx" ON "academic_grading_overrides"("school_id", "year_id", "term_number", "offering_id");

ALTER TABLE "academic_grading_overrides" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "academic_grading_overrides" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "academic_grading_overrides"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));
