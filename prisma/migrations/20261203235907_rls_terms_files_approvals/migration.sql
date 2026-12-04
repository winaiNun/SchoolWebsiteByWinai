-- RLS for terms / stored_files / approvals (PLAN §18.4, §18.5)
ALTER TABLE "terms" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "terms" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "terms"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "stored_files" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "stored_files" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "stored_files"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "approvals" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "approvals" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "approvals"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

