-- Allow EDUCATION_AREA districts to share E-Services with affiliated schools + track provenance
ALTER TABLE "school_e_services"
  ADD COLUMN "share_with_children" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "source_service_id" UUID,
  ADD COLUMN "source_label" VARCHAR(100);

CREATE INDEX "school_e_services_school_id_share_with_children_idx" ON "school_e_services"("school_id", "share_with_children");
