-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE');

-- CreateEnum
CREATE TYPE "StudentStatus" AS ENUM ('ACTIVE', 'TRANSFERRED_OUT', 'DROPPED_OUT', 'SUSPENDED', 'GRADUATED', 'DISCHARGED', 'DECEASED');

-- CreateEnum
CREATE TYPE "StudentEventKind" AS ENUM ('ENROLLED', 'TRANSFERRED_IN', 'TRANSFERRED_OUT', 'DROPPED_OUT', 'RETURNED', 'SUSPENDED', 'REPEATED', 'CLASS_CHANGED', 'NAME_CHANGED', 'GRADUATED', 'DISCHARGED', 'DECEASED');

-- CreateEnum
CREATE TYPE "ContactRole" AS ENUM ('GUARDIAN', 'FATHER', 'MOTHER');

-- CreateEnum
CREATE TYPE "DmcImportStatus" AS ENUM ('DRAFT', 'CONFIRMED', 'CANCELLED');

-- AlterTable
ALTER TABLE "school_settings" ADD COLUMN     "student_export_groups" TEXT[] DEFAULT ARRAY['general']::TEXT[];

-- CreateTable
CREATE TABLE "academic_years" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "is_current" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "academic_years_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "classrooms" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "year_id" UUID NOT NULL,
    "grade" VARCHAR(4) NOT NULL,
    "room" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "classrooms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "people" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "prefix" TEXT,
    "first_name" TEXT NOT NULL,
    "last_name" TEXT NOT NULL,
    "gender" "Gender",
    "birth_date" DATE,
    "nationality" TEXT,
    "ethnicity" TEXT,
    "religion" TEXT,
    "blood_group" VARCHAR(3),
    "national_id_enc" TEXT,
    "national_id_hash" VARCHAR(64),
    "national_id_last4" VARCHAR(4),
    "house_no" TEXT,
    "moo" TEXT,
    "road" TEXT,
    "subdistrict" TEXT,
    "district" TEXT,
    "province" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "people_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "students" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "person_id" UUID NOT NULL,
    "student_code" VARCHAR(20) NOT NULL,
    "status" "StudentStatus" NOT NULL DEFAULT 'ACTIVE',
    "disadvantages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "students_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_enrollments" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "year_id" UUID NOT NULL,
    "classroom_id" UUID NOT NULL,
    "number" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "student_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_events" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "kind" "StudentEventKind" NOT NULL,
    "date" DATE NOT NULL,
    "note" TEXT,
    "reference" TEXT,
    "import_id" UUID,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_contacts" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "role" "ContactRole" NOT NULL,
    "first_name" TEXT,
    "last_name" TEXT,
    "occupation" TEXT,
    "relation" TEXT,
    "phone" TEXT,

    CONSTRAINT "student_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dmc_imports" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "year_id" UUID,
    "year" INTEGER NOT NULL,
    "round" INTEGER NOT NULL,
    "data_date" DATE NOT NULL,
    "file_name" TEXT NOT NULL,
    "status" "DmcImportStatus" NOT NULL DEFAULT 'DRAFT',
    "rows" JSONB,
    "errors" JSONB,
    "summary" JSONB,
    "created_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmed_at" TIMESTAMP(3),

    CONSTRAINT "dmc_imports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_snapshots" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "import_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "grade" VARCHAR(4) NOT NULL,
    "room" INTEGER NOT NULL,
    "gender" "Gender",
    "age_years" INTEGER,
    "weight_kg" DECIMAL(5,1),
    "height_cm" DECIMAL(5,1),
    "disadvantaged" BOOLEAN NOT NULL DEFAULT false,
    "subdistrict" TEXT,
    "district" TEXT,

    CONSTRAINT "student_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "user_id" TEXT,
    "action" TEXT NOT NULL,
    "detail" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "academic_years_school_id_year_key" ON "academic_years"("school_id", "year");

-- CreateIndex
CREATE INDEX "classrooms_school_id_idx" ON "classrooms"("school_id");

-- CreateIndex
CREATE UNIQUE INDEX "classrooms_year_id_grade_room_key" ON "classrooms"("year_id", "grade", "room");

-- CreateIndex
CREATE UNIQUE INDEX "people_school_id_national_id_hash_key" ON "people"("school_id", "national_id_hash");

-- CreateIndex
CREATE UNIQUE INDEX "students_person_id_key" ON "students"("person_id");

-- CreateIndex
CREATE INDEX "students_school_id_status_idx" ON "students"("school_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "students_school_id_student_code_key" ON "students"("school_id", "student_code");

-- CreateIndex
CREATE INDEX "student_enrollments_school_id_idx" ON "student_enrollments"("school_id");

-- CreateIndex
CREATE INDEX "student_enrollments_classroom_id_idx" ON "student_enrollments"("classroom_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_enrollments_student_id_year_id_key" ON "student_enrollments"("student_id", "year_id");

-- CreateIndex
CREATE INDEX "student_events_school_id_idx" ON "student_events"("school_id");

-- CreateIndex
CREATE INDEX "student_events_student_id_date_idx" ON "student_events"("student_id", "date");

-- CreateIndex
CREATE INDEX "student_contacts_school_id_idx" ON "student_contacts"("school_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_contacts_student_id_role_key" ON "student_contacts"("student_id", "role");

-- CreateIndex
CREATE INDEX "dmc_imports_school_id_status_idx" ON "dmc_imports"("school_id", "status");

-- CreateIndex
CREATE INDEX "student_snapshots_school_id_idx" ON "student_snapshots"("school_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_snapshots_import_id_student_id_key" ON "student_snapshots"("import_id", "student_id");

-- CreateIndex
CREATE INDEX "audit_logs_school_id_created_at_idx" ON "audit_logs"("school_id", "created_at");

-- AddForeignKey
ALTER TABLE "academic_years" ADD CONSTRAINT "academic_years_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "classrooms" ADD CONSTRAINT "classrooms_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "classrooms" ADD CONSTRAINT "classrooms_year_id_fkey" FOREIGN KEY ("year_id") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "people" ADD CONSTRAINT "people_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_year_id_fkey" FOREIGN KEY ("year_id") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_classroom_id_fkey" FOREIGN KEY ("classroom_id") REFERENCES "classrooms"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_events" ADD CONSTRAINT "student_events_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_events" ADD CONSTRAINT "student_events_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_events" ADD CONSTRAINT "student_events_import_id_fkey" FOREIGN KEY ("import_id") REFERENCES "dmc_imports"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_contacts" ADD CONSTRAINT "student_contacts_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_contacts" ADD CONSTRAINT "student_contacts_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dmc_imports" ADD CONSTRAINT "dmc_imports_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dmc_imports" ADD CONSTRAINT "dmc_imports_year_id_fkey" FOREIGN KEY ("year_id") REFERENCES "academic_years"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_snapshots" ADD CONSTRAINT "student_snapshots_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_snapshots" ADD CONSTRAINT "student_snapshots_import_id_fkey" FOREIGN KEY ("import_id") REFERENCES "dmc_imports"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_snapshots" ADD CONSTRAINT "student_snapshots_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
