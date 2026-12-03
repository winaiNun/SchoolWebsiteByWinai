-- CreateEnum
CREATE TYPE "StaffStatus" AS ENUM ('PENDING', 'ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "Leadership" AS ENUM ('NONE', 'DIRECTOR', 'DEPUTY', 'ASSISTANT');

-- CreateEnum
CREATE TYPE "OrgUnitKind" AS ENUM ('ADMIN', 'SUBJECT', 'SUPPORT', 'OTHER');

-- CreateEnum
CREATE TYPE "UnitRole" AS ENUM ('HEAD', 'DEPUTY', 'MEMBER');

-- AlterTable
ALTER TABLE "school_settings" ADD COLUMN     "org_chart" JSONB,
ADD COLUMN     "staff_join_approval" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "staff_join_code" VARCHAR(40);

-- CreateTable
CREATE TABLE "staff" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "person_id" UUID NOT NULL,
    "user_id" TEXT,
    "position" VARCHAR(80) NOT NULL,
    "standing" VARCHAR(60),
    "leadership" "Leadership" NOT NULL DEFAULT 'NONE',
    "leadership_title" VARCHAR(120),
    "major" VARCHAR(80),
    "education" VARCHAR(120),
    "phone" VARCHAR(30),
    "email" VARCHAR(120),
    "show_contact" BOOLEAN NOT NULL DEFAULT false,
    "photo_key" VARCHAR(200),
    "status" "StaffStatus" NOT NULL DEFAULT 'ACTIVE',
    "show_in_directory" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "registered_at" TIMESTAMP(3),
    "approved_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "org_units" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "kind" "OrgUnitKind" NOT NULL,
    "description" VARCHAR(300),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "org_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_assignments" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "staff_id" UUID NOT NULL,
    "unit_id" UUID NOT NULL,
    "role" "UnitRole" NOT NULL DEFAULT 'MEMBER',
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "staff_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "staff_person_id_key" ON "staff"("person_id");

-- CreateIndex
CREATE UNIQUE INDEX "staff_user_id_key" ON "staff"("user_id");

-- CreateIndex
CREATE INDEX "staff_school_id_status_idx" ON "staff"("school_id", "status");

-- CreateIndex
CREATE INDEX "org_units_school_id_kind_sort_order_idx" ON "org_units"("school_id", "kind", "sort_order");

-- CreateIndex
CREATE INDEX "staff_assignments_unit_id_idx" ON "staff_assignments"("unit_id");

-- CreateIndex
CREATE UNIQUE INDEX "staff_assignments_staff_id_unit_id_key" ON "staff_assignments"("staff_id", "unit_id");

-- AddForeignKey
ALTER TABLE "staff" ADD CONSTRAINT "staff_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff" ADD CONSTRAINT "staff_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff" ADD CONSTRAINT "staff_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_units" ADD CONSTRAINT "org_units_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_staff_id_fkey" FOREIGN KEY ("staff_id") REFERENCES "staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_assignments" ADD CONSTRAINT "staff_assignments_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "org_units"("id") ON DELETE CASCADE ON UPDATE CASCADE;
