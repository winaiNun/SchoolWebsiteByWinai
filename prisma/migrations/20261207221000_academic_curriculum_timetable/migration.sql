-- Phase 6.1: Academic Division — Curriculum & Timetable (all school tables with RLS FORCE)

ALTER TABLE "school_settings"
  ADD COLUMN IF NOT EXISTS "academic_public_timetable" BOOLEAN NOT NULL DEFAULT true;

-- 1. academic_programs
CREATE TABLE "academic_programs" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "stage" VARCHAR(24) NOT NULL DEFAULT 'PRIMARY',
    "grading_cycle" VARCHAR(20) NOT NULL DEFAULT 'ANNUAL',
    "credit_unit" VARCHAR(16) NOT NULL DEFAULT 'HOURS',
    "description" VARCHAR(400),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_programs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "academic_programs_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "academic_programs_school_id_code_key" ON "academic_programs"("school_id", "code");
CREATE INDEX "academic_programs_school_id_stage_sort_order_idx" ON "academic_programs"("school_id", "stage", "sort_order");

ALTER TABLE "academic_programs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "academic_programs" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "academic_programs"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));

-- 2. academic_subjects
CREATE TABLE "academic_subjects" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "program_id" UUID,
    "code" VARCHAR(30) NOT NULL,
    "name_th" VARCHAR(160) NOT NULL,
    "name_en" VARCHAR(160),
    "subject_group" VARCHAR(32) NOT NULL DEFAULT 'THAI',
    "kind" VARCHAR(20) NOT NULL DEFAULT 'CORE',
    "grade_level" VARCHAR(16) NOT NULL DEFAULT 'P1',
    "credits" DECIMAL(4,2),
    "hours_per_year" INTEGER,
    "hours_per_week" INTEGER NOT NULL DEFAULT 1,
    "description" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_subjects_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "academic_subjects_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_subjects_program_id_fkey" FOREIGN KEY ("program_id") REFERENCES "academic_programs"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "academic_subjects_school_id_code_key" ON "academic_subjects"("school_id", "code");
CREATE INDEX "academic_subjects_school_id_grade_level_subject_group_idx" ON "academic_subjects"("school_id", "grade_level", "subject_group");

ALTER TABLE "academic_subjects" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "academic_subjects" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "academic_subjects"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));

-- 3. academic_course_offerings
CREATE TABLE "academic_course_offerings" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "year_id" UUID NOT NULL,
    "term_number" INTEGER NOT NULL DEFAULT 1,
    "term_id" UUID,
    "classroom_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "teacher_id" UUID,
    "room_name" VARCHAR(60),
    "periods_per_week" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_course_offerings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "academic_course_offerings_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_course_offerings_year_id_fkey" FOREIGN KEY ("year_id") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_course_offerings_term_id_fkey" FOREIGN KEY ("term_id") REFERENCES "terms"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "academic_course_offerings_classroom_id_fkey" FOREIGN KEY ("classroom_id") REFERENCES "classrooms"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_course_offerings_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "academic_subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_course_offerings_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "academic_course_offerings_year_id_term_number_classroom_id_sub_key" ON "academic_course_offerings"("year_id", "term_number", "classroom_id", "subject_id");
CREATE INDEX "academic_course_offerings_school_id_year_id_term_number_idx" ON "academic_course_offerings"("school_id", "year_id", "term_number");
CREATE INDEX "academic_course_offerings_classroom_id_idx" ON "academic_course_offerings"("classroom_id");
CREATE INDEX "academic_course_offerings_teacher_id_idx" ON "academic_course_offerings"("teacher_id");

ALTER TABLE "academic_course_offerings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "academic_course_offerings" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "academic_course_offerings"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));

-- 4. academic_bell_schedules
CREATE TABLE "academic_bell_schedules" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "stage" VARCHAR(24) NOT NULL DEFAULT 'ALL',
    "days" INTEGER[] NOT NULL DEFAULT ARRAY[1, 2, 3, 4, 5],
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_bell_schedules_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "academic_bell_schedules_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "academic_bell_schedules_school_id_is_default_idx" ON "academic_bell_schedules"("school_id", "is_default");

ALTER TABLE "academic_bell_schedules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "academic_bell_schedules" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "academic_bell_schedules"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));

-- 5. academic_bell_periods
CREATE TABLE "academic_bell_periods" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "schedule_id" UUID NOT NULL,
    "period_no" INTEGER NOT NULL,
    "label" VARCHAR(40) NOT NULL,
    "start_time" VARCHAR(5) NOT NULL,
    "end_time" VARCHAR(5) NOT NULL,
    "is_break" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "academic_bell_periods_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "academic_bell_periods_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_bell_periods_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "academic_bell_schedules"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "academic_bell_periods_schedule_id_period_no_key" ON "academic_bell_periods"("schedule_id", "period_no");
CREATE INDEX "academic_bell_periods_school_id_schedule_id_sort_order_idx" ON "academic_bell_periods"("school_id", "schedule_id", "sort_order");

ALTER TABLE "academic_bell_periods" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "academic_bell_periods" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "academic_bell_periods"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));

-- 6. academic_timetable_slots
CREATE TABLE "academic_timetable_slots" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "year_id" UUID NOT NULL,
    "term_number" INTEGER NOT NULL DEFAULT 1,
    "schedule_id" UUID NOT NULL,
    "classroom_id" UUID NOT NULL,
    "offering_id" UUID NOT NULL,
    "teacher_id" UUID,
    "day_of_week" INTEGER NOT NULL,
    "period_no" INTEGER NOT NULL,
    "room_name" VARCHAR(60),
    "note" VARCHAR(120),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_timetable_slots_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "academic_timetable_slots_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_timetable_slots_year_id_fkey" FOREIGN KEY ("year_id") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_timetable_slots_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "academic_bell_schedules"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_timetable_slots_classroom_id_fkey" FOREIGN KEY ("classroom_id") REFERENCES "classrooms"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_timetable_slots_offering_id_fkey" FOREIGN KEY ("offering_id") REFERENCES "academic_course_offerings"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_timetable_slots_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "academic_timetable_slots_year_id_term_number_classroom_id_day_p_key" ON "academic_timetable_slots"("year_id", "term_number", "classroom_id", "day_of_week", "period_no");
CREATE INDEX "academic_timetable_slots_school_id_year_id_term_number_teacher_idx" ON "academic_timetable_slots"("school_id", "year_id", "term_number", "teacher_id", "day_of_week", "period_no");
CREATE INDEX "academic_timetable_slots_school_id_year_id_term_number_class_idx" ON "academic_timetable_slots"("school_id", "year_id", "term_number", "classroom_id");

ALTER TABLE "academic_timetable_slots" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "academic_timetable_slots" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "academic_timetable_slots"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));
