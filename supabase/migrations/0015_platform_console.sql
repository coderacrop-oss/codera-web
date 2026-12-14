-- Platform Console: narrow functions that read and change data across tenants.
--
-- app_user cannot read the Platform* tables or change Tenant rows (see rls.sql). The console
-- goes through these SECURITY DEFINER functions instead. Each one checks that p_actor is an
-- enabled PlatformUser (and an OWNER for changes) and writes PlatformAuditLog itself.
-- The app only calls them after it has matched the signed-in Google email to that user.
--
-- Same file as supabase/migrations/0015_platform_console.sql. Safe to run again.

CREATE OR REPLACE FUNCTION platform_actor(p_actor text, p_owner boolean) RETURNS "PlatformUser"
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u "PlatformUser";
BEGIN
  SELECT * INTO u FROM "PlatformUser" WHERE id = p_actor;
  IF u.id IS NULL OR u."disabledAt" IS NOT NULL THEN RAISE EXCEPTION 'platform: not allowed'; END IF;
  IF p_owner AND u.role <> 'OWNER' THEN RAISE EXCEPTION 'platform: owner only'; END IF;
  RETURN u;
END $$;

CREATE OR REPLACE FUNCTION platform_log(p_actor text, p_tid text, p_action text, p_diff jsonb, p_reason text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO "PlatformAuditLog"(id, "actorId", "tenantId", action, diff, reason)
  VALUES (substr(md5(random()::text || clock_timestamp()::text), 1, 24), p_actor, p_tid, p_action, p_diff, p_reason);
$$;

-- Look up the console account for a signed-in email and stamp the login.
CREATE OR REPLACE FUNCTION platform_login(p_email text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE u "PlatformUser";
BEGIN
  SELECT * INTO u FROM "PlatformUser" WHERE email = lower(p_email);
  IF u.id IS NULL THEN RETURN NULL; END IF;
  IF u."disabledAt" IS NOT NULL THEN RETURN jsonb_build_object('disabled', true); END IF;
  UPDATE "PlatformUser" SET "lastLoginAt" = now() WHERE id = u.id;
  RETURN jsonb_build_object('id', u.id, 'email', u.email, 'name', u.name, 'role', u.role);
END $$;

CREATE OR REPLACE FUNCTION platform_overview(p_actor text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM platform_actor(p_actor, false);
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object(
    'id', t.id, 'name', t.name, 'code', t.config->>'orgCode', 'short', t.config->'brand'->>'short',
    'status', t.status, 'reason', t."suspendedReason", 'plan', t.plan, 'createdAt', t."createdAt",
    'active', (SELECT count(*) FROM "Member" m WHERE m."tenantId" = t.id AND m.status = 'ACTIVE' AND m."deletedAt" IS NULL),
    'pending', (SELECT count(*) FROM "SignupRequest" s WHERE s."tenantId" = t.id AND s.decision IS NULL),
    'roster', (SELECT count(*) FROM "RosterHash" r WHERE r."tenantId" = t.id),
    'owners', (SELECT count(*) FROM "AdminRole" a WHERE a."tenantId" = t.id AND a.role = 'OWNER'),
    'domains', coalesce((SELECT jsonb_agg(d.host ORDER BY d.host) FROM "Domain" d WHERE d."tenantId" = t.id), '[]'::jsonb)
  ) ORDER BY t."createdAt") FROM "Tenant" t), '[]'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION platform_tenant(p_actor text, p_tid text, p_reason text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t "Tenant";
BEGIN
  PERFORM platform_actor(p_actor, false);
  SELECT * INTO t FROM "Tenant" WHERE id = p_tid;
  IF t.id IS NULL THEN RETURN NULL; END IF;
  PERFORM platform_log(p_actor, p_tid, 'tenant:view', NULL, coalesce(nullif(p_reason, ''), 'ดูข้อมูลองค์กร'));
  RETURN jsonb_build_object(
    'tenant', jsonb_build_object('id', t.id, 'name', t.name, 'code', t.config->>'orgCode', 'short', t.config->'brand'->>'short',
      'status', t.status, 'reason', t."suspendedReason", 'plan', t.plan, 'createdAt', t."createdAt"),
    'members', coalesce((SELECT jsonb_agg(x ORDER BY x->>'at' DESC) FROM (
      SELECT jsonb_build_object('id', m.id, 'fn', m."firstName", 'ln', m."lastName", 'gen', m.extra->>'gen', 'status', m.status,
        'method', m.extra->>'method', 'at', m."createdAt",
        'roles', coalesce((SELECT jsonb_agg(a.role::text || coalesce(':' || a."unitId", '')) FROM "AdminRole" a WHERE a."tenantId" = t.id AND a."userId" = m."userId"), '[]'::jsonb)) x
      FROM "Member" m WHERE m."tenantId" = t.id AND m."deletedAt" IS NULL ORDER BY m."createdAt" DESC LIMIT 300) q), '[]'::jsonb),
    'pending', coalesce((SELECT jsonb_agg(jsonb_build_object('unit', s."unitId", 'fn', s.submitted->>'fn', 'ln', s.submitted->>'ln', 'at', s."createdAt") ORDER BY s."createdAt")
      FROM "SignupRequest" s WHERE s."tenantId" = t.id AND s.decision IS NULL), '[]'::jsonb),
    'audit', coalesce((SELECT jsonb_agg(x) FROM (SELECT jsonb_build_object('action', l.action, 'target', l.target, 'at', l.at) x
      FROM "AuditLog" l WHERE l."tenantId" = t.id ORDER BY l.at DESC LIMIT 100) q), '[]'::jsonb));
END $$;

-- Open or close a tenant. Only ACTIVE and SUSPENDED are offered; closing needs a reason.
CREATE OR REPLACE FUNCTION platform_set_status(p_actor text, p_tid text, p_status text, p_reason text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE old text;
BEGIN
  PERFORM platform_actor(p_actor, true);
  IF p_status NOT IN ('ACTIVE', 'SUSPENDED') THEN RAISE EXCEPTION 'platform: bad status'; END IF;
  IF p_status <> 'ACTIVE' AND coalesce(trim(p_reason), '') = '' THEN RAISE EXCEPTION 'platform: reason required'; END IF;
  SELECT status::text INTO old FROM "Tenant" WHERE id = p_tid;
  IF old IS NULL THEN RAISE EXCEPTION 'platform: no tenant'; END IF;
  UPDATE "Tenant" SET status = p_status::"TenantStatus", "suspendedReason" = CASE WHEN p_status = 'ACTIVE' THEN NULL ELSE left(p_reason, 200) END, "updatedAt" = now()
  WHERE id = p_tid;
  PERFORM platform_log(p_actor, p_tid, 'tenant:status', jsonb_build_object('from', old, 'to', p_status), nullif(left(p_reason, 200), ''));
END $$;

CREATE OR REPLACE FUNCTION platform_team(p_actor text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM platform_actor(p_actor, false);
  RETURN coalesce((SELECT jsonb_agg(jsonb_build_object('id', id, 'email', email, 'name', name, 'role', role, 'disabled', "disabledAt" IS NOT NULL, 'lastLoginAt', "lastLoginAt") ORDER BY "createdAt")
    FROM "PlatformUser"), '[]'::jsonb);
END $$;

CREATE OR REPLACE FUNCTION platform_team_add(p_actor text, p_email text, p_name text, p_role text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE em text := lower(trim(p_email));
BEGIN
  PERFORM platform_actor(p_actor, true);
  IF em !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN RAISE EXCEPTION 'platform: bad email'; END IF;
  IF EXISTS (SELECT 1 FROM "PlatformUser" WHERE email = em) THEN RAISE EXCEPTION 'platform: exists'; END IF;
  INSERT INTO "PlatformUser"(id, email, name, role) VALUES (substr(md5(random()::text || clock_timestamp()::text), 1, 24), em,
    coalesce(nullif(left(trim(p_name), 80), ''), em), CASE WHEN p_role = 'OWNER' THEN 'OWNER' ELSE 'DEVELOPER' END::"PlatformRole");
  PERFORM platform_log(p_actor, NULL, 'team:add', jsonb_build_object('email', em, 'role', p_role), NULL);
END $$;

CREATE OR REPLACE FUNCTION platform_team_toggle(p_actor text, p_id text, p_disable boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM platform_actor(p_actor, true);
  IF p_id = p_actor THEN RAISE EXCEPTION 'platform: not yourself'; END IF;
  UPDATE "PlatformUser" SET "disabledAt" = CASE WHEN p_disable THEN now() ELSE NULL END WHERE id = p_id;
  PERFORM platform_log(p_actor, NULL, CASE WHEN p_disable THEN 'team:disable' ELSE 'team:enable' END, jsonb_build_object('id', p_id), NULL);
END $$;

CREATE OR REPLACE FUNCTION platform_audit(p_actor text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM platform_actor(p_actor, false);
  RETURN coalesce((SELECT jsonb_agg(x) FROM (SELECT jsonb_build_object('who', coalesce(u.name, '?'), 'tenantId', l."tenantId", 'action', l.action,
      'reason', l.reason, 'diff', l.diff, 'at', l.at) x
    FROM "PlatformAuditLog" l LEFT JOIN "PlatformUser" u ON u.id = l."actorId" ORDER BY l.at DESC LIMIT 200) q), '[]'::jsonb);
END $$;

REVOKE ALL ON FUNCTION platform_actor(text, boolean), platform_log(text, text, text, jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION platform_login(text), platform_overview(text), platform_tenant(text, text, text), platform_set_status(text, text, text, text),
  platform_team(text), platform_team_add(text, text, text, text), platform_team_toggle(text, text, boolean), platform_audit(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION platform_login(text), platform_overview(text), platform_tenant(text, text, text), platform_set_status(text, text, text, text),
  platform_team(text), platform_team_add(text, text, text, text), platform_team_toggle(text, text, boolean), platform_audit(text) TO app_user;
