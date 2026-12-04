-- RLS for content pages (PLAN §18.4, §21)
ALTER TABLE "pages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pages" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "pages"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "page_revisions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "page_revisions" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "page_revisions"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));
