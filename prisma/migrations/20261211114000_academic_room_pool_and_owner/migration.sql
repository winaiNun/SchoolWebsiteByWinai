-- Add Room Pool & Room Owner support for flexible department buildings (e.g. Math building with owner + floating teachers)
ALTER TABLE "academic_rooms"
  ADD COLUMN IF NOT EXISTS "subject_group" VARCHAR(32),
  ADD COLUMN IF NOT EXISTS "owner_staff_id" UUID REFERENCES "staff"("id") ON DELETE SET NULL;

ALTER TABLE "academic_course_offerings"
  ADD COLUMN IF NOT EXISTS "room_pool" VARCHAR(64);
