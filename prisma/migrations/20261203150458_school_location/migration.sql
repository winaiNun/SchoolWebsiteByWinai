-- CreateEnum
CREATE TYPE "SchoolAffiliation" AS ENUM ('OBEC', 'LOCAL_GOV', 'PRIVATE', 'BPP', 'OTHER');

-- CreateEnum
CREATE TYPE "SchoolSize" AS ENUM ('SMALL', 'MEDIUM', 'LARGE', 'XLARGE');

-- CreateEnum
CREATE TYPE "EducationAreaKind" AS ENUM ('PRIMARY', 'SECONDARY', 'OTHER');

-- AlterTable
ALTER TABLE "schools" ADD COLUMN     "address_line" TEXT,
ADD COLUMN     "affiliation" "SchoolAffiliation",
ADD COLUMN     "coordinator_email" TEXT,
ADD COLUMN     "coordinator_name" TEXT,
ADD COLUMN     "coordinator_phone" TEXT,
ADD COLUMN     "education_area_id" UUID,
ADD COLUMN     "extra" JSONB,
ADD COLUMN     "latitude" DECIMAL(9,6),
ADD COLUMN     "levels" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "longitude" DECIMAL(9,6),
ADD COLUMN     "postcode" VARCHAR(5),
ADD COLUMN     "province_code" INTEGER,
ADD COLUMN     "size" "SchoolSize",
ADD COLUMN     "subdistrict_code" INTEGER;

-- CreateTable
CREATE TABLE "provinces" (
    "code" INTEGER NOT NULL,
    "name_th" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,

    CONSTRAINT "provinces_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "districts" (
    "code" INTEGER NOT NULL,
    "province_code" INTEGER NOT NULL,
    "name_th" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,

    CONSTRAINT "districts_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "subdistricts" (
    "code" INTEGER NOT NULL,
    "district_code" INTEGER NOT NULL,
    "name_th" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "postcode" VARCHAR(5),

    CONSTRAINT "subdistricts_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "education_areas" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "kind" "EducationAreaKind" NOT NULL,
    "name" TEXT NOT NULL,
    "province_code" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "education_areas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "districts_province_code_idx" ON "districts"("province_code");

-- CreateIndex
CREATE INDEX "subdistricts_district_code_idx" ON "subdistricts"("district_code");

-- CreateIndex
CREATE UNIQUE INDEX "education_areas_name_key" ON "education_areas"("name");

-- CreateIndex
CREATE INDEX "schools_province_code_idx" ON "schools"("province_code");

-- CreateIndex
CREATE INDEX "schools_education_area_id_idx" ON "schools"("education_area_id");

-- AddForeignKey
ALTER TABLE "schools" ADD CONSTRAINT "schools_subdistrict_code_fkey" FOREIGN KEY ("subdistrict_code") REFERENCES "subdistricts"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schools" ADD CONSTRAINT "schools_province_code_fkey" FOREIGN KEY ("province_code") REFERENCES "provinces"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schools" ADD CONSTRAINT "schools_education_area_id_fkey" FOREIGN KEY ("education_area_id") REFERENCES "education_areas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "districts" ADD CONSTRAINT "districts_province_code_fkey" FOREIGN KEY ("province_code") REFERENCES "provinces"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subdistricts" ADD CONSTRAINT "subdistricts_district_code_fkey" FOREIGN KEY ("district_code") REFERENCES "districts"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "education_areas" ADD CONSTRAINT "education_areas_province_code_fkey" FOREIGN KEY ("province_code") REFERENCES "provinces"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- Geography is platform reference data: the app may read it but never change it
REVOKE INSERT, UPDATE, DELETE ON "provinces", "districts", "subdistricts" FROM app_user;
