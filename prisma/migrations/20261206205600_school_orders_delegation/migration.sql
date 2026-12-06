-- AlterTable: school_settings
ALTER TABLE "school_settings" ADD COLUMN "orders_thai_numerals" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable: memberships
ALTER TABLE "memberships" ADD COLUMN "delegated_modules" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- CreateTable: school_orders
CREATE TABLE "school_orders" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "order_number" VARCHAR(40) NOT NULL,
    "order_year" INTEGER NOT NULL,
    "order_date" DATE NOT NULL,
    "title" VARCHAR(250) NOT NULL,
    "category" VARCHAR(80) NOT NULL DEFAULT 'บริหารทั่วไป',
    "drive_url" VARCHAR(600),
    "file_key" VARCHAR(200),
    "file_name" VARCHAR(200),
    "note" VARCHAR(500),
    "numeral_mode" VARCHAR(12) NOT NULL DEFAULT 'INHERIT',
    "published" BOOLEAN NOT NULL DEFAULT true,
    "view_count" INTEGER NOT NULL DEFAULT 0,
    "created_by_user_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "school_orders_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "school_orders_school_id_published_order_year_order_date_idx" ON "school_orders"("school_id", "published", "order_year" DESC, "order_date" DESC);
CREATE INDEX "school_orders_school_id_idx" ON "school_orders"("school_id");

-- AddForeignKey
ALTER TABLE "school_orders" ADD CONSTRAINT "school_orders_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
