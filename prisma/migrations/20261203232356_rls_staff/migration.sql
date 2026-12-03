-- RLS for staff / org unit tables (PLAN §18.4, §18.5)
ALTER TABLE "staff" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "staff" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "staff"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "org_units" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "org_units" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "org_units"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "staff_assignments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "staff_assignments" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "staff_assignments"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));
