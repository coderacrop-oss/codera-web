// Alumni API (Edge Function บนโปรเจกต์ alumni-platform)
// ตัวตน: Google ผ่าน Supabase Auth ของโปรเจกต์ dera-ai (ตัวเดียวกับ /plan/) ตรวจ token กับ /auth/v1/user ทุกคำขอ
// ข้อมูล: ตาราง Tenant/User/Member/... ของ alumni-platform ด้วย service role และกรอง tenantId ทุก query
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const AUTH_URL = "https://hegvgpqqtbzzgoiquryz.supabase.co";
const AUTH_KEY = "sb_publishable_ifwCZHnnt79VZxE1T6YuiA_T0ucgwRt";
const ALLOWED = ["https://coderasolutions.org", "http://localhost:8765"];
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

class E extends Error { constructor(public code: number, m: string) { super(m); } }
const cors = (o: string | null) => ({
  "Access-Control-Allow-Origin": o && ALLOWED.includes(o) ? o : ALLOWED[0],
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const id = () => crypto.randomUUID().replace(/-/g, "").slice(0, 25);
const clean = (s: unknown, n = 120) => String(s ?? "").trim().slice(0, n);
const now = () => new Date().toISOString();
async function must(q: any, msg = "บันทึกไม่สำเร็จ ลองใหม่") { const { error } = await q; if (error) { console.error(error); throw new E(500, msg); } }

// รหัสนิสิตจุฬาฯ 10 หลัก: YY 3 NNNNN FF · FF 23 = คณะวิทยาศาสตร์
function sidOk(sid: string, entryYear: number, rule: any) {
  if (!/^\d{10}$/.test(sid)) return false;
  return sid.slice(0, 2) === String(entryYear).slice(-2) && sid[2] === (rule?.levelDigit?.value ?? "3") && sid.slice(-2) === (rule?.facultyCode?.value ?? "23");
}

async function authUser(req: Request) {
  const h = req.headers.get("authorization") || "";
  if (!h.startsWith("Bearer ")) throw new E(401, "ต้องเข้าสู่ระบบด้วย Google");
  const r = await fetch(AUTH_URL + "/auth/v1/user", { headers: { Authorization: h, apikey: AUTH_KEY } });
  if (!r.ok) throw new E(401, "เซสชันหมดอายุ เข้าสู่ระบบใหม่");
  const u = await r.json();
  if (!u?.id || !u?.email) throw new E(401, "บัญชี Google ไม่ถูกต้อง");
  return { sub: u.id as string, email: String(u.email).toLowerCase(), name: u.user_metadata?.full_name || u.user_metadata?.name || "", avatar: u.user_metadata?.avatar_url || "" };
}
async function tenantByCode(code: string) {
  const c = clean(code, 20).toUpperCase();
  if (!c) throw new E(400, "ใส่รหัสองค์กร");
  const { data } = await db.from("Tenant").select("id,name,status,config").eq("config->>orgCode", c).maybeSingle();
  if (!data || !["ACTIVE", "SUSPENDED_READONLY"].includes(data.status)) throw new E(404, "ไม่พบองค์กรนี้");
  return data;
}
async function ctx(t: any, a: any) {
  const { data: u } = await db.from("User").select("id,status,email").eq("tenantId", t.id).eq("authSub", a.sub).maybeSingle();
  if (!u) return { u: null, m: null, roles: [] as any[] };
  const { data: m } = await db.from("Member").select("id,firstName,lastName,headline,status,extra").eq("tenantId", t.id).eq("userId", u.id).maybeSingle();
  const { data: roles } = await db.from("AdminRole").select("role,unitId").eq("tenantId", t.id).eq("userId", u.id);
  return { u, m, roles: roles || [] };
}
const isOwner = (roles: any[]) => roles.some((r) => r.role === "OWNER" || r.role === "DATA_ADMIN");
const leadUnits = (roles: any[]) => roles.filter((r) => r.role === "UNIT_ADMIN").map((r) => r.unitId);
const genOf = (unitId: string) => +String(unitId).split("-g")[1];
function pub(m: any, viewerGen: number | null) {
  const x = m.extra || {};
  return { id: m.id, fn: m.firstName, ln: m.lastName, gen: x.gen, title: x.title || "", company: x.company || "", avatar: x.avatar || "",
    phone: viewerGen && viewerGen === x.gen ? x.phone || "" : "", status: m.status };
}
function requireActive(c: any) { if (!c.u || c.u.status !== "ACTIVE") throw new E(403, "บัญชียังไม่ได้รับการยืนยัน"); }
function requireAdmin(c: any, gen?: number) {
  requireActive(c);
  if (isOwner(c.roles)) return;
  if (gen && leadUnits(c.roles).some((u: string) => genOf(u) === gen)) return;
  throw new E(403, "เฉพาะผู้ดูแลหรือผู้นำรุ่น");
}

async function handle(body: any, a: any) {
  const t = await tenantByCode(body.org);
  const cfg = t.config || {};
  const base = cfg.orgLevels?.[0]?.fromEntryYear?.base ?? 2535;
  const recentFrom = cfg.signup?.memberId?.recentFromEntryYear ?? 2562;
  const org = { code: cfg.orgCode, name: t.name, short: cfg.brand?.short || cfg.orgCode, base, recentFrom, idLabel: cfg.signup?.memberId?.label || "รหัสสมาชิก" };
  const c = await ctx(t, a);
  const myGen = c.m?.extra?.gen ?? null;

  switch (body.action) {
    case "me": {
      let pending = 0;
      if (c.u?.status === "ACTIVE" && (isOwner(c.roles) || leadUnits(c.roles).length)) {
        let qb = db.from("SignupRequest").select("id", { count: "exact", head: true }).eq("tenantId", t.id).is("decision", null);
        if (!isOwner(c.roles)) qb = qb.in("unitId", leadUnits(c.roles));
        const { count } = await qb;
        pending = count || 0;
      }
      return { org, user: c.u ? { status: c.u.status } : null, member: c.m ? pub(c.m, myGen) : null,
        sid: c.m?.extra?.sid || "", method: c.m?.extra?.method || "", owner: isOwner(c.roles), leads: leadUnits(c.roles).map(genOf), pending };
    }
    case "join": {
      if (c.u && c.u.status !== "REJECTED") throw new E(409, "บัญชีนี้สมัครแล้ว");
      const fn = clean(body.fn, 60), ln = clean(body.ln, 60);
      if (!fn || !ln) throw new E(400, "ใส่ชื่อและนามสกุล");
      let gen = 0, status = "PENDING", method = "", match = "NONE", invite: any = null;
      const sid = clean(body.sid, 10);
      if (body.method === "code") {
        const code = clean(body.code, 20).toUpperCase();
        const { data: ic } = await db.from("InviteCode").select("*").eq("tenantId", t.id).eq("code", code).maybeSingle();
        if (!ic || ic.usedBy || new Date(ic.expiresAt) < new Date()) throw new E(400, "รหัสนี้ใช้ไม่ได้ หมดอายุ หรือถูกใช้แล้ว");
        invite = ic; gen = genOf(ic.unitId); status = "ACTIVE"; method = "รหัสจากผู้นำรุ่น " + code; match = "EXACT";
      } else {
        gen = +body.gen;
        if (!(gen >= 1 && base + gen <= 2700)) throw new E(400, "เลือกรุ่น");
        if (!sidOk(sid, base + gen, cfg.signup?.memberId?.rule)) throw new E(400, "รหัสนิสิตไม่ตรงกับรุ่นหรือคณะ");
        const { data: dup } = await db.from("Member").select("id").eq("tenantId", t.id).eq("rosterKey", sid).neq("id", c.m?.id || "-").maybeSingle();
        if (dup) throw new E(409, "รหัสนิสิตนี้มีคนใช้สมัครแล้ว ติดต่อผู้ดูแล");
        const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${t.id}:${sid}`));
        const hash = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
        const { data: rh } = await db.from("RosterHash").select("gen").eq("tenantId", t.id).eq("hash", hash).maybeSingle();
        if (rh && (!rh.gen || rh.gen === gen)) { status = "ACTIVE"; match = "EXACT"; method = "รหัสนิสิต · ตรงรายชื่อ"; }
        else method = "รหัสนิสิต (รอผู้ดูแลตรวจ)";
      }
      // ชุมชนใหม่ที่ยังไม่มีผู้ดูแล: คนแรกที่สมัครเป็นผู้ดูแลสูงสุด
      const { count: owners } = await db.from("AdminRole").select("id", { count: "exact", head: true }).eq("tenantId", t.id).eq("role", "OWNER");
      const first = !owners;
      if (first) { status = "ACTIVE"; method += " · ผู้ดูแลคนแรก"; }
      const unitId = `${t.id}-g${gen}`;
      const uid = c.u?.id || id();
      if (c.u) await must(db.from("User").update({ status, updatedAt: now() }).eq("id", uid));
      else {
        const { error } = await db.from("User").insert({ id: uid, tenantId: t.id, email: a.email, authSub: a.sub, status, emailVerifiedAt: now(), updatedAt: now() });
        if (error) throw new E(409, "สมัครด้วยอีเมลนี้แล้ว");
      }
      const mid = c.m?.id || id();
      const extra = { gen, sid: sid || "", method, avatar: a.avatar, title: "", company: "", phone: "" };
      if (c.m) await must(db.from("Member").update({ firstName: fn, lastName: ln, status, extra, rosterKey: sid || null, updatedAt: now() }).eq("id", mid));
      else await must(db.from("Member").insert({ id: mid, tenantId: t.id, userId: uid, status, rosterKey: sid || null, firstName: fn, lastName: ln, extra, updatedAt: now() }), "รหัสนิสิตนี้มีคนใช้สมัครแล้ว ติดต่อผู้ดูแล");
      await db.from("MemberUnit").delete().eq("memberId", mid);
      await must(db.from("MemberUnit").insert({ memberId: mid, unitId, tenantId: t.id, primary: true, verified: status === "ACTIVE" }));
      await must(db.from("SignupRequest").upsert({ id: id(), tenantId: t.id, userId: uid, unitId, match, submitted: { fn, ln, gen, sid, method: body.method },
        decision: status === "ACTIVE" ? "approved" : null, decidedAt: status === "ACTIVE" ? now() : null, decidedBy: status === "ACTIVE" ? (invite?.createdBy || "system") : null, reason: null }, { onConflict: "userId" }));
      if (invite) await db.from("InviteCode").update({ usedBy: uid, usedAt: now() }).eq("tenantId", t.id).eq("code", invite.code);
      if (first) await must(db.from("AdminRole").insert({ id: id(), tenantId: t.id, userId: uid, role: "OWNER", grantedBy: "bootstrap" }));
      await db.from("ConsentRecord").insert({ id: id(), tenantId: t.id, userId: uid, kind: "pdpa", version: "2026-12", granted: true });
      await db.from("AuditLog").insert({ id: id(), tenantId: t.id, actorId: uid, action: "signup", target: "user:" + uid, diff: { method: body.method, gen, status } });
      return { ok: true, status };
    }
    case "dir": {
      requireActive(c);
      const q = clean(body.q, 60).toLowerCase();
      let qb = db.from("Member").select("id,firstName,lastName,status,extra,searchText").eq("tenantId", t.id).eq("status", "ACTIVE").order("firstName").limit(200);
      if (q) qb = qb.ilike("searchText", `%${q.replace(/[%_]/g, "")}%`);
      if (body.gen) qb = qb.eq("extra->>gen", String(+body.gen));
      const { data } = await qb;
      return { items: (data || []).map((m) => pub(m, myGen)) };
    }
    case "gens": {
      requireActive(c);
      const { data } = await db.from("Member").select("extra").eq("tenantId", t.id).eq("status", "ACTIVE");
      const counts: Record<number, number> = {};
      (data || []).forEach((m: any) => { const g = m.extra?.gen; if (g) counts[g] = (counts[g] || 0) + 1; });
      return { counts, total: (data || []).length };
    }
    case "profile": {
      if (!c.m) throw new E(404, "ยังไม่ได้สมัคร");
      const fn = clean(body.fn, 60), ln = clean(body.ln, 60);
      if (!fn || !ln) throw new E(400, "ใส่ชื่อและนามสกุล");
      const extra = { ...(c.m.extra || {}), title: clean(body.title, 80), company: clean(body.company, 80), phone: clean(body.phone, 20).replace(/[^\d+ -]/g, "") };
      await must(db.from("Member").update({ firstName: fn, lastName: ln, headline: [extra.title, extra.company].filter(Boolean).join(" · ") || null, extra, updatedAt: now() }).eq("id", c.m.id));
      await db.rpc("refresh_member_search", { mid: c.m.id });
      return { ok: true };
    }
    case "newCode": {
      const gen = +body.gen || myGen;
      requireAdmin(c, gen);
      const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const prefix = (cfg.signup?.leaderCode?.prefix || "CS");
      let code = "";
      for (let tries = 0; tries < 5; tries++) {
        const r = crypto.getRandomValues(new Uint8Array(4));
        code = `${prefix}${gen}-` + Array.from(r, (b) => A[b % A.length]).join("");
        const { error } = await db.from("InviteCode").insert({ code, tenantId: t.id, unitId: `${t.id}-g${gen}`, createdBy: c.u!.id, expiresAt: new Date(Date.now() + 7 * 864e5).toISOString() });
        if (!error) break;
        code = "";
      }
      if (!code) throw new E(500, "สร้างรหัสไม่สำเร็จ ลองใหม่");
      await db.from("AuditLog").insert({ id: id(), tenantId: t.id, actorId: c.u!.id, action: "invite:create", target: "code:" + code });
      return { code, gen, expiresInDays: 7 };
    }
    case "myCodes": {
      requireActive(c);
      const { data } = await db.from("InviteCode").select("code,unitId,usedAt,expiresAt,createdAt").eq("tenantId", t.id).eq("createdBy", c.u!.id).order("createdAt", { ascending: false }).limit(20);
      return { items: (data || []).map((x) => ({ code: x.code, gen: genOf(x.unitId), used: !!x.usedAt, expired: new Date(x.expiresAt) < new Date() })) };
    }
    case "pending": {
      requireActive(c);
      const owner = isOwner(c.roles), leads = leadUnits(c.roles);
      if (!owner && !leads.length) throw new E(403, "เฉพาะผู้ดูแลหรือผู้นำรุ่น");
      let qb = db.from("SignupRequest").select("userId,unitId,submitted,createdAt").eq("tenantId", t.id).is("decision", null).order("createdAt");
      if (!owner) qb = qb.in("unitId", leads);
      const { data } = await qb;
      const ids = (data || []).map((r) => r.userId);
      const { data: users } = ids.length ? await db.from("User").select("id,email").in("id", ids) : { data: [] as any[] };
      return { items: (data || []).map((r) => ({ userId: r.userId, gen: genOf(r.unitId), ...r.submitted, email: users?.find((u: any) => u.id === r.userId)?.email || "", at: r.createdAt })) };
    }
    case "decide": {
      const { data: sr } = await db.from("SignupRequest").select("userId,unitId,decision").eq("tenantId", t.id).eq("userId", clean(body.userId, 40)).maybeSingle();
      if (!sr) throw new E(404, "ไม่พบคำขอ");
      requireAdmin(c, genOf(sr.unitId));
      if (sr.decision) throw new E(409, "คำขอนี้ตัดสินแล้ว");
      const ok = !!body.approve, st = ok ? "ACTIVE" : "REJECTED";
      await db.from("User").update({ status: st, updatedAt: now() }).eq("tenantId", t.id).eq("id", sr.userId);
      await db.from("Member").update({ status: ok ? "ACTIVE" : "PENDING", updatedAt: now() }).eq("tenantId", t.id).eq("userId", sr.userId);
      if (ok) { const { data: dm } = await db.from("Member").select("id").eq("tenantId", t.id).eq("userId", sr.userId).maybeSingle();
        if (dm) await db.from("MemberUnit").update({ verified: true }).eq("memberId", dm.id).eq("unitId", sr.unitId); }
      await db.from("SignupRequest").update({ decision: ok ? "approved" : "rejected", decidedBy: c.u!.id, decidedAt: now(), reason: clean(body.reason, 200) || null }).eq("tenantId", t.id).eq("userId", sr.userId);
      await db.from("AuditLog").insert({ id: id(), tenantId: t.id, actorId: c.u!.id, action: ok ? "signup:approve" : "signup:reject", target: "user:" + sr.userId });
      return { ok: true };
    }
    case "setLeader": {
      requireActive(c);
      if (!isOwner(c.roles)) throw new E(403, "เฉพาะผู้ดูแลสูงสุด");
      const { data: m } = await db.from("Member").select("userId,extra").eq("tenantId", t.id).eq("id", clean(body.memberId, 40)).maybeSingle();
      if (!m?.userId) throw new E(404, "ไม่พบสมาชิก");
      const unitId = `${t.id}-g${m.extra?.gen}`;
      if (body.on) await db.from("AdminRole").upsert({ id: id(), tenantId: t.id, userId: m.userId, role: "UNIT_ADMIN", unitId, grantedBy: c.u!.id }, { onConflict: "tenantId,userId,role,unitId", ignoreDuplicates: true });
      else await db.from("AdminRole").delete().eq("tenantId", t.id).eq("userId", m.userId).eq("role", "UNIT_ADMIN").eq("unitId", unitId);
      await db.from("AuditLog").insert({ id: id(), tenantId: t.id, actorId: c.u!.id, action: body.on ? "role:grant" : "role:revoke", target: "user:" + m.userId, diff: { role: "UNIT_ADMIN", unitId } });
      return { ok: true };
    }
    case "leaders": {
      requireActive(c);
      const { data } = await db.from("AdminRole").select("userId,unitId,role").eq("tenantId", t.id).in("role", ["UNIT_ADMIN", "OWNER"]);
      const uids = (data || []).map((r) => r.userId);
      const { data: ms } = uids.length ? await db.from("Member").select("id,userId").eq("tenantId", t.id).in("userId", uids) : { data: [] as any[] };
      return { items: (data || []).map((r) => ({ memberId: ms?.find((m: any) => m.userId === r.userId)?.id, gen: r.unitId ? genOf(r.unitId) : null, role: r.role })) };
    }
  }
  throw new E(400, "unknown action");
}

Deno.serve(async (req) => {
  const h = cors(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  try {
    if (req.method !== "POST") throw new E(405, "POST only");
    const a = await authUser(req);
    const body = await req.json().catch(() => ({}));
    const out = await handle(body, a);
    return new Response(JSON.stringify(out), { headers: { ...h, "Content-Type": "application/json" } });
  } catch (e) {
    const code = e instanceof E ? e.code : 500;
    if (!(e instanceof E)) console.error(e);
    return new Response(JSON.stringify({ error: e instanceof E ? e.message : "ระบบขัดข้อง ลองใหม่" }), { status: code, headers: { ...h, "Content-Type": "application/json" } });
  }
});
