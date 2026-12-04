-- CreateEnum
CREATE TYPE "FileVisibility" AS ENUM ('PUBLIC', 'PRIVATE');

-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- AlterEnum
ALTER TYPE "DmcImportStatus" ADD VALUE 'UNDONE';

-- AlterTable
ALTER TABLE "academic_years" ADD COLUMN     "setup" JSONB;

-- AlterTable
ALTER TABLE "dmc_imports" ADD COLUMN     "undo" JSONB,
ADD COLUMN     "undone_at" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "terms" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "year_id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "terms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stored_files" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "key" VARCHAR(200) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "mime" VARCHAR(120) NOT NULL,
    "size" INTEGER NOT NULL,
    "visibility" "FileVisibility" NOT NULL DEFAULT 'PUBLIC',
    "module" VARCHAR(40) NOT NULL,
    "ref_id" VARCHAR(60),
    "uploaded_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stored_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approvals" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "module" VARCHAR(40) NOT NULL,
    "ref_id" VARCHAR(60) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "href" VARCHAR(300),
    "status" "ApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "requested_by_id" TEXT,
    "approver_id" TEXT,
    "approver_role" VARCHAR(20) NOT NULL DEFAULT 'SCHOOL_ADMIN',
    "decided_by_id" TEXT,
    "decided_at" TIMESTAMP(3),
    "comment" VARCHAR(1000),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "approvals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "terms_year_id_number_key" ON "terms"("year_id", "number");

-- CreateIndex
CREATE INDEX "stored_files_school_id_module_ref_id_idx" ON "stored_files"("school_id", "module", "ref_id");

-- CreateIndex
CREATE UNIQUE INDEX "stored_files_school_id_key_key" ON "stored_files"("school_id", "key");

-- CreateIndex
CREATE INDEX "approvals_school_id_status_idx" ON "approvals"("school_id", "status");

-- CreateIndex
CREATE INDEX "approvals_school_id_module_ref_id_idx" ON "approvals"("school_id", "module", "ref_id");

-- AddForeignKey
ALTER TABLE "terms" ADD CONSTRAINT "terms_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "terms" ADD CONSTRAINT "terms_year_id_fkey" FOREIGN KEY ("year_id") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stored_files" ADD CONSTRAINT "stored_files_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approvals" ADD CONSTRAINT "approvals_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
