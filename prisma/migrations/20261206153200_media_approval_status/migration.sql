-- CreateEnum
CREATE TYPE "MediaApprovalStatus" AS ENUM ('APPROVED', 'PENDING', 'REJECTED');

-- AlterTable
ALTER TABLE "school_media_items" ADD COLUMN     "approval_status" "MediaApprovalStatus" NOT NULL DEFAULT 'APPROVED',
ADD COLUMN     "review_note" VARCHAR(300),
ADD COLUMN     "reviewed_at" TIMESTAMP(3),
ADD COLUMN     "reviewed_by_user_id" TEXT;

