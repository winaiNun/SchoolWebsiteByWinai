-- CreateTable
CREATE TABLE "classroom_advisors" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "classroom_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "slot" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "classroom_advisors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_attendance_months" (
    "school_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "month" DATE NOT NULL,
    "days" CHAR(31) NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daily_attendance_months_pkey" PRIMARY KEY ("student_id","month")
);

-- CreateTable
CREATE TABLE "daily_room_checks" (
    "school_id" UUID NOT NULL,
    "classroom_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "total" SMALLINT NOT NULL,
    "present" SMALLINT NOT NULL,
    "late" SMALLINT NOT NULL,
    "absent" SMALLINT NOT NULL,
    "sick" SMALLINT NOT NULL,
    "leave" SMALLINT NOT NULL,
    "activity" SMALLINT NOT NULL,
    "method" VARCHAR(12) NOT NULL DEFAULT 'TEACHER',
    "checked_by_id" TEXT,
    "checked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daily_room_checks_pkey" PRIMARY KEY ("classroom_id","date")
);

-- CreateTable
CREATE TABLE "daily_attendance_notes" (
    "school_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "note" VARCHAR(120) NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daily_attendance_notes_pkey" PRIMARY KEY ("student_id","date")
);

-- CreateTable
CREATE TABLE "daily_attendance_settings" (
    "school_id" UUID NOT NULL,
    "line_up_time" VARCHAR(5) NOT NULL DEFAULT '07:45',
    "late_after" VARCHAR(5) NOT NULL DEFAULT '08:00',
    "remind_after" VARCHAR(5) NOT NULL DEFAULT '08:30',
    "school_days" INTEGER[] DEFAULT ARRAY[1, 2, 3, 4, 5]::INTEGER[],
    "edit_days" SMALLINT NOT NULL DEFAULT 7,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "daily_attendance_settings_pkey" PRIMARY KEY ("school_id")
);

-- CreateIndex
CREATE INDEX "classroom_advisors_school_id_idx" ON "classroom_advisors"("school_id");

-- CreateIndex
CREATE INDEX "classroom_advisors_staff_id_idx" ON "classroom_advisors"("staff_id");

-- CreateIndex
CREATE UNIQUE INDEX "classroom_advisors_classroom_id_slot_key" ON "classroom_advisors"("classroom_id", "slot");

-- CreateIndex
CREATE UNIQUE INDEX "classroom_advisors_classroom_id_staff_id_key" ON "classroom_advisors"("classroom_id", "staff_id");

-- CreateIndex
CREATE INDEX "daily_attendance_months_school_id_month_idx" ON "daily_attendance_months"("school_id", "month");

-- CreateIndex
CREATE INDEX "daily_room_checks_school_id_date_idx" ON "daily_room_checks"("school_id", "date");

-- CreateIndex
CREATE INDEX "daily_attendance_notes_school_id_date_idx" ON "daily_attendance_notes"("school_id", "date");

-- AddForeignKey
ALTER TABLE "classroom_advisors" ADD CONSTRAINT "classroom_advisors_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "classroom_advisors" ADD CONSTRAINT "classroom_advisors_classroom_id_fkey" FOREIGN KEY ("classroom_id") REFERENCES "classrooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "classroom_advisors" ADD CONSTRAINT "classroom_advisors_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_attendance_months" ADD CONSTRAINT "daily_attendance_months_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_attendance_months" ADD CONSTRAINT "daily_attendance_months_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_room_checks" ADD CONSTRAINT "daily_room_checks_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_room_checks" ADD CONSTRAINT "daily_room_checks_classroom_id_fkey" FOREIGN KEY ("classroom_id") REFERENCES "classrooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_attendance_notes" ADD CONSTRAINT "daily_attendance_notes_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_attendance_notes" ADD CONSTRAINT "daily_attendance_notes_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_attendance_settings" ADD CONSTRAINT "daily_attendance_settings_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- RLS (PLAN §18.4)
ALTER TABLE "classroom_advisors" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "classroom_advisors" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "classroom_advisors"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));

-- RLS (PLAN §18.4)
ALTER TABLE "daily_attendance_months" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "daily_attendance_months" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "daily_attendance_months"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));

-- RLS (PLAN §18.4)
ALTER TABLE "daily_room_checks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "daily_room_checks" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "daily_room_checks"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));

-- RLS (PLAN §18.4)
ALTER TABLE "daily_attendance_notes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "daily_attendance_notes" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "daily_attendance_notes"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));

-- RLS (PLAN §18.4)
ALTER TABLE "daily_attendance_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "daily_attendance_settings" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "daily_attendance_settings"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));
