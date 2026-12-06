-- RLS for subscriptions, entitlements and school media library (PLAN §18.4, ARCHITECTURE-EXPANSION §4)
ALTER TABLE "school_subscriptions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_subscriptions" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "school_subscriptions"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "school_entitlements" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_entitlements" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "school_entitlements"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "school_media_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_media_items" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "school_media_items"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "school_central_media_picks" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_central_media_picks" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "school_central_media_picks"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));
