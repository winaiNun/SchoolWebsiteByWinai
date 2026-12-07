-- RLS tenant_isolation for school_central_post_picks and school_district_post_picks
ALTER TABLE "school_central_post_picks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_central_post_picks" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "school_central_post_picks"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "school_district_post_picks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_district_post_picks" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "school_district_post_picks"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));
