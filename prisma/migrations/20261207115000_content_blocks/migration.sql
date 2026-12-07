-- CreateTable: school_content_blocks
CREATE TABLE "school_content_blocks" (
    "id" UUID NOT NULL DEFAULT uuidv7(),
    "school_id" UUID NOT NULL,
    "kind" VARCHAR(24) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "style" VARCHAR(30) NOT NULL DEFAULT 'default',
    "config" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "school_content_blocks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "school_content_blocks_school_id_kind_idx" ON "school_content_blocks"("school_id", "kind");
CREATE INDEX "school_content_blocks_school_id_idx" ON "school_content_blocks"("school_id");

-- AddForeignKey
ALTER TABLE "school_content_blocks" ADD CONSTRAINT "school_content_blocks_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
