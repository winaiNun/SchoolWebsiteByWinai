DROP POLICY IF EXISTS tenant_isolation ON "school_orders";
CREATE POLICY tenant_isolation ON "school_orders"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));
