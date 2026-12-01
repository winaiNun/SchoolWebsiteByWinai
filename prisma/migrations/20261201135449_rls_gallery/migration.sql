-- RLS for gallery tables (same policy as other tenant tables)
ALTER TABLE "albums" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "albums" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "albums"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "album_photos" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "album_photos" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "album_photos"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));
