-- Tenant mail and LINE keys (Tenant.config.secrets). app_user cannot change Tenant rows, so an
-- owner saves them through this SECURITY DEFINER function. It only works inside the caller's own
-- tenant scope (app.tenant_id) and only for an ACTIVE user who holds OWNER or DATA_ADMIN there.
-- The values arrive already encrypted by the app; the audit row records which part changed, never a value.
--
-- Same file as supabase/migrations/0016_tenant_secrets.sql. Safe to run again.
CREATE OR REPLACE FUNCTION tenant_set_secret(p_tid text, p_user text, p_part text, p_value jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE cfg jsonb;
BEGIN
  IF p_tid IS DISTINCT FROM current_setting('app.tenant_id', true) THEN RAISE EXCEPTION 'secret: wrong tenant'; END IF;
  IF p_part NOT IN ('mail', 'line') THEN RAISE EXCEPTION 'secret: bad part'; END IF;
  IF NOT EXISTS (SELECT 1 FROM "User" u JOIN "AdminRole" a ON a."userId" = u.id AND a."tenantId" = u."tenantId"
    WHERE u.id = p_user AND u."tenantId" = p_tid AND u.status = 'ACTIVE' AND a.role IN ('OWNER', 'DATA_ADMIN')) THEN
    RAISE EXCEPTION 'secret: owner only';
  END IF;
  SELECT coalesce(config, '{}'::jsonb) INTO cfg FROM "Tenant" WHERE id = p_tid FOR UPDATE;
  IF p_value IS NULL THEN
    cfg := jsonb_set(cfg, '{secrets}', coalesce(cfg->'secrets', '{}'::jsonb) - p_part);
  ELSE
    cfg := jsonb_set(cfg, '{secrets}', coalesce(cfg->'secrets', '{}'::jsonb) || jsonb_build_object(p_part, p_value || jsonb_build_object('at', now())));
  END IF;
  UPDATE "Tenant" SET config = cfg, "updatedAt" = now() WHERE id = p_tid;
  INSERT INTO "AuditLog" (id, "tenantId", "actorId", action, target, diff)
  VALUES (substr(md5(random()::text || clock_timestamp()::text), 1, 24), p_tid, p_user,
    CASE WHEN p_value IS NULL THEN 'settings.remove' ELSE 'settings.save' END, 'secret:' || p_part,
    CASE WHEN p_value IS NULL THEN NULL ELSE jsonb_build_object('provider', p_value->>'provider', 'from', p_value->>'from') END);
END $$;
REVOKE ALL ON FUNCTION tenant_set_secret(text, text, text, jsonb) FROM PUBLIC;
DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN GRANT EXECUTE ON FUNCTION tenant_set_secret(text, text, text, jsonb) TO app_user; END IF; END $$;
