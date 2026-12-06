-- Enable and force PostgreSQL Row-Level Security on school_e_services
ALTER TABLE "school_e_services" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_e_services" FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON "school_e_services"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));
