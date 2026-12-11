-- Phase 6.3A: Student Portal userId, Results Publish Switch, OBEC 2551/2568 Assessments, ปพ. Signatories Config & StudentTermEvaluation (RLS FORCE)

ALTER TABLE "school_settings"
  ADD COLUMN IF NOT EXISTS "academic_doc_config" JSONB;

ALTER TABLE "students"
  ADD COLUMN IF NOT EXISTS "user_id" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "students_user_id_key" ON "students"("user_id");

ALTER TABLE "academic_course_enrollments"
  ADD COLUMN IF NOT EXISTS "assessments" JSONB;

ALTER TABLE "academic_grading_windows"
  ADD COLUMN IF NOT EXISTS "results_published" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "academic_student_term_evaluations" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "year_id" UUID NOT NULL,
    "term_number" INTEGER NOT NULL DEFAULT 1,
    "student_id" UUID NOT NULL,
    "rtw_level" INTEGER,
    "traits_level" INTEGER,
    "traits_detail" JSONB,
    "activities" JSONB,
    "competency_summary" JSONB,
    "homeroom_comment" VARCHAR(500),
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_student_term_evaluations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "academic_student_term_evaluations_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_student_term_evaluations_year_id_fkey" FOREIGN KEY ("year_id") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_student_term_evaluations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "academic_student_term_evaluations_year_id_term_number_stude_key" ON "academic_student_term_evaluations"("year_id", "term_number", "student_id");
CREATE INDEX "academic_student_term_evaluations_school_id_year_id_term_nu_idx" ON "academic_student_term_evaluations"("school_id", "year_id", "term_number");

ALTER TABLE "academic_student_term_evaluations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "academic_student_term_evaluations" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "academic_student_term_evaluations"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));
