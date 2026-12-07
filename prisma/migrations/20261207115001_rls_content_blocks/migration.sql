-- Enable and force PostgreSQL Row-Level Security on school_content_blocks
ALTER TABLE "school_content_blocks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_content_blocks" FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON "school_content_blocks"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));
