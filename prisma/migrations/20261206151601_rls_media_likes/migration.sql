-- RLS for school_media_likes (PLAN §18.4)
ALTER TABLE "school_media_likes" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_media_likes" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "school_media_likes"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));
