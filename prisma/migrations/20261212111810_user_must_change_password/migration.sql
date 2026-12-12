-- DropForeignKey
ALTER TABLE "academic_rooms" DROP CONSTRAINT "academic_rooms_owner_staff_id_fkey";

-- AlterTable
ALTER TABLE "academic_attendance_records" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "academic_bell_schedules" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "academic_course_enrollments" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "academic_course_offerings" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "academic_grading_overrides" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "academic_grading_windows" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "academic_programs" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "academic_rooms" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "academic_student_term_evaluations" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "academic_subjects" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "academic_timetable_slots" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "school_faqs" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "school_popups" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "site_daily_visits" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "must_change_password" BOOLEAN NOT NULL DEFAULT false;

-- AddForeignKey
ALTER TABLE "academic_rooms" ADD CONSTRAINT "academic_rooms_owner_staff_id_fkey" FOREIGN KEY ("owner_staff_id") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "academic_attendance_records_offering_id_student_id_date_peri_ke" RENAME TO "academic_attendance_records_offering_id_student_id_date_per_key";

-- RenameIndex
ALTER INDEX "academic_course_enrollments_school_id_year_id_term_number_st_id" RENAME TO "academic_course_enrollments_school_id_year_id_term_number_s_idx";

-- RenameIndex
ALTER INDEX "academic_course_offerings_year_id_term_number_classroom_id_sub_" RENAME TO "academic_course_offerings_year_id_term_number_classroom_id__key";

-- RenameIndex
ALTER INDEX "academic_teacher_unavailabilities_school_id_staff_id_day_of_w_i" RENAME TO "academic_teacher_unavailabilities_school_id_staff_id_day_of_idx";

-- RenameIndex
ALTER INDEX "academic_timetable_slots_school_id_year_id_term_number_class_id" RENAME TO "academic_timetable_slots_school_id_year_id_term_number_clas_idx";

-- RenameIndex
ALTER INDEX "academic_timetable_slots_school_id_year_id_term_number_room_i_i" RENAME TO "academic_timetable_slots_school_id_year_id_term_number_room_idx";

-- RenameIndex
ALTER INDEX "academic_timetable_slots_school_id_year_id_term_number_teacher_" RENAME TO "academic_timetable_slots_school_id_year_id_term_number_teac_idx";

-- RenameIndex
ALTER INDEX "academic_timetable_slots_year_id_term_number_classroom_id_day_p" RENAME TO "academic_timetable_slots_year_id_term_number_classroom_id_d_key";
