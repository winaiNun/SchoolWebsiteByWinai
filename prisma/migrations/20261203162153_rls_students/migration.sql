-- RLS for student / DMC tables (PLAN §18.4, §19.2)
ALTER TABLE "academic_years" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "academic_years" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "academic_years"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "classrooms" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "classrooms" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "classrooms"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "people" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "people" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "people"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "students" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "students" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "students"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "student_enrollments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "student_enrollments" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "student_enrollments"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "student_events" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "student_events" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "student_events"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "student_contacts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "student_contacts" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "student_contacts"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "dmc_imports" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "dmc_imports" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "dmc_imports"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "student_snapshots" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "student_snapshots" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "student_snapshots"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "audit_logs" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "audit_logs" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "audit_logs"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

-- audit log is append-only for the app
REVOKE UPDATE, DELETE ON "audit_logs" FROM app_user;
