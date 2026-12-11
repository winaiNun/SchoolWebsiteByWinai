-- Phase 6.1.5: Academic Rooms, Teacher Unavailabilities, Subject Constraints, and Slot Locking (RLS FORCE)

ALTER TABLE "academic_subjects"
  ADD COLUMN IF NOT EXISTS "block_size" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "preferred_time" VARCHAR(16) NOT NULL DEFAULT 'ANY',
  ADD COLUMN IF NOT EXISTS "max_per_day" INTEGER NOT NULL DEFAULT 1;

-- 1. academic_rooms
CREATE TABLE "academic_rooms" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "building" VARCHAR(60),
    "room_type" VARCHAR(24) NOT NULL DEFAULT 'CLASSROOM',
    "capacity" INTEGER,
    "shared" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_rooms_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "academic_rooms_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "academic_rooms_school_id_code_key" ON "academic_rooms"("school_id", "code");
CREATE INDEX "academic_rooms_school_id_room_type_active_idx" ON "academic_rooms"("school_id", "room_type", "active");

ALTER TABLE "academic_rooms" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "academic_rooms" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "academic_rooms"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));

-- 2. academic_teacher_unavailabilities
CREATE TABLE "academic_teacher_unavailabilities" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "day_of_week" INTEGER NOT NULL,
    "start_time" VARCHAR(5) NOT NULL,
    "end_time" VARCHAR(5) NOT NULL,
    "reason" VARCHAR(120) NOT NULL DEFAULT 'ประชุม/ไม่สะดวกสอน',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_teacher_unavailabilities_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "academic_teacher_unavailabilities_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "academic_teacher_unavailabilities_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "academic_teacher_unavailabilities_school_id_staff_id_day_of_w_idx" ON "academic_teacher_unavailabilities"("school_id", "staff_id", "day_of_week");

ALTER TABLE "academic_teacher_unavailabilities" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "academic_teacher_unavailabilities" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "academic_teacher_unavailabilities"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));

-- 3. Link room_id + is_locked on course offerings and timetable slots
ALTER TABLE "academic_course_offerings"
  ADD COLUMN IF NOT EXISTS "room_id" UUID,
  ADD CONSTRAINT "academic_course_offerings_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "academic_rooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "academic_timetable_slots"
  ADD COLUMN IF NOT EXISTS "room_id" UUID,
  ADD COLUMN IF NOT EXISTS "is_locked" BOOLEAN NOT NULL DEFAULT false,
  ADD CONSTRAINT "academic_timetable_slots_room_id_fkey" FOREIGN KEY ("room_id") REFERENCES "academic_rooms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "academic_timetable_slots_school_id_year_id_term_number_room_i_idx" ON "academic_timetable_slots"("school_id", "year_id", "term_number", "room_id", "day_of_week", "period_no");
