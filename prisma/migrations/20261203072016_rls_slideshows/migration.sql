-- RLS for slideshow tables (same policy as other tenant tables)
ALTER TABLE "slideshows" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "slideshows" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "slideshows"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "slides" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "slides" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "slides"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));
