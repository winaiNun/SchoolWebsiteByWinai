-- Enable and force PostgreSQL Row-Level Security on school_orders
ALTER TABLE "school_orders" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "school_orders" FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON "school_orders"
  USING (
    current_setting('app.bypass_rls', true) = 'on'
    OR school_id = NULLIF(current_setting('app.school_id', true), '')::uuid
  )
  WITH CHECK (
    current_setting('app.bypass_rls', true) = 'on'
    OR school_id = NULLIF(current_setting('app.school_id', true), '')::uuid
  );
