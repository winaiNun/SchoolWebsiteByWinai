-- GPAX Profile Fields + Student Profile Requests + Academic Phase 6.2 (Course Enrollment, Attendance, Gradebook ปพ.5)

-- 1. GPAX / ปพ.1 fields on people, students, student_contacts
ALTER TABLE "people"
  ADD COLUMN IF NOT EXISTS "first_name_en" TEXT,
  ADD COLUMN IF NOT EXISTS "last_name_en" TEXT,
  ADD COLUMN IF NOT EXISTS "phone" TEXT,
  ADD COLUMN IF NOT EXISTS "email" TEXT;

ALTER TABLE "students"
  ADD COLUMN IF NOT EXISTS "previous_school" TEXT,
  ADD COLUMN IF NOT EXISTS "profile_verified_at" TIMESTAMP(3);

ALTER TABLE "student_contacts"
  ADD COLUMN IF NOT EXISTS "prefix" TEXT,
  ADD COLUMN IF NOT EXISTS "national_id_enc" TEXT,
  ADD COLUMN IF NOT EXISTS "national_id_hash" VARCHAR(64),
  ADD COLUMN IF NOT EXISTS "national_id_last4" VARCHAR(4);

-- 2. student_profile_requests (RLS FORCE)
CREATE TABLE "student_profile_requests" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "requested_by_user_id" TEXT,
    "status" VARCHAR(16) NOT NULL DEFAULT 'PENDING',
    "payload" JSONB NOT NULL,
    "note" VARCHAR(300),
    "reviewed_by_user_id" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_profile_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "student_profile_requests_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "student_profile_requests_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "student_profile_requests_school_id_status_created_at_idx" ON "student_profile_requests"("school_id", "status", "created_at");
CREATE INDEX "student_profile_requests_student_id_idx" ON "student_profile_requests"("student_id");

ALTER TABLE "student_profile_requests" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "student_profile_requests" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "student_profile_requests"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));

-- 3. academic_course_enrollments (RLS FORCE)
CREATE TABLE "academic_course_enrollments" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "year_id" UUID NOT NULL,
    "term_number" INTEGER NOT NULL DEFAULT 1,
    "offering_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "status" VARCHAR(16) NOT NULL DEFAULT 'ENROLLED',
    "score_collect" DECIMAL(5,2),
    "score_midterm" DECIMAL(5,2),
    "score_final" DECIMAL(5,2),
    "score_total" DECIMAL(5,2),
    "grade" VARCHAR(8),
    "grade_point" DECIMAL(3,2),
    "locked" BOOLEAN NOT NULL DEFAULT false,
    "note" VARCHAR(120),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_course_enrollments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "academic_course_enrollments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_course_enrollments_year_id_fkey" FOREIGN KEY ("year_id") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_course_enrollments_offering_id_fkey" FOREIGN KEY ("offering_id") REFERENCES "academic_course_offerings"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_course_enrollments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "academic_course_enrollments_offering_id_student_id_key" ON "academic_course_enrollments"("offering_id", "student_id");
CREATE INDEX "academic_course_enrollments_school_id_year_id_term_number_st_idx" ON "academic_course_enrollments"("school_id", "year_id", "term_number", "student_id");
CREATE INDEX "academic_course_enrollments_school_id_offering_id_idx" ON "academic_course_enrollments"("school_id", "offering_id");

ALTER TABLE "academic_course_enrollments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "academic_course_enrollments" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "academic_course_enrollments"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));

-- 4. academic_attendance_records (RLS FORCE)
CREATE TABLE "academic_attendance_records" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "offering_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "period_no" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(16) NOT NULL DEFAULT 'PRESENT',
    "note" VARCHAR(120),
    "recorded_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_attendance_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "academic_attendance_records_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_attendance_records_offering_id_fkey" FOREIGN KEY ("offering_id") REFERENCES "academic_course_offerings"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_attendance_records_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "academic_attendance_records_offering_id_student_id_date_peri_key" ON "academic_attendance_records"("offering_id", "student_id", "date", "period_no");
CREATE INDEX "academic_attendance_records_school_id_offering_id_date_idx" ON "academic_attendance_records"("school_id", "offering_id", "date");
CREATE INDEX "academic_attendance_records_school_id_student_id_idx" ON "academic_attendance_records"("school_id", "student_id");

ALTER TABLE "academic_attendance_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "academic_attendance_records" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "academic_attendance_records"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));
