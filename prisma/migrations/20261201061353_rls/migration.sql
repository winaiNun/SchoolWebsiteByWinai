-- Row Level Security for tenant tables.
-- The app connects as app_user (not superuser, not owner-exempt thanks to FORCE).
-- Each query runs inside a transaction that sets either:
--   app.school_id  = '<uuid>'  -> only that school's rows are visible/writable
--   app.bypass_rls = 'on'      -> platform-level access (super admin, domain lookup)
-- With neither set, no rows are visible: forgetting the context fails closed.

CREATE OR REPLACE FUNCTION app_tenant_allowed(row_school_id uuid) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT coalesce(current_setting('app.bypass_rls', true), '') = 'on'
      OR row_school_id = nullif(current_setting('app.school_id', true), '')::uuid
$$;

ALTER TABLE "memberships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "memberships" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "memberships"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "domains" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "domains" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "domains"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));

ALTER TABLE "school_modules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_modules" FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON "school_modules"
  USING (app_tenant_allowed(school_id)) WITH CHECK (app_tenant_allowed(school_id));
