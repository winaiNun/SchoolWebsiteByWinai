-- AlterTable
ALTER TABLE "academic_course_enrollments" ADD COLUMN     "activity_checks" JSONB;

-- AlterTable
ALTER TABLE "academic_course_offerings" ADD COLUMN     "activity_config" JSONB;
