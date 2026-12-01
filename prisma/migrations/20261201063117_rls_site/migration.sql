-- RLS for website tables (same policy as 20261201061353_rls)
ALTER TABLE "school_settings" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_settings" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "school_settings"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "posts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "posts" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "posts"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));
