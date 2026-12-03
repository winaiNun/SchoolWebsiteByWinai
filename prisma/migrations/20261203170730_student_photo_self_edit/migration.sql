-- AlterTable
ALTER TABLE "people" ADD COLUMN     "photo_key" VARCHAR(200);

-- AlterTable
ALTER TABLE "school_settings" ADD COLUMN     "student_edit_approval" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "student_edit_fields" TEXT[] DEFAULT ARRAY[]::TEXT[];
