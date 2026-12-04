-- Local copy of the production RLS model (supabase/migrations, rls.sql): role app_user,
-- tenant_isolation on every table with "tenantId", Tenant visible by id or by host.
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN CREATE ROLE app_user NOLOGIN NOBYPASSRLS; END IF; END $$;
GRANT USAGE ON SCHEMA public TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT c.table_name FROM information_schema.columns c WHERE c.table_schema = 'public' AND c.column_name = 'tenantId' AND c.table_name NOT IN ('Domain') LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', r.table_name);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', r.table_name);
    EXECUTE format('CREATE POLICY tenant_isolation ON %I TO app_user USING ("tenantId" = current_setting(''app.tenant_id'', true)) WITH CHECK ("tenantId" = current_setting(''app.tenant_id'', true))', r.table_name);
  END LOOP;
END $$;
ALTER TABLE "Domain" ENABLE ROW LEVEL SECURITY;
CREATE POLICY domain_read ON "Domain" FOR SELECT TO app_user USING (true);
REVOKE INSERT, UPDATE, DELETE ON "Domain" FROM app_user;
ALTER TABLE "Tenant" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_self ON "Tenant" FOR SELECT TO app_user
  USING (id = current_setting('app.tenant_id', true) OR id IN (SELECT "tenantId" FROM "Domain" WHERE host = current_setting('app.host', true)));
REVOKE INSERT, UPDATE, DELETE ON "Tenant" FROM app_user;
REVOKE ALL ON "PlatformUser", "PlatformPasskey", "PlatformSession", "PlatformAuditLog", "Impersonation" FROM app_user;
