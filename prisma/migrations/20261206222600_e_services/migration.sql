-- CreateTable: central_e_services
CREATE TABLE "central_e_services" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "title" VARCHAR(80) NOT NULL,
    "description" VARCHAR(200),
    "category" VARCHAR(60) NOT NULL DEFAULT 'บริการทั่วไป',
    "icon_type" VARCHAR(12) NOT NULL DEFAULT 'ICON',
    "icon_name" VARCHAR(40) NOT NULL DEFAULT 'globe',
    "icon_color" VARCHAR(20) NOT NULL DEFAULT '#2563eb',
    "icon_key" VARCHAR(200),
    "url" VARCHAR(600) NOT NULL,
    "access_mode" VARCHAR(20) NOT NULL DEFAULT 'PUBLIC',
    "open_new_tab" BOOLEAN NOT NULL DEFAULT false,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "central_e_services_pkey" PRIMARY KEY ("id")
);

-- CreateTable: school_e_services
CREATE TABLE "school_e_services" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "central_service_id" UUID,
    "title" VARCHAR(80) NOT NULL,
    "description" VARCHAR(200),
    "category" VARCHAR(60) NOT NULL DEFAULT 'บริการทั่วไป',
    "icon_type" VARCHAR(12) NOT NULL DEFAULT 'ICON',
    "icon_name" VARCHAR(40) NOT NULL DEFAULT 'globe',
    "icon_color" VARCHAR(20) NOT NULL DEFAULT '#2563eb',
    "icon_key" VARCHAR(200),
    "icon_is_platform" BOOLEAN NOT NULL DEFAULT false,
    "url" VARCHAR(600) NOT NULL,
    "access_mode" VARCHAR(20) NOT NULL DEFAULT 'PUBLIC',
    "open_new_tab" BOOLEAN NOT NULL DEFAULT false,
    "show_on_home" BOOLEAN NOT NULL DEFAULT true,
    "show_in_popup" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "school_e_services_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "central_e_services_active_sort_order_idx" ON "central_e_services"("active", "sort_order");
CREATE INDEX "school_e_services_school_id_enabled_sort_order_idx" ON "school_e_services"("school_id", "enabled", "sort_order");
CREATE INDEX "school_e_services_school_id_idx" ON "school_e_services"("school_id");

-- AddForeignKey
ALTER TABLE "school_e_services" ADD CONSTRAINT "school_e_services_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "school_e_services" ADD CONSTRAINT "school_e_services_central_service_id_fkey" FOREIGN KEY ("central_service_id") REFERENCES "central_e_services"("id") ON DELETE SET NULL ON UPDATE CASCADE;
