-- Content pages P5 (PLAN §21.5): table of contents, page owner, teacher submissions
ALTER TABLE "pages" ADD COLUMN "toc" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "pages" ADD COLUMN "owner_id" TEXT;
ALTER TABLE "pages" ADD COLUMN "submitted" JSONB;
ALTER TABLE "pages" ADD COLUMN "submitted_at" TIMESTAMP(3);
ALTER TABLE "pages" ADD COLUMN "submitted_by_id" TEXT;
-- existing pages were created by admins; leave owner empty (admins edit everything)
