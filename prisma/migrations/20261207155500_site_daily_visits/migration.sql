-- Lightweight daily rollup visitor stats per site (max 365 rows/year/site)
CREATE TABLE "site_daily_visits" (
    "school_id" UUID NOT NULL,
    "visit_date" DATE NOT NULL,
    "views" INTEGER NOT NULL DEFAULT 0,
    "visitors" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "site_daily_visits_pkey" PRIMARY KEY ("school_id", "visit_date"),
    CONSTRAINT "site_daily_visits_school_id_fkey" FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "site_daily_visits_school_id_visit_date_idx" ON "site_daily_visits"("school_id", "visit_date" DESC);

ALTER TABLE "site_daily_visits" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "site_daily_visits" FORCE ROW LEVEL SECURITY;
CREATE POLICY "tenant_isolation" ON "site_daily_visits"
  FOR ALL
  USING (app_tenant_allowed(school_id))
  WITH CHECK (app_tenant_allowed(school_id));
