-- RLS for Topic Hub tables (PLAN §18.4)
ALTER TABLE "topic_boards" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "topic_boards" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "topic_boards"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "topic_sections" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "topic_sections" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "topic_sections"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "topic_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "topic_items" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "topic_items"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));
