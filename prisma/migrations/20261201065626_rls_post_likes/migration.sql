-- RLS for post_likes (same policy as other tenant tables)
ALTER TABLE "post_likes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "post_likes" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "post_likes"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));
