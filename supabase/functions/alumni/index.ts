// Alumni API (Edge Function บนโปรเจกต์ alumni-platform)
// ตัวตน: Google ผ่าน Supabase Auth ของโปรเจกต์ dera-ai (ตัวเดียวกับ /plan/) ตรวจ token กับ /auth/v1/user ทุกคำขอ
// ข้อมูล: ตารางของ alumni-platform ด้วย service role และกรอง tenantId ทุก query
// action ขึ้นต้นด้วย "c." = Platform Console (เฉพาะทีม Codera ในตาราง PlatformUser)
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const AUTH_URL = "https://hegvgpqqtbzzgoiquryz.supabase.co";
const AUTH_KEY = "sb_publishable_ifwCZHnnt79VZxE1T6YuiA_T0ucgwRt";
const ym = (v: unknown) => { const x = String(v ?? ""); return /^\d{4}-\d{2}$/.test(x) ? `${x}-01` : /^\d{4}$/.test(x) ? `${x}-01-01` : null; };
const ALLOWED = ["https://coderasolutions.org", "http://localhost:8765"];
const SB_URL = Deno.env.get("SUPABASE_URL")!;
const RESEND = Deno.env.get("RESEND_API_KEY") || "";
const RESEND_FROM = Deno.env.get("RESEND_FROM") || "Alumni <no-reply@coderasolutions.org>";
const db = createClient(SB_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

class E extends Error { constructor(public code: number, m: string) { super(m); } }
const cors = (o: string | null) => ({
  "Access-Control-Allow-Origin": o && ALLOWED.includes(o) ? o : ALLOWED[0],
  "Access-Control-Allow-Headers": "authorization, content-type, x-test-key, x-test-sub, x-test-email",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});
const id = () => crypto.randomUUID().replace(/-/g, "").slice(0, 25);
const clean = (s: unknown, n = 120) => String(s ?? "").trim().slice(0, n);
const now = () => new Date().toISOString();
async function must(q: any, msg = "บันทึกไม่สำเร็จ ลองใหม่") { const r = await q; if (r.error) { console.error(r.error); throw new E(500, msg); } return r.data; }
async function sha(s: string) { const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)); return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join(""); }
let SECRETS: Record<string, string> | null = null;
async function secret(n: string) {
  if (!SECRETS) { const { data } = await db.from("AppSecret").select("name,value"); SECRETS = Object.fromEntries((data || []).map((r: any) => [r.name, r.value])); }
  return SECRETS![n] || "";
}
const VIS = ["PUBLIC_MEMBERS", "SAME_UNIT", "ADMINS", "HIDDEN"];
const vis = (v: unknown, d = "SAME_UNIT") => (VIS.includes(String(v)) ? String(v) : d);
const CONTACT_KINDS = ["phone", "line", "email", "linkedin", "facebook", "instagram", "website"];
// ตรวจชนิดรูปจาก magic bytes (ไม่เชื่อนามสกุล) รับ JPG PNG WebP ไม่เกิน 5 MB
function imgBytes(data: unknown) {
  const bytes = Uint8Array.from(atob(String(data || "").replace(/^data:image\/\w+;base64,/, "")), (ch) => ch.charCodeAt(0));
  if (bytes.length < 100) throw new E(400, "ไฟล์รูปไม่ถูกต้อง");
  if (bytes.length > 5 * 1024 * 1024) throw new E(400, "รูปใหญ่เกิน 5 MB");
  const b = bytes;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { bytes, ext: "jpg", type: "image/jpeg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { bytes, ext: "png", type: "image/png" };
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { bytes, ext: "webp", type: "image/webp" };
  throw new E(400, "รองรับเฉพาะรูป JPG PNG หรือ WebP");
}
const avatarUrl = (key: string | null, fallback = "") => (key ? `${SB_URL}/storage/v1/object/public/avatars/${key}` : fallback);

// ---------- รหัสสมาชิก ----------
// รูปแบบ chula: 10 หลัก YY L NNNNN FF (YY = ปีที่เข้า, L = ระดับ, FF = คณะ) · ไม่มี rule = ข้อความ 3–30 ตัว
function sidOk(sid: string, entryYear: number, rule: any) {
  if (!rule?.facultyCode) return /^[A-Za-z0-9-]{3,30}$/.test(sid);
  if (!/^\d{10}$/.test(sid)) return false;
  return sid.slice(0, 2) === String(entryYear).slice(-2) && sid[2] === (rule?.levelDigit?.value ?? "3") && sid.slice(-2) === rule.facultyCode.value;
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
// เงื่อนไขการใช้งานและนโยบายความเป็นส่วนตัว: เปลี่ยนฉบับเมื่อไหร่ สมาชิกทุกคนต้องกดยอมรับใหม่
const TERMS_VER = "2026-12-04";
async function termsAccepted(tid: string, uid: string) {
  const { data } = await db.from("ConsentRecord").select("kind,granted").eq("tenantId", tid).eq("userId", uid).eq("version", TERMS_VER).in("kind", ["terms", "privacy"]).eq("granted", true);
  return new Set((data || []).map((r: any) => r.kind)).size === 2;
}
async function recordTerms(tid: string, uid: string, ip: string | null) {
  const at = now();
  await must(db.from("ConsentRecord").insert(["terms", "privacy"].map((kind) => ({ id: id(), tenantId: tid, userId: uid, kind, version: TERMS_VER, granted: true, at, ip }))));
}
async function ctx(t: any, a: any) {
  const { data: u } = await db.from("User").select("id,status,email").eq("tenantId", t.id).eq("authSub", a.sub).maybeSingle();
  if (!u) return { u: null, m: null, roles: [] as any[] };
  const { data: m } = await db.from("Member").select("id,firstName,lastName,nickname,headline,about,city,avatarKey,status,extra,listed,visibility").eq("tenantId", t.id).eq("userId", u.id).maybeSingle();
  const { data: roles } = await db.from("AdminRole").select("role,unitId").eq("tenantId", t.id).eq("userId", u.id);
  return { u, m, roles: roles || [] };
}
const isOwner = (roles: any[]) => roles.some((r) => r.role === "OWNER" || r.role === "DATA_ADMIN");
const leadUnits = (roles: any[]) => roles.filter((r) => r.role === "UNIT_ADMIN").map((r) => r.unitId);
const genOf = (unitId: string) => +String(unitId).split("-g")[1];
function canSee(v: string, c: any, targetGen: number, self: boolean) {
  if (self) return true;
  if (v === "HIDDEN") return false;
  if (isOwner(c.roles)) return true;
  if (v === "ADMINS") return leadUnits(c.roles).some((u: string) => genOf(u) === targetGen);
  if (v === "SAME_UNIT") return (c.m?.extra?.gen ?? null) === targetGen || leadUnits(c.roles).some((u: string) => genOf(u) === targetGen);
  return true;
}
function pub(m: any) {
  const x = m.extra || {};
  return { id: m.id, fn: m.firstName, ln: m.lastName, nick: m.nickname || "", gen: x.gen, title: x.title || "", company: x.company || "", city: m.city || "", avatar: avatarUrl(m.avatarKey, x.avatar || ""), status: m.status };
}
function requireActive(c: any) { if (!c.u || c.u.status !== "ACTIVE") throw new E(403, "บัญชียังไม่ได้รับการยืนยัน"); }
function requireAdmin(c: any, gen?: number) {
  requireActive(c);
  if (isOwner(c.roles)) return;
  if (gen && leadUnits(c.roles).some((u: string) => genOf(u) === gen)) return;
  throw new E(403, "เฉพาะผู้ดูแลหรือผู้นำรุ่น");
}
function requireOwner(c: any) { requireActive(c); if (!isOwner(c.roles)) throw new E(403, "เฉพาะผู้ดูแลสูงสุด"); }
const audit = (t: any, c: any, action: string, target: string, diff?: any) =>
  db.from("AuditLog").insert({ id: id(), tenantId: t.id, actorId: c.u?.id || null, action, target, diff: diff || null });

// บัญชีอีเมลและ LINE OA ที่ผู้ดูแลองค์กรใส่เองในหน้า /admin/settings (Tenant.config.secrets เข้ารหัส AES-GCM แบบเดียวกับแอป)
type Mailer = { provider: "gmail" | "resend" | "brevo"; key: string; from: string; user?: string };
const ENV_MAILER: Mailer | null = RESEND ? { provider: "resend", key: RESEND, from: RESEND_FROM } : null;
async function decSecret(b64: string | undefined) {
  if (!b64) return "";
  try {
    const k = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", new TextEncoder().encode("secret:" + (Deno.env.get("TAX_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")))), "AES-GCM", false, ["decrypt"]);
    const b = Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, k, b.slice(12)));
  } catch { return ""; }
}
async function tenantCfg(t: any) {
  if (t?.config) return t.config;
  const { data } = await db.from("Tenant").select("config").eq("id", t.id).maybeSingle();
  return data?.config || {};
}
async function mailerFor(t: any): Promise<Mailer | null> {
  const m = (await tenantCfg(t))?.secrets?.mail;
  const key = await decSecret(m?.key);
  return m && key ? { provider: m.provider === "brevo" ? "brevo" : m.provider === "gmail" ? "gmail" : "resend", key, from: m.from, user: m.user } : ENV_MAILER;
}
async function lineTokenFor(t: any) {
  const cfg = await tenantCfg(t);
  return (await decSecret(cfg?.secrets?.line?.token)) || cfg?.line?.channelToken || "";
}
function brevoSender(from: string) { const m = /^\s*(.*?)\s*<([^>]+)>\s*$/.exec(from); return m ? { name: m[1] || m[2], email: m[2] } : { email: from.trim() }; }
async function sendMail(to: string, subject: string, html: string, headers?: Record<string, string>, attachments?: any[], via?: Mailer | null) {
  const m = via === undefined ? ENV_MAILER : via;
  if (!m) throw new E(503, "ยังไม่ได้ตั้งค่าการส่งอีเมล");
  if (m.provider === "gmail") {
    // Gmail SMTP ต้องใช้พอร์ต 465 (Edge Functions ไม่ให้ต่อออกพอร์ต 25 และ 587)
    const { createTransport } = await import("npm:nodemailer@10.6.6");
    const tr = createTransport({ host: Deno.env.get("SMTP_TEST_HOST") || "smtp.gmail.com", port: +(Deno.env.get("SMTP_TEST_PORT") || 465), secure: !Deno.env.get("SMTP_TEST_PORT"),
      auth: { user: m.user || brevoSender(m.from).email, pass: m.key }, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000 });
    try {
      await tr.sendMail({ from: m.from, to, subject, html, headers, attachments: attachments?.map((a: any) => ({ filename: a.filename, content: a.content, encoding: "base64" })) });
    } catch (e) { console.error("smtp", String((e as Error)?.message || e).slice(0, 300)); throw new E(502, "ส่งอีเมลไม่สำเร็จ ลองใหม่"); } finally { tr.close(); }
    return;
  }
  const r = m.provider === "brevo"
    ? await fetch("https://api.brevo.com/v3/smtp/email", { method: "POST", headers: { "api-key": m.key, "Content-Type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: brevoSender(m.from), to: [{ email: to }], subject, htmlContent: html, ...(headers ? { headers } : {}), ...(attachments ? { attachment: attachments.map((a: any) => ({ name: a.filename, content: a.content })) } : {}) }) })
    : await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: "Bearer " + m.key, "Content-Type": "application/json" }, body: JSON.stringify({ from: m.from, to, subject, html, ...(headers ? { headers } : {}), ...(attachments ? { attachments } : {}) }) });
  if (!r.ok) { console.error(await r.text()); throw new E(502, "ส่งอีเมลไม่สำเร็จ ลองใหม่"); }
}

// ---------- สมาชิก ----------
async function handle(body: any, a: any, ip: string | null = null) {
  const t = await tenantByCode(body.org);
  const cfg = t.config || {};
  if (a.test && !cfg.test) throw new E(403, "บัญชีทดสอบใช้ได้เฉพาะองค์กรทดสอบ");
  const base = cfg.orgLevels?.[0]?.fromEntryYear?.base ?? 2535;
  const mid = cfg.signup?.memberId || {};
  const rule = mid.rule || null;
  const org = { id: t.id, code: cfg.orgCode, name: t.name, short: cfg.brand?.short || cfg.orgCode, base, recentFrom: mid.recentFromEntryYear ?? 0,
    idLabel: mid.label || "รหัสสมาชิก", rule: rule ? { level: rule.levelDigit?.value || "", faculty: rule.facultyCode?.value || "" } : null,
    otp: !!(mid.recentVerify && await mailerFor(t)), otpDomain: (String(mid.recentVerify || "").split("@")[1] || ""), readonly: t.status === "SUSPENDED_READONLY" };
  const c = await ctx(t, a);
  const myGen = c.m?.extra?.gen ?? null;
  // ยังไม่ยอมรับเงื่อนไขฉบับปัจจุบัน: ใช้ได้แค่ดูสถานะ กดยอมรับ ดาวน์โหลดหรือลบข้อมูลตัวเอง
  const terms = c.u ? await termsAccepted(t.id, c.u.id) : false;
  if (c.u && !terms && !["snapshot", "me", "acceptTerms", "join", "myData", "deleteMe", "consent"].includes(body.action))
    throw new E(428, "กรุณายอมรับเงื่อนไขการใช้งานและนโยบายความเป็นส่วนตัวก่อนใช้งาน");
  const W = () => { if (org.readonly) throw new E(423, "องค์กรนี้ถูกระงับชั่วคราว ดูได้อย่างเดียว"); };

  switch (body.action) {
    case "snapshot": return { ...(await snapshot(t, org, cfg, c, a)), terms: { version: TERMS_VER, accepted: terms } };
    case "acceptTerms": {
      if (!c.u) throw new E(404, "ยังไม่ได้สมัคร");
      if (body.version !== TERMS_VER) throw new E(409, "เงื่อนไขมีฉบับใหม่ โหลดหน้าใหม่แล้วอ่านอีกครั้ง");
      if (!terms) { await recordTerms(t.id, c.u.id, ip); await audit(t, c, "terms.accept", "user:" + c.u.id, { version: TERMS_VER }); }
      return { ok: true, version: TERMS_VER };
    }
    case "edu": {
      W(); requireActive(c);
      await db.from("Education").delete().eq("tenantId", t.id).eq("memberId", c.m.id);
      const rows = (Array.isArray(body.edu) ? body.edu : []).slice(0, 8).map((e: any, i: number) => ({ id: id(), tenantId: t.id, memberId: c.m.id, institution: clean(e.inst, 120), degree: clean(e.deg, 120) || null,
        endYear: /^\d{4}$/.test(String(e.end)) ? +e.end : null, sort: i })).filter((e: any) => e.institution);
      if (rows.length) await must(db.from("Education").insert(rows));
      return { ok: true };
    }
    case "vis": {
      W(); requireActive(c);
      const v = { ...(c.m.visibility || {}) };
      for (const k of ["about", "jobs", "biz"]) if (body.v?.[k]) v[k] = vis(body.v[k], "PUBLIC_MEMBERS");
      await must(db.from("Member").update({ visibility: v, listed: body.listed !== false, updatedAt: now() }).eq("id", c.m.id));
      if (body.v?.biz) await db.from("Business").update({ visibility: v.biz }).eq("tenantId", t.id).eq("memberId", c.m.id);
      for (const k of ["phone", "email", "line"]) if (body.ct?.[k]) await db.from("Contact").update({ visibility: vis(body.ct[k]) }).eq("tenantId", t.id).eq("memberId", c.m.id).eq("kind", k);
      return { ok: true };
    }
    case "bizImg": {
      W(); requireActive(c);
      const { data: b } = await db.from("Business").select("id").eq("tenantId", t.id).eq("memberId", c.m.id).eq("id", String(body.bizId)).maybeSingle();
      if (!b) throw new E(404, "ไม่พบธุรกิจ");
      const slot = Math.max(0, Math.min(2, +body.slot || 0));
      const im = imgBytes(body.data);
      const key = `${t.id}/biz-${b.id}-${id().slice(0, 8)}.${im.ext}`;
      const up = await db.storage.from("avatars").upload(key, im.bytes, { contentType: im.type });
      if (up.error) throw new E(500, "อัปโหลดรูปไม่สำเร็จ");
      const { data: old } = await db.from("BusinessImage").select("id,key").eq("businessId", b.id).eq("sort", slot);
      if (old?.length) { await db.storage.from("avatars").remove(old.map((o: any) => o.key)); await db.from("BusinessImage").delete().in("id", old.map((o: any) => o.id)); }
      await must(db.from("BusinessImage").insert({ id: id(), tenantId: t.id, businessId: b.id, key, sort: slot }));
      return { ok: true, url: avatarUrl(key) };
    }
    case "consent": {
      requireActive(c);
      await must(db.from("ConsentRecord").insert({ id: id(), tenantId: t.id, userId: c.u.id, kind: body.ch === "line" ? "news_line" : "news", version: "1", granted: !!body.granted, at: now() }));
      await audit(t, c, "consent." + (body.granted ? "grant" : "revoke"), "user:" + c.u.id, { ch: body.ch === "line" ? "line" : "email" });
      return { ok: true };
    }
    case "myData": {
      if (!c.u) throw new E(404, "ยังไม่ได้สมัคร");
      const mid = c.m?.id || "-";
      const q = (tb: string, col = "memberId", sel = "*") => db.from(tb).select(sel).eq("tenantId", t.id).eq(col, col === "userId" ? c.u.id : mid).then((r: any) => r.data || []);
      const { data: user } = await db.from("User").select("email,status,createdAt,lastLoginAt").eq("id", c.u.id).single();
      const out = { exportedAt: now(), organisation: t.name, user, member: c.m, contacts: await q("Contact"), jobs: await q("Job"), education: await q("Education"), businesses: await q("Business"),
        businessTeam: await q("BusinessMember"), units: await q("MemberUnit"), pledges: await q("Pledge", "memberId", "id,campaignId,kind,payerType,payerName,amount,anonymous,wantsTaxDeduction,createdAt"),
        consents: await q("ConsentRecord", "userId", "kind,version,granted,at"), signup: await q("SignupRequest", "userId", "submitted,decision,decidedAt") };
      await audit(t, c, "pdpa.export", "user:" + c.u.id);
      return out;
    }
    case "deleteMe": {
      W();
      if (!c.u) throw new E(404, "ยังไม่ได้สมัคร");
      if (clean(body.confirm, 20) !== "ลบบัญชี") throw new E(400, "พิมพ์คำว่า ลบบัญชี เพื่อยืนยัน");
      if (isOwner(c.roles)) { const { count } = await db.from("AdminRole").select("id", { count: "exact", head: true }).eq("tenantId", t.id).eq("role", "OWNER"); if ((count || 0) <= 1 && c.roles.some((r: any) => r.role === "OWNER")) throw new E(409, "คุณเป็นผู้ดูแลสูงสุดคนเดียว ตั้งคนอื่นก่อนลบบัญชี"); }
      const mid = c.m?.id;
      if (mid) {
        const { data: bz } = await db.from("Business").select("id").eq("tenantId", t.id).eq("memberId", mid);
        const bids = (bz || []).map((b: any) => b.id);
        if (bids.length) {
          const { data: imgs } = await db.from("BusinessImage").select("key").in("businessId", bids);
          if (imgs?.length) await db.storage.from("avatars").remove(imgs.map((i: any) => i.key));
          await db.from("BusinessImage").delete().in("businessId", bids);
          await db.from("BusinessMember").delete().in("businessId", bids);
          await db.from("Business").delete().in("id", bids);
        }
        for (const tb of ["Contact", "Job", "Education", "BusinessMember", "MemberExpertise"]) await db.from(tb).delete().eq("memberId", mid);
        if (c.m.avatarKey) await db.storage.from("avatars").remove([c.m.avatarKey]);
        await must(db.from("Member").update({ firstName: "ผู้ใช้", lastName: "ที่ลบบัญชีแล้ว", nickname: null, headline: null, about: null, city: null, avatarKey: null, prefix: null,
          extra: { gen: c.m.extra?.gen ?? null }, visibility: {}, listed: false, rosterKey: null, searchText: null, deletedAt: now(), updatedAt: now() }).eq("id", mid));
      }
      await db.from("AdminRole").delete().eq("tenantId", t.id).eq("userId", c.u.id);
      await must(db.from("User").update({ status: "DELETED", email: `deleted+${c.u.id}@invalid.local`, authSub: null, updatedAt: now() }).eq("id", c.u.id));
      await db.from("ConsentRecord").insert({ id: id(), tenantId: t.id, userId: c.u.id, kind: "news", version: "account-deleted", granted: false, at: now() });
      await audit(t, c, "pdpa.delete", "user:" + c.u.id, { keptFinancialRecords: true });
      return { ok: true };
    }
    case "receiptUrl": {
      requireActive(c);
      const { data: d } = await db.from("TaxDocument").select("pdfKey,pledgeId,number,type").eq("tenantId", t.id).eq("pledgeId", String(body.id)).order("issuedAt", { ascending: false }).limit(1).maybeSingle();
      if (!d) throw new E(404, "ยังไม่ได้ออกใบเสร็จ");
      if (!isOwner(c.roles)) { const { data: pl } = await db.from("Pledge").select("memberId").eq("id", d.pledgeId).single(); if (pl.memberId !== c.m?.id) throw new E(403, "ดูได้เฉพาะใบเสร็จของตัวเอง"); }
      let key = d.pdfKey;
      if (!key) key = await issueReceipt(t, cfg, d.pledgeId, d.type, d.number);
      if (!key) throw new E(500, "สร้างใบเสร็จไม่สำเร็จ");
      const { data: su } = await db.storage.from("receipts").createSignedUrl(key, 600);
      return { url: su?.signedUrl, number: d.number };
    }
    case "bcSave": {
      W(); requireAdmin(c);
      const owner = isOwner(c.roles);
      let gens: number[] = (Array.isArray(body.a) ? body.a : []).map(Number).filter((g: number) => g > 0);
      if (!owner) { const mine = leadUnits(c.roles).map(genOf); gens = gens.length ? gens.filter((g) => mine.includes(g)) : mine; if (!gens.length) throw new E(403, "ส่งได้เฉพาะรุ่นที่ดูแล"); }
      const subject = clean(body.s, 80), text = clean(body.body, 3000);
      if (!subject || !text) throw new E(400, "ใส่หัวข้อและข้อความ");
      const channels = (Array.isArray(body.ch) ? body.ch : []).filter((x: string) => ["อีเมล", "LINE", "ในระบบ"].includes(x));
      if (!channels.length) throw new E(400, "เลือกช่องทาง");
      if (channels.includes("LINE") && !(await lineTokenFor(t))) throw new E(400, "ยังไม่ได้เชื่อม LINE OA ของสมาคม เลือกอีเมลหรือในระบบแทน");
      const filter = { gens, room: +body.room || 0, grp: clean(body.grp, 40) };
      const recips = await audience(t, filter);
      const at = body.when === "at" && body.at ? new Date(body.at + "+07:00").toISOString() : null;
      const status = recips.length > 500 && !body.approved ? "approval" : at ? "scheduled" : "sent";
      const bid = id();
      await must(db.from("Broadcast").insert({ id: bid, tenantId: t.id, subject, body: text, buttonLabel: clean(body.btn, 40) || null, buttonUrl: /^https:\/\//.test(String(body.link)) ? clean(body.link, 300) : null,
        channels, filter, status, scheduledAt: at, createdBy: c.u.id, campaignId: body.campaignId || null, recipients: recips.length, sentAt: status === "sent" ? now() : null }));
      if (status === "sent") await deliver(t, bid, channels, recips);
      await audit(t, c, "broadcast." + status, bid, { subject, n: recips.length });
      return { ok: true, status, n: recips.length };
    }
    case "bcTest": {
      requireAdmin(c);
      const mailer = await mailerFor(t);
      if (!mailer) return { ok: true, mail: false };
      const { data: u } = await db.from("User").select("email").eq("id", c.u.id).single();
      await sendMail(u.email, "[ทดสอบ] " + clean(body.s, 80), `<p>${esc(clean(body.body, 3000)).replace(/\n/g, "<br>")}</p>`, undefined, undefined, mailer);
      return { ok: true, mail: true };
    }
    case "bcApprove": {
      W(); requireOwner(c);
      const { data: b } = await db.from("Broadcast").select("*").eq("tenantId", t.id).eq("id", String(body.id)).maybeSingle();
      if (!b || b.status !== "approval") throw new E(404, "ไม่พบข้อความที่รออนุมัติ");
      if (b.createdBy === c.u.id) throw new E(403, "ต้องให้ผู้ดูแลอีกคนอนุมัติ");
      const recips = await audience(t, b.filter || {});
      await must(db.from("Broadcast").update({ status: "sent", approvedBy: c.u.id, sentAt: now(), recipients: recips.length }).eq("id", b.id));
      await deliver(t, b.id, b.channels, recips);
      return { ok: true, n: recips.length };
    }
    case "cpSave": {
      W(); requireOwner(c);
      const name = clean(body.n, 120), goal = Math.round(+body.goal);
      if (!name || !(goal >= 1000)) throw new E(400, "ใส่ชื่อและเป้าหมายอย่างน้อย 1,000 บาท");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(body.end))) throw new E(400, "เลือกวันปิดรับ");
      const cid = id();
      await must(db.from("Campaign").insert({ id: cid, tenantId: t.id, name, kind: body.t === "สปอนเซอร์" ? "sponsor" : "donation", goal, endsAt: body.end + "T23:59:59", detail: clean(body.d, 2000) || null,
        coverKey: ["cover-1", "cover-2", "cover-3"].includes(body.img) ? body.img : "cover-1", status: "open" }));
      await audit(t, c, "campaign.create", cid, { name, goal });
      return { ok: true, id: cid };
    }
    case "pledge": {
      W(); requireActive(c);
      const { data: cp } = await db.from("Campaign").select("id,kind,status,endsAt").eq("tenantId", t.id).eq("id", String(body.cp)).maybeSingle();
      if (!cp || cp.status !== "open" || new Date(cp.endsAt) < new Date()) throw new E(400, "แคมเปญนี้ปิดรับแล้ว");
      const amount = Math.round(+body.amt);
      if (!(amount >= 100 && amount <= 10_000_000)) throw new E(400, "จำนวนเงินไม่ถูกต้อง");
      const tax = clean(body.taxId, 20).replace(/\D/g, "");
      if (body.wantsTax && tax.length !== 13) throw new E(400, "เลขผู้เสียภาษีต้องมี 13 หลัก");
      const pid = id();
      await must(db.from("Pledge").insert({ id: pid, tenantId: t.id, campaignId: cp.id, memberId: c.m.id, kind: cp.kind, payerType: body.company ? "company" : "person", payerName: clean(body.name, 120) || (c.m.firstName + " " + c.m.lastName),
        wantsTaxDeduction: !!body.wantsTax, taxIdEnc: tax ? await encTax(tax) : null, anonymous: !!body.anon, amount, createdAt: now() }));
      let slipKey = null;
      if (body.slip) {
        const bytes = Uint8Array.from(atob(String(body.slip).replace(/^data:image\/\w+;base64,/, "")), (ch) => ch.charCodeAt(0));
        if (bytes.length > 900_000) throw new E(400, "รูปสลิปใหญ่เกินไป");
        slipKey = `${t.id}/slip-${pid}.jpg`;
        const up = await db.storage.from("slips").upload(slipKey, bytes, { contentType: "image/jpeg" });
        if (up.error) throw new E(500, "อัปโหลดสลิปไม่สำเร็จ");
      }
      await must(db.from("Payment").insert({ id: id(), tenantId: t.id, pledgeId: pid, method: body.method === "slip" ? "transfer" : "promptpay", amount, status: "pending", slipKey }));
      return { ok: true, id: pid };
    }
    case "payConfirm": {
      W(); requireOwner(c);
      const { data: p } = await db.from("Payment").select("id,pledgeId,status,Pledge!inner(kind,tenantId)").eq("tenantId", t.id).eq("pledgeId", String(body.id)).maybeSingle();
      if (!p) throw new E(404, "ไม่พบรายการ");
      if (p.status === "confirmed") return { ok: true };
      // ยืนยันเงิน ออกเลข และสร้างเอกสารใน transaction เดียว (confirm_payment) กดซ้ำพร้อมกันได้ใบเดียว ไม่มีเลขเว้น
      const type = (p as any).Pledge.kind === "sponsor" ? "INV" : "DN", year = new Date(Date.now() + 7 * 36e5).getUTCFullYear() + 543; // ปีตามเวลาไทย
      const number = await must(db.rpc("confirm_payment", { p_tenant: t.id, p_pledge: p.pledgeId, p_actor: c.u.id, p_type: type, p_year: year, p_docid: id() }), "ยืนยันไม่สำเร็จ ลองใหม่");
      if (!number) return { ok: true };
      await audit(t, c, "payment.confirm", p.pledgeId, { number });
      const pdf = await issueReceipt(t, cfg, p.pledgeId, type, number).catch((e) => { console.error(e); return null; });
      return { ok: true, number, pdf: !!pdf };
    }
    case "eDonation": {
      W(); requireOwner(c);
      await must(db.from("TaxDocument").update({ eDonation: "recorded" }).eq("tenantId", t.id).eq("pledgeId", String(body.id)));
      return { ok: true };
    }
    case "me": {
      let pending = 0;
      if (c.u?.status === "ACTIVE" && (isOwner(c.roles) || leadUnits(c.roles).length)) {
        let qb = db.from("SignupRequest").select("id", { count: "exact", head: true }).eq("tenantId", t.id).is("decision", null);
        if (!isOwner(c.roles)) qb = qb.in("unitId", leadUnits(c.roles));
        const { count } = await qb;
        pending = count || 0;
      }
      return { org, user: c.u ? { status: c.u.status } : null, member: c.m ? pub(c.m) : null,
        sid: c.m?.extra?.sid || "", method: c.m?.extra?.method || "", owner: isOwner(c.roles), leads: leadUnits(c.roles).map(genOf), pending };
    }
    case "otpSend": {
      W();
      if (!org.otp) throw new E(400, "องค์กรนี้ยังไม่เปิดยืนยันทางอีเมล");
      if (c.u && c.u.status !== "REJECTED") throw new E(409, "บัญชีนี้สมัครแล้ว");
      const gen = +body.gen, sid = clean(body.sid, 30);
      if (!sidOk(sid, base + gen, rule)) throw new E(400, "รหัสไม่ตรงกับรุ่นหรือคณะ");
      if (base + gen < org.recentFrom) throw new E(400, "รุ่นนี้ยืนยันทางอีเมลนิสิตไม่ได้แล้ว");
      const email = `${sid}@${org.otpDomain}`.toLowerCase();
      const since = new Date(Date.now() - 10 * 60e3).toISOString();
      const { count } = await db.from("OtpChallenge").select("id", { count: "exact", head: true }).eq("tenantId", t.id).eq("email", email).gte("createdAt", since);
      if ((count || 0) >= 3) throw new E(429, "ขอรหัสบ่อยเกินไป รอ 10 นาที");
      const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, "0");
      const oid = id();
      await must(db.from("OtpChallenge").insert({ id: oid, tenantId: t.id, email, purpose: "SIGNUP", codeHash: await sha(`${oid}:${code}:${a.sub}`), expiresAt: new Date(Date.now() + 10 * 60e3).toISOString() }));
      await sendMail(email, `รหัสยืนยัน ${org.short}: ${code}`, `<p>รหัสยืนยันตัวตนสำหรับ ${t.name} คือ</p><p style="font-size:28px;font-weight:700;letter-spacing:4px">${code}</p><p>ใช้ได้ 10 นาที ถ้าคุณไม่ได้ขอ ไม่ต้องทำอะไร</p>`, undefined, undefined, await mailerFor(t));
      return { ok: true, to: email.replace(/^(.{3}).*(@.*)$/, "$1•••••$2") };
    }
    case "join": {
      W();
      if (c.u && c.u.status !== "REJECTED") throw new E(409, "บัญชีนี้สมัครแล้ว");
      const fn = clean(body.fn, 60), ln = clean(body.ln, 60);
      if (!fn || !ln) throw new E(400, "ใส่ชื่อและนามสกุล");
      if (body.accept !== true || (body.version && body.version !== TERMS_VER)) throw new E(400, "ต้องยอมรับเงื่อนไขการใช้งานและนโยบายความเป็นส่วนตัวก่อนสมัคร");
      let gen = 0, status = "PENDING", method = "", match = "NONE", invite: any = null;
      const sid = clean(body.sid, 30);
      if (body.method === "code") {
        const code = clean(body.code, 20).toUpperCase();
        const { data: ic } = await db.from("InviteCode").select("*").eq("tenantId", t.id).eq("code", code).maybeSingle();
        if (!ic || ic.usedBy || new Date(ic.expiresAt) < new Date()) throw new E(400, "รหัสนี้ใช้ไม่ได้ หมดอายุ หรือถูกใช้แล้ว");
        invite = ic; gen = genOf(ic.unitId); status = "ACTIVE"; method = "รหัสจากผู้นำรุ่น " + code; match = "EXACT";
      } else {
        gen = +body.gen;
        if (!(gen >= 1 && base + gen <= 2700)) throw new E(400, "เลือกรุ่น");
        if (!sidOk(sid, base + gen, rule)) throw new E(400, "รหัสไม่ตรงกับรุ่นหรือคณะ");
        const { data: dup } = await db.from("Member").select("id").eq("tenantId", t.id).eq("rosterKey", sid).neq("id", c.m?.id || "-").maybeSingle();
        if (dup) throw new E(409, "รหัสนี้มีคนใช้สมัครแล้ว ติดต่อผู้ดูแล");
        const { data: rh } = await db.from("RosterHash").select("gen").eq("tenantId", t.id).eq("hash", await sha(`${t.id}:${sid}`)).maybeSingle();
        if (body.otp) {
          const email = `${sid}@${org.otpDomain}`.toLowerCase();
          const { data: ch } = await db.from("OtpChallenge").select("*").eq("tenantId", t.id).eq("email", email).is("usedAt", null).gte("expiresAt", now()).order("createdAt", { ascending: false }).limit(1).maybeSingle();
          if (!ch || ch.attempts >= 5) throw new E(400, "รหัส OTP หมดอายุ ขอรหัสใหม่");
          if (ch.codeHash !== await sha(`${ch.id}:${clean(body.otp, 6)}:${a.sub}`)) {
            await db.from("OtpChallenge").update({ attempts: ch.attempts + 1 }).eq("id", ch.id);
            throw new E(400, "รหัส OTP ไม่ถูกต้อง");
          }
          await db.from("OtpChallenge").update({ usedAt: now() }).eq("id", ch.id);
          status = "ACTIVE"; match = "EXACT"; method = "รหัสนิสิต + OTP อีเมลนิสิต";
        } else if (rh && (!rh.gen || rh.gen === gen)) { status = "ACTIVE"; match = "EXACT"; method = "รหัส · ตรงรายชื่อ"; }
        else method = "รหัส (รอผู้ดูแลตรวจ)";
      }
      // ชุมชนใหม่ที่ยังไม่มีผู้ดูแล: คนแรกที่สมัครเป็นผู้ดูแลสูงสุด
      const { count: owners } = await db.from("AdminRole").select("id", { count: "exact", head: true }).eq("tenantId", t.id).eq("role", "OWNER");
      const first = !owners && (!cfg.ownerEmail || String(cfg.ownerEmail).toLowerCase() === a.email);
      if (first) { status = "ACTIVE"; method += " · ผู้ดูแลคนแรก"; }
      const unitId = `${t.id}-g${gen}`;
      const uid = c.u?.id || id();
      if (c.u) await must(db.from("User").update({ status, updatedAt: now() }).eq("id", uid));
      else {
        const { error } = await db.from("User").insert({ id: uid, tenantId: t.id, email: a.email, authSub: a.sub, status, emailVerifiedAt: now(), updatedAt: now() });
        if (error) throw new E(409, "สมัครด้วยอีเมลนี้แล้ว");
      }
      const mId = c.m?.id || id();
      const rooms = +(cfg.orgLevels?.[1]?.count || 0), room = +body.room;
      const extra = { ...(c.m?.extra || {}), gen, sid: sid || "", method, avatar: a.avatar, ...(rooms && room >= 1 && room <= rooms ? { room } : {}) };
      if (c.m) await must(db.from("Member").update({ firstName: fn, lastName: ln, status, extra, rosterKey: sid || null, deletedAt: null, updatedAt: now() }).eq("id", mId));
      else await must(db.from("Member").insert({ id: mId, tenantId: t.id, userId: uid, status, rosterKey: sid || null, firstName: fn, lastName: ln, extra, updatedAt: now() }), "รหัสนี้มีคนใช้สมัครแล้ว ติดต่อผู้ดูแล");
      await db.from("MemberUnit").delete().eq("memberId", mId);
      await must(db.from("MemberUnit").insert({ memberId: mId, unitId, tenantId: t.id, primary: true, verified: status === "ACTIVE" }));
      await must(db.from("SignupRequest").upsert({ id: id(), tenantId: t.id, userId: uid, unitId, match, submitted: { fn, ln, gen, sid, method: body.method },
        decision: status === "ACTIVE" ? "approved" : null, decidedAt: status === "ACTIVE" ? now() : null, decidedBy: status === "ACTIVE" ? (invite?.createdBy || "system") : null, reason: null }, { onConflict: "userId" }));
      if (invite) await db.from("InviteCode").update({ usedBy: uid, usedAt: now() }).eq("tenantId", t.id).eq("code", invite.code);
      if (first) await must(db.from("AdminRole").insert({ id: id(), tenantId: t.id, userId: uid, role: "OWNER", grantedBy: "bootstrap" }));
      if (!(await termsAccepted(t.id, uid))) await recordTerms(t.id, uid, ip);
      await db.from("AuditLog").insert({ id: id(), tenantId: t.id, actorId: uid, action: "signup", target: "user:" + uid, diff: { method: body.method, gen, status } });
      return { ok: true, status };
    }
    case "dir": {
      requireActive(c);
      const q = clean(body.q, 60).toLowerCase().replace(/[%_,()]/g, "");
      let qb = db.from("Member").select("id,firstName,lastName,nickname,city,avatarKey,status,extra").eq("tenantId", t.id).eq("status", "ACTIVE").eq("listed", true).is("deletedAt", null).order("firstName").limit(300);
      if (q) qb = qb.ilike("searchText", `%${q}%`);
      if (body.gen) qb = qb.eq("extra->>gen", String(+body.gen));
      const { data } = await qb;
      return { items: (data || []).map(pub) };
    }
    case "member": {
      requireActive(c);
      const { data: m } = await db.from("Member").select("id,userId,firstName,lastName,nickname,headline,about,city,avatarKey,status,extra,visibility,listed").eq("tenantId", t.id).eq("id", clean(body.id, 40)).is("deletedAt", null).maybeSingle();
      const self = m?.id === c.m?.id;
      if (!m || (m.status !== "ACTIVE" && !self && !isOwner(c.roles))) throw new E(404, "ไม่พบสมาชิก");
      const g = m.extra?.gen;
      const [{ data: jobs }, { data: ex }, { data: cts }, { data: biz }, { data: lr }] = await Promise.all([
        db.from("Job").select("id,company,title,industry,start,end,current").eq("tenantId", t.id).eq("memberId", m.id).order("current", { ascending: false }).order("sort"),
        db.from("MemberExpertise").select("Expertise(label)").eq("tenantId", t.id).eq("memberId", m.id),
        db.from("Contact").select("kind,value,visibility").eq("tenantId", t.id).eq("memberId", m.id),
        db.from("Business").select("id,name,category,detail,phone,website,lineOa,visibility").eq("tenantId", t.id).eq("memberId", m.id),
        m.userId ? db.from("AdminRole").select("role,unitId").eq("tenantId", t.id).eq("userId", m.userId) : Promise.resolve({ data: [] as any[] }),
      ]);
      const v = m.visibility || {};
      return { ...pub(m), about: canSee(vis(v.about, "PUBLIC_MEMBERS"), c, g, self) ? m.about || "" : "",
        self, listed: m.listed, visibility: self ? { about: vis(v.about, "PUBLIC_MEMBERS"), jobs: vis(v.jobs, "PUBLIC_MEMBERS") } : undefined,
        jobs: canSee(vis(v.jobs, "PUBLIC_MEMBERS"), c, g, self) ? (jobs || []) : [],
        expertise: (ex || []).map((r: any) => r.Expertise?.label).filter(Boolean),
        contacts: (cts || []).filter((x: any) => canSee(x.visibility, c, g, self)).map((x: any) => ({ kind: x.kind, value: x.value, visibility: self ? x.visibility : undefined })),
        biz: (biz || []).filter((b: any) => canSee(b.visibility, c, g, self)),
        roles: (lr || []).map((r: any) => (r.role === "UNIT_ADMIN" ? "ผู้นำรุ่น " + genOf(r.unitId) : r.role === "OWNER" ? "ผู้ดูแลสูงสุด" : r.role)),
        sid: self || isOwner(c.roles) ? m.extra?.sid || "" : "" };
    }
    case "gens": {
      requireActive(c);
      const { data } = await db.from("Member").select("extra").eq("tenantId", t.id).eq("status", "ACTIVE").is("deletedAt", null);
      const counts: Record<number, number> = {};
      (data || []).forEach((m: any) => { const g = m.extra?.gen; if (g) counts[g] = (counts[g] || 0) + 1; });
      const { data: lr } = await db.from("AdminRole").select("userId,unitId").eq("tenantId", t.id).eq("role", "UNIT_ADMIN");
      const uids = (lr || []).map((r) => r.userId);
      const { data: lm } = uids.length ? await db.from("Member").select("id,userId,firstName,lastName").eq("tenantId", t.id).in("userId", uids) : { data: [] as any[] };
      const leaders = (lr || []).map((r) => { const m = lm?.find((x: any) => x.userId === r.userId); return m ? { gen: genOf(r.unitId), id: m.id, name: m.firstName + " " + m.lastName } : null; }).filter(Boolean);
      return { counts, total: (data || []).length, leaders };
    }
    case "profile": {
      W();
      if (!c.m) throw new E(404, "ยังไม่ได้สมัคร");
      const fn = clean(body.fn, 60), ln = clean(body.ln, 60);
      if (!fn || !ln) throw new E(400, "ใส่ชื่อและนามสกุล");
      const extra = { ...(c.m.extra || {}), title: clean(body.title, 80), company: clean(body.company, 80) };
      delete (extra as any).phone;
      const pv = (c.m as any).visibility || {};
      const visibility = { ...pv, about: vis(body.visibility?.about ?? pv.about, "PUBLIC_MEMBERS"), jobs: vis(body.visibility?.jobs ?? pv.jobs, "PUBLIC_MEMBERS"), biz: vis(body.visibility?.biz ?? pv.biz, "PUBLIC_MEMBERS") };
      await must(db.from("Member").update({ firstName: fn, lastName: ln, nickname: clean(body.nick, 40) || null, city: clean(body.city, 60) || null, about: clean(body.about, 1000) || null,
        listed: body.listed !== false, headline: clean(body.headline, 120) || [extra.title, extra.company].filter(Boolean).join(" · ") || null, extra, visibility, updatedAt: now() }).eq("id", c.m.id));
      if (Array.isArray(body.jobs)) {
        await db.from("Job").delete().eq("tenantId", t.id).eq("memberId", c.m.id);
        const rows = body.jobs.slice(0, 15).map((j: any, i: number) => ({ id: id(), tenantId: t.id, memberId: c.m.id, company: clean(j.company, 80), title: clean(j.title, 80), industry: clean(j.industry, 60) || null,
          start: ym(j.start), end: ym(j.end), current: !!j.current, sort: i })).filter((j: any) => j.company && j.title);
        if (rows.length) await must(db.from("Job").insert(rows));
      }
      if (Array.isArray(body.expertise)) {
        await db.from("MemberExpertise").delete().eq("tenantId", t.id).eq("memberId", c.m.id);
        const labels = [...new Set(body.expertise.map((x: any) => clean(x, 40)).filter(Boolean))].slice(0, 15) as string[];
        if (labels.length) {
          await db.from("Expertise").upsert(labels.map((label) => ({ id: id(), tenantId: t.id, label })), { onConflict: "tenantId,label", ignoreDuplicates: true });
          const { data: ex } = await db.from("Expertise").select("id").eq("tenantId", t.id).in("label", labels);
          if (ex?.length) await must(db.from("MemberExpertise").insert(ex.map((e: any) => ({ memberId: c.m.id, expertiseId: e.id, tenantId: t.id }))));
        }
      }
      if (Array.isArray(body.contacts)) {
        await db.from("Contact").delete().eq("tenantId", t.id).eq("memberId", c.m.id);
        const seen = new Set();
        const rows = body.contacts.map((x: any) => ({ id: id(), tenantId: t.id, memberId: c.m.id, kind: String(x.kind), value: clean(x.value, 120), visibility: vis(x.visibility) }))
          .filter((x: any) => CONTACT_KINDS.includes(x.kind) && x.value && !seen.has(x.kind) && seen.add(x.kind));
        if (rows.length) await must(db.from("Contact").insert(rows));
      }
      await db.rpc("refresh_member_search", { mid: c.m.id });
      return { ok: true };
    }
    case "avatar": {
      W();
      if (!c.m) throw new E(404, "ยังไม่ได้สมัคร");
      const im = imgBytes(body.data);
      const key = `${t.id}/${c.m.id}-${id().slice(0, 8)}.${im.ext}`;
      const up = await db.storage.from("avatars").upload(key, im.bytes, { contentType: im.type, upsert: false });
      if (up.error) { console.error(up.error); throw new E(500, "อัปโหลดรูปไม่สำเร็จ"); }
      if (c.m.avatarKey) await db.storage.from("avatars").remove([c.m.avatarKey]);
      await must(db.from("Member").update({ avatarKey: body.remove ? null : key, updatedAt: now() }).eq("id", c.m.id));
      return { ok: true, avatar: avatarUrl(key) };
    }
    case "avatarRemove": {
      W();
      if (!c.m) throw new E(404, "ยังไม่ได้สมัคร");
      if (c.m.avatarKey) await db.storage.from("avatars").remove([c.m.avatarKey]);
      await must(db.from("Member").update({ avatarKey: null, updatedAt: now() }).eq("id", c.m.id));
      return { ok: true, avatar: c.m.extra?.avatar || "" };
    }
    case "biz": {
      requireActive(c);
      const q = clean(body.q, 60).replace(/[%_,()]/g, "");
      let qb = db.from("Business").select("id,memberId,name,category,detail,phone,website,lineOa,visibility,Member!inner(id,firstName,lastName,extra,status,deletedAt)").eq("tenantId", t.id).eq("Member.status", "ACTIVE").is("Member.deletedAt", null).order("updatedAt", { ascending: false }).limit(300);
      if (body.category) qb = qb.eq("category", clean(body.category, 40));
      if (q) qb = qb.or(`name.ilike.%${q}%,detail.ilike.%${q}%,category.ilike.%${q}%`);
      const { data, error } = await qb;
      if (error) { console.error(error); throw new E(500, "โหลดธุรกิจไม่สำเร็จ"); }
      const items = (data || []).filter((b: any) => canSee(b.visibility, c, b.Member?.extra?.gen, b.memberId === c.m?.id))
        .map((b: any) => ({ id: b.id, memberId: b.memberId, owner: b.Member.firstName + " " + b.Member.lastName, gen: b.Member.extra?.gen, name: b.name, category: b.category, detail: b.detail || "", phone: b.phone || "", website: b.website || "", lineOa: b.lineOa || "", visibility: b.memberId === c.m?.id ? b.visibility : undefined, mine: b.memberId === c.m?.id }));
      const { data: cats } = await db.from("Business").select("category").eq("tenantId", t.id);
      return { items, categories: [...new Set((cats || []).map((x: any) => x.category))].sort() };
    }
    case "bizSave": {
      W(); requireActive(c);
      const row = { name: clean(body.name, 80), category: clean(body.category, 40), detail: clean(body.detail, 600) || null, phone: clean(body.phone, 30) || null,
        website: clean(body.website, 200) || null, lineOa: clean(body.lineOa, 60) || null, visibility: vis(body.visibility, "PUBLIC_MEMBERS"), ownerRole: clean(body.ownerRole, 60) || null, updatedAt: now() };
      if (!row.name || !row.category) throw new E(400, "ใส่ชื่อธุรกิจและหมวด");
      if (body.id) await must(db.from("Business").update(row).eq("tenantId", t.id).eq("id", clean(body.id, 40)).eq("memberId", c.m!.id));
      else {
        const { count } = await db.from("Business").select("id", { count: "exact", head: true }).eq("tenantId", t.id).eq("memberId", c.m!.id);
        if ((count || 0) >= 5) throw new E(400, "เพิ่มได้สูงสุด 5 ธุรกิจ");
        body.id = id();
        await must(db.from("Business").insert({ id: body.id, tenantId: t.id, memberId: c.m!.id, ...row }));
      }
      await db.rpc("refresh_member_search", { mid: c.m!.id });
      return { ok: true, id: body.id };
    }
    case "bizTeamAdd": {
      W(); requireActive(c);
      const { data: b } = await db.from("Business").select("id,memberId").eq("tenantId", t.id).eq("id", clean(body.bizId, 40)).maybeSingle();
      if (!b || b.memberId !== c.m!.id) throw new E(403, "เฉพาะเจ้าของธุรกิจเพิ่มทีมได้");
      const role = clean(body.role, 60);
      if (!role) throw new E(400, "ใส่ตำแหน่งในธุรกิจ");
      const { data: tm } = await db.from("Member").select("id,status").eq("tenantId", t.id).eq("id", clean(body.uid, 40)).is("deletedAt", null).maybeSingle();
      if (!tm || tm.status !== "ACTIVE") throw new E(404, "ไม่พบสมาชิกคนนี้");
      if (tm.id === c.m!.id) throw new E(400, "ตำแหน่งของคุณเองใส่ในช่องตำแหน่งของคุณ");
      const { data: ex } = await db.from("BusinessMember").select("id").eq("businessId", b.id).eq("memberId", tm.id).maybeSingle();
      if (ex) { await must(db.from("BusinessMember").update({ role }).eq("id", ex.id)); return { ok: true, id: ex.id }; }
      const { count } = await db.from("BusinessMember").select("id", { count: "exact", head: true }).eq("businessId", b.id);
      if ((count || 0) >= 20) throw new E(400, "เพิ่มทีมได้สูงสุด 20 คน");
      const nid = id();
      await must(db.from("BusinessMember").insert({ id: nid, tenantId: t.id, businessId: b.id, memberId: tm.id, role, status: "PENDING", invitedBy: c.m!.id }));
      return { ok: true, id: nid };
    }
    case "bizTeamAnswer": {
      W(); requireActive(c);
      const { data: r } = await db.from("BusinessMember").select("id,memberId,status").eq("tenantId", t.id).eq("id", clean(body.id, 40)).maybeSingle();
      if (!r || r.memberId !== c.m!.id) throw new E(404, "ไม่พบคำเชิญ");
      if (body.ok) await must(db.from("BusinessMember").update({ status: "ACTIVE" }).eq("id", r.id));
      else await must(db.from("BusinessMember").delete().eq("id", r.id));
      return { ok: true };
    }
    case "bizTeamRemove": {
      W(); requireActive(c);
      const { data: r } = await db.from("BusinessMember").select("id,memberId,Business!inner(memberId)").eq("tenantId", t.id).eq("id", clean(body.id, 40)).maybeSingle();
      if (!r || (r.memberId !== c.m!.id && (r as any).Business?.memberId !== c.m!.id)) throw new E(404, "ไม่พบรายการ");
      await must(db.from("BusinessMember").delete().eq("id", r.id));
      return { ok: true };
    }
    case "bizDelete": {
      W(); requireActive(c);
      await must(db.from("Business").delete().eq("tenantId", t.id).eq("id", clean(body.id, 40)).eq("memberId", c.m!.id));
      await db.rpc("refresh_member_search", { mid: c.m!.id });
      return { ok: true };
    }
    case "newCode": {
      W();
      const gen = +body.gen || myGen;
      requireAdmin(c, gen);
      const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const prefix = cfg.signup?.leaderCode?.prefix || String(cfg.orgCode || "CS").slice(0, 2);
      let code = "";
      for (let tries = 0; tries < 5; tries++) {
        const r = crypto.getRandomValues(new Uint8Array(4));
        code = `${prefix}${gen}-` + Array.from(r, (b) => A[b % A.length]).join("");
        const { error } = await db.from("InviteCode").insert({ code, tenantId: t.id, unitId: `${t.id}-g${gen}`, createdBy: c.u!.id, expiresAt: new Date(Date.now() + 7 * 864e5).toISOString() });
        if (!error) break;
        code = "";
      }
      if (!code) throw new E(500, "สร้างรหัสไม่สำเร็จ ลองใหม่");
      await audit(t, c, "invite:create", "code:" + code);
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
      W();
      const { data: sr } = await db.from("SignupRequest").select("userId,unitId,decision").eq("tenantId", t.id).eq("userId", clean(body.userId, 40)).maybeSingle();
      if (!sr) throw new E(404, "ไม่พบคำขอ");
      requireAdmin(c, genOf(sr.unitId));
      if (sr.decision) throw new E(409, "คำขอนี้ตัดสินแล้ว");
      const ok = !!body.approve, st = ok ? "ACTIVE" : "REJECTED";
      await must(db.from("User").update({ status: st, updatedAt: now() }).eq("tenantId", t.id).eq("id", sr.userId));
      await must(db.from("Member").update({ status: ok ? "ACTIVE" : "PENDING", updatedAt: now() }).eq("tenantId", t.id).eq("userId", sr.userId));
      if (ok) { const { data: dm } = await db.from("Member").select("id").eq("tenantId", t.id).eq("userId", sr.userId).maybeSingle();
        if (dm) await db.from("MemberUnit").update({ verified: true }).eq("memberId", dm.id).eq("unitId", sr.unitId); }
      await must(db.from("SignupRequest").update({ decision: ok ? "approved" : "rejected", decidedBy: c.u!.id, decidedAt: now(), reason: clean(body.reason, 200) || null }).eq("tenantId", t.id).eq("userId", sr.userId));
      await audit(t, c, ok ? "signup:approve" : "signup:reject", "user:" + sr.userId);
      return { ok: true };
    }
    case "setLeader": {
      W(); requireOwner(c);
      const { data: m } = await db.from("Member").select("userId,extra").eq("tenantId", t.id).eq("id", clean(body.memberId, 40)).maybeSingle();
      if (!m?.userId) throw new E(404, "ไม่พบสมาชิก");
      const unitId = `${t.id}-g${m.extra?.gen}`;
      if (body.on) await must(db.from("AdminRole").upsert({ id: id(), tenantId: t.id, userId: m.userId, role: "UNIT_ADMIN", unitId, grantedBy: c.u!.id }, { onConflict: "tenantId,userId,role,unitId", ignoreDuplicates: true }));
      else await must(db.from("AdminRole").delete().eq("tenantId", t.id).eq("userId", m.userId).eq("role", "UNIT_ADMIN").eq("unitId", unitId));
      await audit(t, c, body.on ? "role:grant" : "role:revoke", "user:" + m.userId, { role: "UNIT_ADMIN", unitId });
      return { ok: true };
    }
    case "leaders": {
      requireActive(c);
      const { data } = await db.from("AdminRole").select("userId,unitId,role").eq("tenantId", t.id).in("role", ["UNIT_ADMIN", "OWNER"]);
      const uids = (data || []).map((r) => r.userId);
      const { data: ms } = uids.length ? await db.from("Member").select("id,userId").eq("tenantId", t.id).in("userId", uids) : { data: [] as any[] };
      return { items: (data || []).map((r) => ({ memberId: ms?.find((m: any) => m.userId === r.userId)?.id, gen: r.unitId ? genOf(r.unitId) : null, role: r.role })) };
    }
    // ---------- หลังบ้านสมาคม (ผู้ดูแลสูงสุด) ----------
    case "members": {
      requireOwner(c);
      let qb = db.from("Member").select("id,userId,firstName,lastName,status,extra,deletedAt,createdAt").eq("tenantId", t.id).order("createdAt", { ascending: false }).limit(1000);
      if (body.status) qb = qb.eq("status", clean(body.status, 20));
      const { data: ms } = await qb;
      const uids = (ms || []).map((m: any) => m.userId).filter(Boolean);
      const { data: us } = uids.length ? await db.from("User").select("id,email,status").in("id", uids) : { data: [] as any[] };
      return { items: (ms || []).filter((m: any) => !m.deletedAt).map((m: any) => { const u = us?.find((x: any) => x.id === m.userId); return { id: m.id, fn: m.firstName, ln: m.lastName, gen: m.extra?.gen, sid: m.extra?.sid || "", method: m.extra?.method || "", status: m.status, userStatus: u?.status || "", email: u?.email || "", at: m.createdAt }; }) };
    }
    case "memberAdmin": {
      W(); requireOwner(c);
      const { data: m } = await db.from("Member").select("id,userId,extra").eq("tenantId", t.id).eq("id", clean(body.memberId, 40)).maybeSingle();
      if (!m) throw new E(404, "ไม่พบสมาชิก");
      if (m.id === c.m?.id) throw new E(400, "แก้บัญชีของตัวเองที่นี่ไม่ได้");
      const op = String(body.op);
      if (op === "suspend" || op === "activate") {
        const st = op === "suspend" ? "SUSPENDED" : "ACTIVE";
        await must(db.from("Member").update({ status: st, updatedAt: now() }).eq("id", m.id));
        if (m.userId) await must(db.from("User").update({ status: st, updatedAt: now() }).eq("id", m.userId));
      } else if (op === "setGen") {
        const g = +body.gen;
        if (!(g >= 1 && base + g <= 2700)) throw new E(400, "เลือกรุ่น");
        await must(db.from("Member").update({ extra: { ...(m.extra || {}), gen: g }, updatedAt: now() }).eq("id", m.id));
        await db.from("MemberUnit").delete().eq("memberId", m.id);
        await must(db.from("MemberUnit").insert({ memberId: m.id, unitId: `${t.id}-g${g}`, tenantId: t.id, primary: true, verified: true }));
        if (m.userId) await db.from("AdminRole").delete().eq("tenantId", t.id).eq("userId", m.userId).eq("role", "UNIT_ADMIN");
      } else if (op === "remove") {
        // ลบออกจากทำเนียบ: ซ่อนข้อมูล ถอนสิทธิ์ ให้สมัครใหม่ได้
        await must(db.from("Member").update({ status: "SUSPENDED", deletedAt: now(), rosterKey: null, listed: false, updatedAt: now() }).eq("id", m.id));
        if (m.userId) {
          await must(db.from("User").update({ status: "REJECTED", updatedAt: now() }).eq("id", m.userId));
          await db.from("AdminRole").delete().eq("tenantId", t.id).eq("userId", m.userId);
        }
      } else throw new E(400, "คำสั่งไม่ถูกต้อง");
      await audit(t, c, "member:" + op, "member:" + m.id, op === "setGen" ? { gen: +body.gen } : null);
      return { ok: true };
    }
    case "importRoster": {
      W(); requireOwner(c);
      const rows = Array.isArray(body.rows) ? body.rows.slice(0, 2000) : [];
      const ok = rows.filter((r: any) => /^[0-9a-f]{64}$/.test(String(r.hash)) && (!r.gen || (+r.gen >= 1 && +r.gen <= 200)))
        .map((r: any) => ({ tenantId: t.id, hash: String(r.hash), gen: r.gen ? +r.gen : null, source: clean(body.source, 80) || "import" }));
      if (!ok.length) throw new E(400, "ไม่พบรหัสที่นำเข้าได้");
      const { error, count } = await db.from("RosterHash").upsert(ok, { onConflict: "tenantId,hash", ignoreDuplicates: true, count: "exact" });
      if (error) { console.error(error); throw new E(500, "นำเข้าไม่สำเร็จ"); }
      await db.from("ImportJob").insert({ id: id(), tenantId: t.id, createdBy: c.u!.id, fileKey: clean(body.source, 80) || "browser", mapping: { kind: "rosterHash" }, status: "DONE", total: rows.length, ok: ok.length, failed: rows.length - ok.length, finishedAt: now() });
      await audit(t, c, "roster:import", "roster", { total: rows.length, ok: ok.length, new: count ?? null });
      const { count: total } = await db.from("RosterHash").select("hash", { count: "exact", head: true }).eq("tenantId", t.id);
      return { ok: ok.length, skipped: rows.length - ok.length, total: total || 0 };
    }
    case "rosterStats": {
      requireOwner(c);
      const { data } = await db.from("RosterHash").select("gen").eq("tenantId", t.id).limit(20000);
      const byGen: Record<string, number> = {};
      (data || []).forEach((r: any) => { const k = r.gen ? String(r.gen) : "-"; byGen[k] = (byGen[k] || 0) + 1; });
      const { data: jobs } = await db.from("ImportJob").select("fileKey,total,ok,failed,createdAt").eq("tenantId", t.id).order("createdAt", { ascending: false }).limit(10);
      return { total: (data || []).length, byGen, jobs: jobs || [] };
    }
    case "export": {
      requireOwner(c);
      const { data: ms } = await db.from("Member").select("id,userId,firstName,lastName,nickname,city,status,extra,createdAt").eq("tenantId", t.id).is("deletedAt", null).order("firstName").limit(5000);
      const uids = (ms || []).map((m: any) => m.userId).filter(Boolean);
      const { data: us } = uids.length ? await db.from("User").select("id,email").in("id", uids) : { data: [] as any[] };
      await audit(t, c, "export", "members", { rows: (ms || []).length });
      return { rows: (ms || []).map((m: any) => ({ fn: m.firstName, ln: m.lastName, nick: m.nickname || "", gen: m.extra?.gen ?? "", sid: m.extra?.sid || "", title: m.extra?.title || "", company: m.extra?.company || "", city: m.city || "", status: m.status, email: us?.find((u: any) => u.id === m.userId)?.email || "", joined: m.createdAt })) };
    }
    case "audit": {
      requireOwner(c);
      const { data } = await db.from("AuditLog").select("actorId,actorKind,action,target,diff,at").eq("tenantId", t.id).order("at", { ascending: false }).limit(200);
      const uids = [...new Set((data || []).map((r: any) => r.actorId).filter(Boolean))];
      const { data: ms } = uids.length ? await db.from("Member").select("userId,firstName,lastName").eq("tenantId", t.id).in("userId", uids) : { data: [] as any[] };
      return { items: (data || []).map((r: any) => { const m = ms?.find((x: any) => x.userId === r.actorId); return { who: m ? m.firstName + " " + m.lastName : r.actorKind === "platform" ? "ทีม Codera" : r.actorId ? "ระบบ" : "ระบบ", action: r.action, target: r.target, diff: r.diff, at: r.at }; }) };
    }
  }
  throw new E(400, "unknown action");
}

const esc = (s: string) => String(s ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]!));
// เลขผู้เสียภาษีเก็บแบบเข้ารหัส AES-GCM (กุญแจมาจาก secret ของฟังก์ชัน)
async function taxKey() { return await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", new TextEncoder().encode("tax:" + (Deno.env.get("TAX_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")))), "AES-GCM", false, ["encrypt", "decrypt"]); }
async function decTax(hex: string) {
  try {
    const h = String(hex).replace(/^\\x/, ""); const b = new Uint8Array(h.match(/../g)!.map((x) => parseInt(x, 16)));
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: b.slice(0, 12) }, await taxKey(), b.slice(12)));
  } catch { return ""; }
}
async function encTax(v: string) {
  const k = await crypto.subtle.importKey("raw", await crypto.subtle.digest("SHA-256", new TextEncoder().encode("tax:" + (Deno.env.get("TAX_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")))), "AES-GCM", false, ["encrypt"]);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, new TextEncoder().encode(v)));
  return "\\x" + Array.from([...iv, ...ct], (x) => x.toString(16).padStart(2, "0")).join("");
}
// ผู้รับบรอดแคสต์: สมาชิกที่ยืนยันแล้วตามรุ่น ห้อง หรือกลุ่ม
async function audience(t: any, f: any) {
  const { data: ms } = await db.from("Member").select("id,userId,firstName,extra").eq("tenantId", t.id).eq("status", "ACTIVE").is("deletedAt", null).limit(10000);
  let list = ms || [];
  if (f.gens?.length) list = list.filter((m: any) => f.gens.includes(m.extra?.gen));
  if (f.room) list = list.filter((m: any) => +m.extra?.room === +f.room);
  if (f.grp === "ประธานรุ่น") { const { data: r } = await db.from("AdminRole").select("userId").eq("tenantId", t.id).eq("role", "UNIT_ADMIN"); const s = new Set((r || []).map((x: any) => x.userId)); list = list.filter((m: any) => s.has(m.userId)); }
  if (f.grp === "เจ้าของธุรกิจ") { const { data: r } = await db.from("Business").select("memberId").eq("tenantId", t.id); const s = new Set((r || []).map((x: any) => x.memberId)); list = list.filter((m: any) => s.has(m.id)); }
  if (f.grp === "ผู้บริจาคแคมเปญ") { const { data: r } = await db.from("Pledge").select("memberId").eq("tenantId", t.id); const s = new Set((r || []).map((x: any) => x.memberId)); list = list.filter((m: any) => s.has(m.id)); }
  return list;
}
async function newsOk(t: any, uids: string[], kind = "news") {
  const ok = new Map<string, boolean>();
  for (let i = 0; i < uids.length; i += 500) {
    const { data: cs } = await db.from("ConsentRecord").select("userId,granted,at").eq("tenantId", t.id).eq("kind", kind).in("userId", uids.slice(i, i + 500)).order("at");
    for (const x of cs || []) ok.set(x.userId, x.granted);
  }
  return ok;
}
// สร้างแถวผู้รับ: อีเมลเข้าคิวเฉพาะคนที่ยินยอมรับข่าว (PDPA) แล้ว cron ทยอยส่งเป็นชุด
async function deliver(t: any, bid: string, channels: string[], recips: any[]) {
  const ok = channels.includes("อีเมล") ? await newsOk(t, recips.map((m: any) => m.userId)) : new Map();
  const rows: any[] = [];
  for (const m of recips) for (const ch of channels) {
    const st = ch === "ในระบบ" ? "sent" : ch === "อีเมล" ? (ok.get(m.userId) ? "queued" : "skipped") : "queued";
    rows.push({ id: id(), tenantId: t.id, broadcastId: bid, memberId: m.id, channel: ch, status: st, sentAt: st === "sent" ? now() : null });
  }
  for (let i = 0; i < rows.length; i += 500) await must(db.from("Delivery").insert(rows.slice(i, i + 500)));
  if (channels.includes("อีเมล")) await sendQueued(40);
}
async function unsubSig(tid: string, uid: string) { return (await sha(`unsub:${tid}:${uid}:${Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")}`)).slice(0, 32); }
const SITE = "https://coderasolutions.org/alumni/";
async function sendQueued(limit: number) {
  const { data: q0 } = await db.from("Delivery").select("id,tenantId,broadcastId,memberId").eq("channel", "อีเมล").eq("status", "queued").limit(limit);
  if (!q0?.length) return { sent: 0, failed: 0 };
  // ส่งด้วยบัญชีอีเมลของแต่ละองค์กร องค์กรที่ยังไม่มีบัญชี (และไม่มีบัญชีกลาง) ค้างคิวไว้ก่อน
  const MB = new Map<string, Mailer | null>();
  for (const tid of new Set(q0.map((x: any) => x.tenantId))) MB.set(tid as string, await mailerFor({ id: tid }));
  const q = q0.filter((x: any) => MB.get(x.tenantId));
  if (!q.length) return { sent: 0, failed: 0, waiting: true };
  const bids = [...new Set(q.map((x: any) => x.broadcastId))], mids = [...new Set(q.map((x: any) => x.memberId))];
  const { data: bs } = await db.from("Broadcast").select("id,subject,body,buttonLabel,buttonUrl").in("id", bids);
  const { data: ms } = await db.from("Member").select("id,userId,firstName,extra,deletedAt").in("id", mids);
  const { data: us } = await db.from("User").select("id,email,status").in("id", (ms || []).map((m: any) => m.userId).filter(Boolean));
  const B = new Map((bs || []).map((b: any) => [b.id, b])), Mm = new Map((ms || []).map((m: any) => [m.id, m])), U = new Map((us || []).map((u: any) => [u.id, u]));
  let sent = 0, failed = 0;
  for (const d of q) {
    const b: any = B.get(d.broadcastId), m: any = Mm.get(d.memberId), u: any = m && U.get(m.userId);
    if (!b || !m || !u || m.deletedAt || u.status !== "ACTIVE") { await db.from("Delivery").update({ status: "skipped" }).eq("id", d.id); continue; }
    const p = (x: string) => String(x || "").replaceAll("{ชื่อ}", m.firstName).replaceAll("{รุ่น}", String(m.extra?.gen ?? ""));
    const link = `${SITE}unsub.html?t=${encodeURIComponent(d.tenantId)}&u=${encodeURIComponent(u.id)}&k=${await unsubSig(d.tenantId, u.id)}`;
    const r = await sendMail(u.email, p(b.subject), `<p>${esc(p(b.body)).replace(/\n/g, "<br>")}</p>${b.buttonLabel && b.buttonUrl ? `<p><a href="${esc(b.buttonUrl)}">${esc(b.buttonLabel)}</a></p>` : ""}<p style="color:#888;font-size:12px">ไม่ต้องการรับข่าวทางอีเมลอีก <a href="${link}">กดเลิกรับ</a></p>`, { "List-Unsubscribe": `<${link}>` }, undefined, MB.get(d.tenantId)).then(() => true, () => false);
    await db.from("Delivery").update({ status: r ? "sent" : "failed", sentAt: now() }).eq("id", d.id);
    r ? sent++ : failed++;
  }
  return { sent, failed };
}
// LINE: ใช้ broadcast API ส่งข้อความเดียวถึงทุกคนที่แอด OA เป็นเพื่อน (ไม่ต้องรู้ userId) แล้วปิดคิว LINE ของบรอดแคสต์นั้นทั้งหมด
async function sendLineQueued() {
  const { data: q } = await db.from("Delivery").select("broadcastId,tenantId").eq("channel", "LINE").eq("status", "queued").limit(1000);
  let sent = 0, failed = 0;
  const seen = new Set<string>();
  for (const d of q || []) {
    if (seen.has(d.broadcastId)) continue; seen.add(d.broadcastId);
    const token = await lineTokenFor({ id: d.tenantId });
    if (!token) continue;
    const { data: b } = await db.from("Broadcast").select("subject,body,buttonLabel,buttonUrl").eq("id", d.broadcastId).maybeSingle();
    if (!b) continue;
    const text = [b.subject, b.body, b.buttonUrl ? `${b.buttonLabel || "ดูรายละเอียด"}: ${b.buttonUrl}` : ""].filter(Boolean).join("\n\n").replaceAll("{ชื่อ}", "").replaceAll("{รุ่น}", "").slice(0, 5000);
    const r = await fetch("https://api.line.me/v2/bot/message/broadcast", { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json", "X-Line-Retry-Key": crypto.randomUUID() },
      body: JSON.stringify({ messages: [{ type: "text", text }] }) }).then((x) => x.ok ? true : (x.text().then((e) => console.error("line", x.status, e)), false), () => false);
    await db.from("Delivery").update({ status: r ? "sent" : "failed", sentAt: now() }).eq("broadcastId", d.broadcastId).eq("channel", "LINE").eq("status", "queued");
    r ? sent++ : failed++;
  }
  return { sent, failed };
}
// งานตามเวลา: pg_cron เรียกทุกนาที ส่งบรอดแคสต์ที่ถึงเวลา แล้วทยอยส่งอีเมลในคิว
async function cron() {
  const { data: due } = await db.from("Broadcast").select("*").eq("status", "scheduled").lte("scheduledAt", now()).limit(20);
  let fired = 0;
  for (const b of due || []) {
    const { data: lock } = await db.from("Broadcast").update({ status: "sent", sentAt: now() }).eq("id", b.id).eq("status", "scheduled").select("id");
    if (!lock?.length) continue;
    const t = { id: b.tenantId };
    const recips = await audience(t, b.filter || {});
    await db.from("Broadcast").update({ recipients: recips.length }).eq("id", b.id);
    await deliver(t, b.id, b.channels || [], recips);
    fired++;
  }
  const mail = await sendQueued(300);
  const line = await sendLineQueued();
  return { ok: true, fired, ...mail, line };
}
async function unsub(body: any) {
  const tid = clean(body.t, 40), uid = clean(body.u, 40);
  if (!tid || !uid || clean(body.k, 64) !== await unsubSig(tid, uid)) throw new E(400, "ลิงก์เลิกรับไม่ถูกต้อง");
  const { data: u } = await db.from("User").select("id").eq("tenantId", tid).eq("id", uid).maybeSingle();
  if (!u) throw new E(404, "ไม่พบบัญชี");
  await must(db.from("ConsentRecord").insert({ id: id(), tenantId: tid, userId: uid, kind: "news", version: "unsub-link", granted: false, at: now() }));
  await db.from("AuditLog").insert({ id: id(), tenantId: tid, actorId: uid, action: "consent.unsubscribe", target: "user:" + uid });
  const { data: t } = await db.from("Tenant").select("name").eq("id", tid).maybeSingle();
  return { ok: true, org: t?.name || "" };
}
// ---------- ใบเสร็จ PDF ----------
let FONT: Uint8Array | null = null, FONTB: Uint8Array | null = null;
async function fonts() {
  const get = async (w: string) => new Uint8Array(await (await fetch(`https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/sarabun/Sarabun-${w}.ttf`)).arrayBuffer());
  if (!FONT) FONT = await get("Regular");
  if (!FONTB) FONTB = await get("Bold");
  return [FONT, FONTB];
}
function bahtText(n: number) {
  const d = ["", "หนึ่ง", "สอง", "สาม", "สี่", "ห้า", "หก", "เจ็ด", "แปด", "เก้า"], u = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];
  const grp = (x: number): string => {
    if (x >= 1e6) return grp(Math.floor(x / 1e6)) + "ล้าน" + grp(x % 1e6);
    const s = String(x); let o = "";
    for (let i = 0; i < s.length; i++) {
      const v = +s[i], pos = s.length - i - 1;
      if (!v) continue;
      if (pos === 1 && v === 1) o += "สิบ"; else if (pos === 1 && v === 2) o += "ยี่สิบ"; else if (pos === 0 && v === 1 && s.length > 1) o += "เอ็ด"; else o += d[v] + u[pos];
    }
    return o;
  };
  const b = Math.floor(n), st = Math.round((n - b) * 100);
  return (b ? grp(b) + "บาท" : "") + (st ? grp(st) + "สตางค์" : "ถ้วน");
}
async function receiptPdf(r: { org: string; addr: string; taxId: string; title: string; number: string; date: string; payer: string; payerTax: string; campaign: string; amount: number; note: string }) {
  const { PDFDocument, rgb } = await import("npm:pdf-lib@1.17.1");
  const fontkit = (await import("npm:@pdf-lib/fontkit@1.1.1")).default;
  const [fr, fb] = await fonts();
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  const R = await doc.embedFont(fr, { subset: true }), Bd = await doc.embedFont(fb, { subset: true });
  const pg = doc.addPage([595.28, 841.89]); const ink = rgb(0.08, 0.08, 0.08), mute = rgb(0.4, 0.4, 0.4);
  let y = 790;
  const tx = (s: string, x: number, yy: number, o: any = {}) => pg.drawText(String(s || ""), { x, y: yy, size: o.size || 11, font: o.b ? Bd : R, color: o.c || ink });
  tx(r.org, 50, y, { b: true, size: 16 }); y -= 18;
  if (r.addr) { tx(r.addr, 50, y, { c: mute, size: 10 }); y -= 14; }
  if (r.taxId) { tx("เลขประจำตัวผู้เสียภาษี " + r.taxId, 50, y, { c: mute, size: 10 }); y -= 14; }
  tx(r.title, 545 - Bd.widthOfTextAtSize(r.title, 18), 790, { b: true, size: 18 });
  tx("เลขที่ " + r.number, 545 - R.widthOfTextAtSize("เลขที่ " + r.number, 11), 768);
  tx("วันที่ " + r.date, 545 - R.widthOfTextAtSize("วันที่ " + r.date, 11), 752);
  y = 700; pg.drawLine({ start: { x: 50, y: y + 14 }, end: { x: 545, y: y + 14 }, thickness: 0.6, color: mute });
  tx("ได้รับเงินจาก", 50, y, { c: mute }); tx(r.payer, 185, y, { b: true }); y -= 18;
  if (r.payerTax) { tx("เลขประจำตัวผู้เสียภาษี", 50, y, { c: mute }); tx(r.payerTax, 185, y); y -= 18; }
  tx("เพื่อ", 50, y, { c: mute }); tx(r.campaign, 185, y); y -= 34;
  pg.drawRectangle({ x: 50, y: y - 10, width: 495, height: 40, color: rgb(0.95, 0.95, 0.93) });
  tx("จำนวนเงิน", 62, y + 4, { c: mute }); const amt = r.amount.toLocaleString("en-US", { minimumFractionDigits: 2 }) + " บาท";
  tx(amt, 533 - Bd.widthOfTextAtSize(amt, 14), y + 2, { b: true, size: 14 }); y -= 30;
  tx("(" + bahtText(r.amount) + ")", 50, y); y -= 40;
  if (r.note) for (const line of r.note.split("\n")) { tx(line, 50, y, { c: mute, size: 9.5 }); y -= 13; }
  tx("ออกโดยระบบอิเล็กทรอนิกส์ ไม่ต้องลงลายมือชื่อ", 50, 60, { c: mute, size: 9 });
  return await doc.save();
}
async function issueReceipt(t: any, cfg: any, pledgeId: string, type: string, number: string) {
  const { data: pl } = await db.from("Pledge").select("id,memberId,payerName,payerType,amount,wantsTaxDeduction,campaignId,taxIdEnc").eq("tenantId", t.id).eq("id", pledgeId).single();
  const { data: cp } = await db.from("Campaign").select("name").eq("id", pl.campaignId).maybeSingle();
  const fin = cfg.finance || {}, d = new Date(Date.now() + 7 * 36e5); // วันที่บนใบเสร็จตามเวลาไทย
  const th = `${d.getUTCDate()} ${["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."][d.getUTCMonth()]} ${d.getUTCFullYear() + 543}`;
  const tax = pl.taxIdEnc ? await decTax(pl.taxIdEnc) : "";
  const bytes = await receiptPdf({ org: fin.legalName || t.name, addr: fin.address || "", taxId: fin.taxId || "", title: type === "INV" ? "ใบเสร็จรับเงิน (สปอนเซอร์)" : "ใบเสร็จรับเงินบริจาค",
    number, date: th, payer: pl.payerName, payerTax: tax ? tax.replace(/^(\d)(\d{4})(\d{5})(\d{2})(\d)$/, "$1-$2-$3-$4-$5") : "", campaign: cp?.name || "", amount: +pl.amount,
    note: type === "DN" ? (pl.wantsTaxDeduction ? "ผู้บริจาคแจ้งความประสงค์ใช้สิทธิลดหย่อนภาษี ข้อมูลส่งเข้าระบบ e-Donation ของกรมสรรพากรโดยผู้รับบริจาค" : "") : "เงินสนับสนุนตามแพ็กเกจสปอนเซอร์" });
  const key = `${t.id}/${number}.pdf`;
  const up = await db.storage.from("receipts").upload(key, bytes, { contentType: "application/pdf", upsert: false });
  if (up.error) { console.error(up.error); return null; }
  await db.from("TaxDocument").update({ pdfKey: key }).eq("tenantId", t.id).eq("number", number);
  const rmail = await mailerFor(t);
  if (rmail && pl.memberId) {
    const { data: m } = await db.from("Member").select("userId").eq("id", pl.memberId).maybeSingle();
    const { data: u } = m ? await db.from("User").select("email").eq("id", m.userId).maybeSingle() : { data: null };
    if (u?.email) await sendMail(u.email, `ใบเสร็จ ${number} · ${t.name}`, `<p>ขอบคุณที่ร่วมสนับสนุน ${esc(cp?.name || "")}</p><p>แนบใบเสร็จเลขที่ ${number} มาในอีเมลนี้</p>`, undefined,
      [{ filename: `${number}.pdf`, content: btoa(Array.from(bytes, (x) => String.fromCharCode(x)).join("")) }], rmail).catch((e) => console.error(e));
  }
  return key;
}
// ---------- snapshot:ข้อมูลทั้งหมดที่หน้าเว็บต้องใช้ ในรูปแบบเดียวกับต้นแบบ ----------
const VMAP: Record<string, string> = { PUBLIC_MEMBERS: "pub", SAME_UNIT: "cls", ADMINS: "hide", HIDDEN: "hide" };
const fmtMonth = (d: string | null) => { if (!d) return ""; const x = new Date(d); return ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."][x.getUTCMonth()] + " " + (x.getUTCFullYear() + 543); };
async function snapshot(t: any, org: any, cfg: any, c: any, a: any) {
  const owner = isOwner(c.roles), leads = leadUnits(c.roles).map(genOf), admin = owner || leads.length > 0;
  const active = c.u?.status === "ACTIVE";
  const { data: units } = await db.from("OrgUnit").select("id,sort,meta").eq("tenantId", t.id).eq("level", "gen").order("sort");
  const o = { ...org, gens: (units || []).map((u: any) => u.sort), rooms: cfg.orgLevels?.[1]?.count || 0, yearLabel: cfg.orgLevels?.[0]?.yearLabel || "เข้าปี",
    yearOffset: cfg.orgLevels?.[0]?.yearOffset ?? org.base, school: cfg.brand?.school || t.name, level: cfg.brand?.level || "", owner, leads, admin, status: c.u?.status || null };
  if (!c.m) return { org: o, members: [], me: -1, biz: [], news: [], campaigns: [] };
  // สมาชิกที่เห็นได้: ผู้ดูแลสูงสุดเห็นทุกสถานะ คนอื่นเห็นเฉพาะที่ยืนยันแล้ว (และตัวเอง)
  let qb = db.from("Member").select("id,userId,firstName,lastName,nickname,headline,about,city,avatarKey,status,extra,visibility,listed,createdAt").eq("tenantId", t.id).is("deletedAt", null).order("createdAt");
  if (!owner && !(active && leads.length)) qb = active ? qb.or(`status.eq.ACTIVE,id.eq.${c.m.id}`) : qb.eq("id", c.m.id);
  const { data: ms } = await qb.limit(5000);
  const list = (ms || []).filter((m: any) => owner || m.id === c.m.id || (m.status === "ACTIVE" && m.listed !== false) || (leads.includes(m.extra?.gen) && m.status !== "ACTIVE"));
  const { data: lnk } = await db.from("LineLink").select("memberId").eq("tenantId", t.id).eq("memberId", c.m.id);
  const { data: donors } = await db.from("Pledge").select("memberId").eq("tenantId", t.id);
  const donorSet = new Set((donors || []).map((d: any) => d.memberId));
  const ids = list.map((m: any) => m.id);
  const inIds = (q: any) => (ids.length ? q.in("memberId", ids) : q.eq("memberId", "-"));
  const [{ data: jobs }, { data: edus }, { data: mex }, { data: cts }, { data: bz }, { data: lr }, { data: bimg }, { data: bm }] = await Promise.all([
    inIds(db.from("Job").select("memberId,company,title,industry,start,end,current,sort").eq("tenantId", t.id)).order("sort"),
    inIds(db.from("Education").select("memberId,institution,degree,field,endYear,sort").eq("tenantId", t.id)).order("sort"),
    inIds(db.from("MemberExpertise").select("memberId,Expertise(label)").eq("tenantId", t.id)),
    inIds(db.from("Contact").select("memberId,kind,value,visibility").eq("tenantId", t.id)),
    inIds(db.from("Business").select("id,memberId,name,category,detail,phone,website,lineOa,visibility,ownerRole").eq("tenantId", t.id)).order("createdAt"),
    db.from("AdminRole").select("userId,role,unitId").eq("tenantId", t.id),
    db.from("BusinessImage").select("businessId,key,sort").eq("tenantId", t.id).order("sort"),
    db.from("BusinessMember").select("id,businessId,memberId,role,status").eq("tenantId", t.id).order("createdAt"),
  ]);
  const myGen = c.m.extra?.gen;
  const ctx2 = { ...c, m: c.m };
  const bizList = (bz || []).filter((b: any) => { const m = list.find((x: any) => x.id === b.memberId); return m && (m.status === "ACTIVE" || m.id === c.m.id) && canSee(b.visibility, ctx2, m.extra?.gen, b.memberId === c.m.id); });
  const bIdx = (id: string) => bizList.findIndex((b: any) => b.id === id);
  // ทีมธุรกิจ: คนอื่นเห็นเฉพาะที่ยืนยันแล้ว เจ้าของและคนที่ถูกเชิญเห็นคำเชิญที่รออยู่
  const team = (bm || []).filter((r: any) => bIdx(r.businessId) >= 0 && (r.status === "ACTIVE" || r.memberId === c.m.id || bizList[bIdx(r.businessId)].memberId === c.m.id));
  const members = list.map((m: any, i: number) => {
    const x = m.extra || {}, self = m.id === c.m.id, g = x.gen, v = m.visibility || {};
    const js = (jobs || []).filter((j: any) => j.memberId === m.id);
    const cur = js.find((j: any) => j.current) || js[0];
    const ctOf = (k: string) => (cts || []).find((q: any) => q.memberId === m.id && q.kind === k);
    const ct: Record<string, string> = {}, vs: Record<string, string> = {};
    for (const k of ["line", "email", "phone", "facebook", "linkedin", "instagram"]) {
      const q = ctOf(k);
      vs[k] = q ? VMAP[q.visibility] || "cls" : (k === "email" ? "pub" : "cls");
      if (q && canSee(q.visibility, ctx2, g, self)) ct[k] = q.value;
    }
    const seeJobs = canSee(vis(v.jobs, "PUBLIC_MEMBERS"), ctx2, g, self);
    const roles = (lr || []).filter((r: any) => r.userId === m.userId);
    return {
      id: i, uid: m.id, name: m.firstName + " " + m.lastName, fn: m.firstName, ln: m.lastName, nick: m.nickname || "", cls: g, room: x.room || 0,
      co: (seeJobs && cur?.company) || x.company || "", pos: (seeJobs && cur?.title) || x.title || "", ind: (cur?.industry) || x.ind || "",
      exp: (mex || []).filter((r: any) => r.memberId === m.id).map((r: any) => r.Expertise?.label).filter(Boolean),
      biz: bizList.findIndex((b: any) => b.memberId === m.id),
      bizRoles: [...bizList.map((b: any, k: number) => b.memberId === m.id ? { b: k, role: b.ownerRole || "เจ้าของ", own: true } : null).filter(Boolean),
        ...team.filter((r: any) => r.memberId === m.id && r.status === "ACTIVE").map((r: any) => ({ b: bIdx(r.businessId), role: r.role, own: false }))],
      city: m.city || "", st: m.status === "ACTIVE" ? "ok" : m.status === "SUSPENDED" ? "off" : "wait",
      vis: { phone: vs.phone, email: vs.email, line: vs.line, jobs: VMAP[vis(v.jobs, "PUBLIC_MEMBERS")], biz: VMAP[vis(v.biz, "PUBLIC_MEMBERS")], listed: m.listed !== false, set: Object.keys(v).length > 0 },
      headline: m.headline || "", user: owner || leads.includes(g) ? m.userId : "", donor: donorSet.has(m.id), lineLinked: self ? !!lnk?.length : undefined,
      ct, about: canSee(vis(v.about, "PUBLIC_MEMBERS"), ctx2, g, self) ? m.about || "" : "",
      jobs: seeJobs ? js.map((j: any) => ({ co: j.company, pos: j.title, ind: j.industry || "", from: j.start ? String(j.start).slice(0, 7) : "", to: j.end ? String(j.end).slice(0, 7) : "", cur: j.current, when: (fmtMonth(j.start) || "") + (j.current ? " – ปัจจุบัน" : j.end ? " – " + fmtMonth(j.end) : "") })) : [],
      edu: (edus || []).filter((e: any) => e.memberId === m.id).map((e: any) => ({ inst: e.institution, deg: [e.degree, e.field].filter(Boolean).join(" "), end: e.endYear || "" })),
      avatar: avatarUrl(m.avatarKey, x.avatar || ""), joined: i, lead: roles.some((r: any) => r.role === "UNIT_ADMIN"), owner: roles.some((r: any) => r.role === "OWNER"),
      sid: self || owner ? x.sid || "" : "", method: self || owner ? x.method || "" : "",
    };
  });
  const me = members.findIndex((m: any) => m.uid === c.m.id);
  const biz = bizList.map((b: any) => ({ id: b.id, owner: members.findIndex((m: any) => m.uid === b.memberId), name: b.name, cat: b.category, detail: b.detail || "", phone: b.phone || "", web: b.website || "", line: b.lineOa || "",
    imgs: (bimg || []).filter((x: any) => x.businessId === b.id).map((x: any) => avatarUrl(x.key)), vis: b.memberId === c.m.id ? VMAP[b.visibility] : undefined,
    ownerRole: b.ownerRole || "", team: team.filter((r: any) => r.businessId === b.id).map((r: any) => ({ id: r.id, m: members.findIndex((x: any) => x.uid === r.memberId), role: r.role, st: r.status === "ACTIVE" ? "ok" : "wait" })).filter((x: any) => x.m >= 0) }));
  const invites = team.filter((r: any) => r.memberId === c.m.id && r.status === "PENDING").map((r: any) => ({ id: r.id, b: bIdx(r.businessId), role: r.role }));
  // ข่าวในระบบที่ส่งถึงฉัน
  const { data: bcs } = await db.from("Broadcast").select("id,subject,body,buttonLabel,buttonUrl,channels,filter,status,campaignId,recipients,scheduledAt,sentAt,createdAt,approvedBy,createdBy").eq("tenantId", t.id).order("createdAt", { ascending: false }).limit(100);
  const hits = (f: any) => (!f?.grp || (f.grp === "ประธานรุ่น" && members[me]?.lead) || (f.grp === "เจ้าของธุรกิจ" && members[me]?.biz >= 0)) && (!f?.gens?.length || f.gens.includes(myGen)) && (!f?.room || +f.room === (c.m.extra?.room || 0));
  const news = active ? (bcs || []).filter((b: any) => b.status === "sent" && (b.channels || []).includes("ในระบบ") && hits(b.filter)).slice(0, 3).map((b: any) => ({ s: b.subject, body: b.body, btn: b.buttonLabel || "", link: b.buttonUrl || "" })) : [];
  // แคมเปญ
  const { data: cps } = await db.from("Campaign").select("id,name,kind,goal,endsAt,detail,coverKey,status,createdAt").eq("tenantId", t.id).order("createdAt");
  const { data: pls } = await db.from("Pledge").select("id,campaignId,memberId,kind,payerType,payerName,wantsTaxDeduction,amount,tierId,benefitsDone,createdAt").eq("tenantId", t.id).order("createdAt", { ascending: false }).limit(2000);
  const { data: pays } = await db.from("Payment").select("id,pledgeId,method,amount,status,slipKey,confirmedAt").eq("tenantId", t.id);
  const { data: docs } = await db.from("TaxDocument").select("pledgeId,type,number,eDonation").eq("tenantId", t.id);
  const paid = (pid: string) => (pays || []).filter((p: any) => p.pledgeId === pid && p.status === "confirmed").reduce((s: number, p: any) => s + Number(p.amount), 0);
  const campaigns = (cps || []).map((cp: any) => {
    const ps = (pls || []).filter((p: any) => p.campaignId === cp.id);
    const got = ps.reduce((s: number, p: any) => s + paid(p.id), 0);
    const ended = cp.status !== "open" || new Date(cp.endsAt) < new Date();
    const d = new Date(cp.endsAt);
    return { id: cp.id, n: cp.name, t: cp.kind === "sponsor" ? "สปอนเซอร์" : "บริจาค", goal: Number(cp.goal), got, ppl: ps.filter((p: any) => paid(p.id) > 0).length,
      end: ended ? "ปิดแล้ว" : `ปิด ${d.getUTCDate()} ${fmtMonth(cp.endsAt)}`, endDate: String(cp.endsAt).slice(0, 10), d: cp.detail || "", img: cp.coverKey || "cover-1", open: !ended };
  });
  const [ne, nl] = c.u ? await Promise.all([newsOk(t, [c.u.id]), newsOk(t, [c.u.id], "news_line")]) : [new Map(), new Map()];
  const out: any = { org: o, members, me, biz, invites, news, campaigns, promptpay: cfg.finance?.promptpay || "", bank: cfg.finance?.bank || "", taxStatus: cfg.finance?.taxStatus || "",
    my: { news: !!ne.get(c.u?.id), newsLine: !!nl.get(c.u?.id) }, lineReady: !!(await lineTokenFor(t)) };
  if (admin) {
    const pendingReq = await db.from("SignupRequest").select("userId").eq("tenantId", t.id).is("decision", null);
    out.pendingUsers = (pendingReq.data || []).map((r: any) => r.userId);
    out.broadcasts = (bcs || []).map((b: any) => ({ id: b.id, s: b.subject, body: b.body, btn: b.buttonLabel || "", link: b.buttonUrl || "", ch: b.channels || [], a: b.filter?.gens || [], room: b.filter?.room || "", grp: b.filter?.grp || "",
      st: b.status === "sent" ? "sent" : b.status === "scheduled" ? "sched" : b.status === "approval" ? "wait" : b.status, n: b.recipients, ok: b.recipients, open: "–", at: b.scheduledAt ? new Date(b.scheduledAt).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "", mine: b.createdBy === c.u.id }));
    // สลิปอยู่ใน bucket ส่วนตัว ให้ลิงก์ชั่วคราว 1 ชั่วโมงเฉพาะผู้ดูแลสูงสุด
    const slipUrls = new Map<string, string>();
    const keys = owner ? (pays || []).map((p: any) => p.slipKey).filter(Boolean) : [];
    if (keys.length) { const { data: su } = await db.storage.from("slips").createSignedUrls(keys, 3600); for (const x of su || []) if (x.signedUrl && x.path) slipUrls.set(x.path, x.signedUrl); }
    out.payments = (pls || []).filter((p: any) => p.kind !== "sponsor").map((p: any) => {
      const pay = (pays || []).find((x: any) => x.pledgeId === p.id), doc = (docs || []).find((x: any) => x.pledgeId === p.id);
      return { id: p.id, cp: (cps || []).findIndex((x: any) => x.id === p.campaignId), who: p.payerName, type: p.payerType === "company" ? "นิติบุคคล" : "บุคคล", amt: Number(p.amount), method: pay?.method === "promptpay" ? "PromptPay" : "โอน + สลิป",
        st: pay?.status === "confirmed" ? "ok" : "slip", slip: pay?.slipKey ? slipUrls.get(pay.slipKey) || "" : "", doc: doc?.number || "", ed: !p.wantsTaxDeduction ? "no" : doc?.eDonation === "recorded" ? "sent" : "wait" };
    });
    out.sponsors = (pls || []).filter((p: any) => p.kind === "sponsor").map((p: any) => {
      const pay = (pays || []).find((x: any) => x.pledgeId === p.id), doc = (docs || []).find((x: any) => x.pledgeId === p.id);
      return { id: p.id, cp: (cps || []).findIndex((x: any) => x.id === p.campaignId), name: p.payerName, tier: p.tierId || "", amt: Number(p.amount), st: pay?.status === "confirmed" ? "ok" : "bill", doc: doc?.number || "", ben: [!!p.benefitsDone?.web, !!p.benefitsDone?.bc, !!p.benefitsDone?.stage] };
    });
    if (!owner) { out.payments = []; out.sponsors = []; }
    const { count: consent } = await db.from("ConsentRecord").select("id", { count: "exact", head: true }).eq("tenantId", t.id).eq("kind", "news").eq("granted", true);
    const { count: lineN } = await db.from("LineLink").select("memberId", { count: "exact", head: true }).eq("tenantId", t.id);
    const m0 = new Date(); m0.setUTCDate(1); m0.setUTCHours(0, 0, 0, 0);
    const { count: mailSent } = await db.from("Delivery").select("id", { count: "exact", head: true }).eq("tenantId", t.id).eq("channel", "อีเมล").eq("status", "sent").gte("sentAt", m0.toISOString());
    const total = members.filter((m: any) => m.st === "ok").length;
    out.stats = { total, rate: total ? Math.min(1, (consent || 0) / total) : 0, mailSent: mailSent || 0, mailQuota: +(Deno.env.get("MAIL_QUOTA") || 3000),
      sentMonth: (bcs || []).filter((b: any) => b.status === "sent" && b.sentAt && new Date(b.sentAt) >= m0).length,
      complete: total ? Math.round(members.filter((m: any) => m.st === "ok" && m.avatar && m.jobs.length && Object.keys(m.ct).length).length / total * 100) : 0,
      consent: consent || 0, line: lineN || 0, mail: !!(await mailerFor(t)), docs: (docs || []).length, promptpayPct: (pays || []).length ? Math.round((pays || []).filter((p: any) => p.method === "promptpay").length / (pays || []).length * 100) : 0 };
    out.roles = (lr || []).map((r: any) => ({ m: members.findIndex((m: any) => (ms || []).find((x: any) => x.id === m.uid)?.userId === r.userId), role: r.role, gen: r.unitId ? genOf(r.unitId) : null }));
  }
  return out;
}

// ---------- Platform Console ----------
async function consoleHandle(body: any, a: any) {
  let { data: pu } = await db.from("PlatformUser").select("id,email,name,role,disabledAt").eq("email", a.email).maybeSingle();
  if (!pu) {
    // เริ่มต้น: ยังไม่มีทีมในระบบ ให้ผู้ดูแลสูงสุดของสมาคมใดก็ได้ (คนที่ตั้งระบบ) เป็นเจ้าของ Console คนแรก
    const { count } = await db.from("PlatformUser").select("id", { count: "exact", head: true });
    if (!count) {
      const { data: us } = await db.from("User").select("id").eq("authSub", a.sub);
      const { count: own } = us?.length ? await db.from("AdminRole").select("id", { count: "exact", head: true }).eq("role", "OWNER").in("userId", us.map((u: any) => u.id)) : { count: 0 };
      if (own) {
        pu = await must(db.from("PlatformUser").insert({ id: id(), email: a.email, name: a.name || a.email, role: "OWNER" }).select("id,email,name,role,disabledAt").single());
        await db.from("PlatformAuditLog").insert({ id: id(), actorId: pu!.id, action: "team:bootstrap", reason: "ผู้ใช้ Console คนแรก" });
      }
    }
  }
  if (!pu || pu.disabledAt) throw new E(403, "บัญชีนี้ไม่มีสิทธิ์เข้า Console");
  await db.from("PlatformUser").update({ lastLoginAt: now() }).eq("id", pu.id);
  const log = (action: string, tenantId: string | null, diff?: any, reason?: string) => db.from("PlatformAuditLog").insert({ id: id(), actorId: pu!.id, tenantId, action, diff: diff || null, reason: reason || null });
  const ownerOnly = () => { if (pu!.role !== "OWNER") throw new E(403, "เฉพาะเจ้าของ Console"); };

  switch (body.action) {
    case "c.me": return { me: { name: pu.name, email: pu.email, role: pu.role } };
    case "c.overview": {
      const { data: ts } = await db.from("Tenant").select("id,slug,name,status,config,plan,suspendedReason,createdAt").order("createdAt");
      const out = [];
      for (const t of ts || []) {
        const [{ count: act }, { count: pen }, { data: dom }, { count: ros }] = await Promise.all([
          db.from("Member").select("id", { count: "exact", head: true }).eq("tenantId", t.id).eq("status", "ACTIVE").is("deletedAt", null),
          db.from("SignupRequest").select("id", { count: "exact", head: true }).eq("tenantId", t.id).is("decision", null),
          db.from("Domain").select("host,primary,verified").eq("tenantId", t.id),
          db.from("RosterHash").select("hash", { count: "exact", head: true }).eq("tenantId", t.id),
        ]);
        out.push({ id: t.id, code: t.config?.orgCode || "", name: t.name, short: t.config?.brand?.short || "", status: t.status, reason: t.suspendedReason || "", plan: t.plan, active: act || 0, pending: pen || 0, roster: ros || 0, domains: dom || [], createdAt: t.createdAt });
      }
      return { tenants: out };
    }
    case "c.tenant": {
      const tid = clean(body.id, 40);
      const { data: t } = await db.from("Tenant").select("*").eq("id", tid).maybeSingle();
      if (!t) throw new E(404, "ไม่พบสมาคม");
      const [{ data: ms }, { data: pend }, { data: au }, { data: roles }] = await Promise.all([
        db.from("Member").select("id,userId,firstName,lastName,status,extra,createdAt").eq("tenantId", tid).is("deletedAt", null).order("createdAt", { ascending: false }).limit(300),
        db.from("SignupRequest").select("userId,unitId,submitted,createdAt").eq("tenantId", tid).is("decision", null),
        db.from("AuditLog").select("actorId,action,target,at").eq("tenantId", tid).order("at", { ascending: false }).limit(100),
        db.from("AdminRole").select("userId,role,unitId").eq("tenantId", tid),
      ]);
      await log("tenant:view", tid, null, clean(body.reason, 200) || "ดูข้อมูลสมาคม");
      return { tenant: { id: t.id, name: t.name, status: t.status, reason: t.suspendedReason || "", config: t.config, plan: t.plan },
        members: (ms || []).map((m: any) => ({ id: m.id, fn: m.firstName, ln: m.lastName, gen: m.extra?.gen, status: m.status, method: m.extra?.method || "", at: m.createdAt,
          roles: (roles || []).filter((r: any) => r.userId === m.userId).map((r: any) => r.role === "UNIT_ADMIN" ? "ผู้นำรุ่น " + genOf(r.unitId) : r.role) })),
        pending: (pend || []).map((r: any) => ({ gen: genOf(r.unitId), fn: r.submitted?.fn, ln: r.submitted?.ln, at: r.createdAt })),
        audit: au || [] };
    }
    case "c.createTenant": {
      ownerOnly();
      const code = clean(body.code, 12).toUpperCase();
      if (!/^[A-Z][A-Z0-9]{1,11}$/.test(code)) throw new E(400, "รหัสองค์กรใช้ A–Z และตัวเลข 2–12 ตัว");
      const tid = code.toLowerCase();
      const { data: ex } = await db.from("Tenant").select("id").or(`id.eq.${tid},config->>orgCode.eq.${code}`).limit(1);
      if (ex?.length) throw new E(409, "รหัสองค์กรนี้มีแล้ว");
      const name = clean(body.name, 120), short = clean(body.short, 40) || code;
      const ownerEmail = clean(body.ownerEmail, 120).toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ownerEmail)) throw new E(400, "ใส่อีเมลเจ้าของคนแรก");
      const base = +body.base, gens = Math.min(200, Math.max(1, +body.gens || 1));
      if (!name || !(base >= 2400 && base <= 2700)) throw new E(400, "ใส่ชื่อและปีฐานของรุ่น (พ.ศ.)");
      const fac = clean(body.facultyCode, 4), lvl = clean(body.levelDigit, 1);
      const config = {
        orgCode: code, brand: { short }, ownerEmail,
        auth: { google: true, emailOtp: !!body.otpDomain },
        orgLevels: [{ key: "gen", label: "รุ่น", fromEntryYear: { base } }],
        signup: {
          methods: ["leaderCode", "memberId"], approval: "autoIfVerified",
          leaderCode: { prefix: code.slice(0, 2), ttlDays: 7, singleUse: true, issuedBy: "cohortLead" },
          memberId: { label: clean(body.idLabel, 40) || "รหัสสมาชิก", format: fac ? "chula" : "free",
            rule: fac ? { length: 10, levelDigit: { pos: 2, value: lvl || "3" }, facultyCode: { pos: 8, value: fac }, entryYearDigits: [0, 2] } : null,
            recentFromEntryYear: +body.recentFrom || null, recentVerify: body.otpDomain ? `otp:{id}@${clean(body.otpDomain, 60)}` : null },
        },
      };
      await must(db.from("Tenant").insert({ id: tid, slug: tid, name, status: "ACTIVE", config, updatedAt: now() }), "สร้างสมาคมไม่สำเร็จ");
      const units = Array.from({ length: gens }, (_, i) => ({ id: `${tid}-g${i + 1}`, tenantId: tid, level: "gen", name: `รุ่น ${i + 1}`, sort: i + 1, meta: { entryYear: base + i + 1 }, path: `/${i + 1}` }));
      await must(db.from("OrgUnit").insert(units));
      if (body.domain) await db.from("Domain").insert({ host: clean(body.domain, 120).toLowerCase(), tenantId: tid, primary: true });
      await log("tenant:create", tid, { code, name, gens });
      return { ok: true, id: tid };
    }
    case "c.updateTenant": {
      ownerOnly();
      const tid = clean(body.id, 40);
      const { data: t } = await db.from("Tenant").select("id,config,status,name").eq("id", tid).maybeSingle();
      if (!t) throw new E(404, "ไม่พบสมาคม");
      const patch: any = { updatedAt: now() };
      if (body.name) patch.name = clean(body.name, 120);
      if (body.status) {
        if (!["ACTIVE", "SUSPENDED_READONLY", "SUSPENDED", "ARCHIVED"].includes(body.status)) throw new E(400, "สถานะไม่ถูกต้อง");
        patch.status = body.status; patch.suspendedReason = body.status === "ACTIVE" ? null : clean(body.reason, 200) || null;
      }
      const cfg = structuredClone(t.config || {});
      if (body.short) { cfg.brand = { ...(cfg.brand || {}), short: clean(body.short, 40) }; }
      if (body.ownerEmail !== undefined) {
        const em = clean(body.ownerEmail, 120).toLowerCase();
        if (em && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) throw new E(400, "อีเมลเจ้าของไม่ถูกต้อง");
        if (em) cfg.ownerEmail = em; // ไม่ยอมให้ลบทิ้ง: ถ้าไม่มี ownerEmail ใครเข้าก่อนก็เป็นเจ้าของได้
      }
      cfg.signup = cfg.signup || {}; cfg.signup.memberId = cfg.signup.memberId || {};
      if (body.idLabel) cfg.signup.memberId.label = clean(body.idLabel, 40);
      if (body.recentFrom !== undefined) cfg.signup.memberId.recentFromEntryYear = +body.recentFrom || null;
      if (body.otpDomain !== undefined) cfg.signup.memberId.recentVerify = body.otpDomain ? `otp:{id}@${clean(body.otpDomain, 60)}` : null;
      patch.config = cfg;
      await must(db.from("Tenant").update(patch).eq("id", tid));
      if (body.addGens) {
        const { count } = await db.from("OrgUnit").select("id", { count: "exact", head: true }).eq("tenantId", tid);
        const n = Math.min(+body.addGens, 50), from = (count || 0) + 1, base = cfg.orgLevels?.[0]?.fromEntryYear?.base ?? 2535;
        await must(db.from("OrgUnit").insert(Array.from({ length: n }, (_, i) => ({ id: `${tid}-g${from + i}`, tenantId: tid, level: "gen", name: `รุ่น ${from + i}`, sort: from + i, meta: { entryYear: base + from + i }, path: `/${from + i}` }))));
      }
      await log("tenant:update", tid, { ...body, action: undefined }, clean(body.reason, 200) || undefined);
      return { ok: true };
    }
    case "c.domain": {
      ownerOnly();
      const tid = clean(body.id, 40), host = clean(body.host, 120).toLowerCase();
      if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) throw new E(400, "โดเมนไม่ถูกต้อง");
      if (body.remove) await must(db.from("Domain").delete().eq("host", host).eq("tenantId", tid));
      else await must(db.from("Domain").insert({ host, tenantId: tid, primary: !!body.primary }), "โดเมนนี้มีแล้ว");
      await log(body.remove ? "domain:remove" : "domain:add", tid, { host });
      return { ok: true };
    }
    case "c.team": {
      const { data } = await db.from("PlatformUser").select("id,email,name,role,disabledAt,lastLoginAt").order("createdAt");
      return { items: data || [] };
    }
    case "c.teamAdd": {
      ownerOnly();
      const email = clean(body.email, 120).toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new E(400, "อีเมลไม่ถูกต้อง");
      await must(db.from("PlatformUser").insert({ id: id(), email, name: clean(body.name, 80) || email, role: body.role === "OWNER" ? "OWNER" : "DEVELOPER" }), "มีอีเมลนี้ในทีมแล้ว");
      await log("team:add", null, { email, role: body.role });
      return { ok: true };
    }
    case "c.teamToggle": {
      ownerOnly();
      const uid = clean(body.id, 40);
      if (uid === pu.id) throw new E(400, "ปิดบัญชีตัวเองไม่ได้");
      await must(db.from("PlatformUser").update({ disabledAt: body.disable ? now() : null }).eq("id", uid));
      await log(body.disable ? "team:disable" : "team:enable", null, { id: uid });
      return { ok: true };
    }
    case "c.audit": {
      const { data } = await db.from("PlatformAuditLog").select("actorId,tenantId,action,reason,diff,at").order("at", { ascending: false }).limit(200);
      const { data: team } = await db.from("PlatformUser").select("id,name");
      return { items: (data || []).map((r: any) => ({ ...r, who: team?.find((x: any) => x.id === r.actorId)?.name || "?" })) };
    }
  }
  throw new E(400, "unknown action");
}

Deno.serve(async (req) => {
  const h = cors(req.headers.get("origin"));
  if (req.method === "OPTIONS") return new Response("ok", { headers: h });
  try {
    if (req.method !== "POST") throw new E(405, "POST only");
    const body = await req.json().catch(() => ({}));
    let out: any;
    if (body.action === "cron") {
      const k = await secret("cron_key");
      if (!k || req.headers.get("x-cron-key") !== k) throw new E(401, "bad key");
      out = await cron();
    } else if (body.action === "unsub") out = await unsub(body);
    else {
      // บัญชีทดสอบ: ใช้ได้เฉพาะองค์กรที่ config.test = true และต้องมีคีย์ทดสอบ
      const tk = req.headers.get("x-test-key");
      let a: any;
      if (tk) {
        const k = await secret("test_key");
        if (!k || tk !== k) throw new E(401, "bad test key");
        a = { sub: "test:" + clean(req.headers.get("x-test-sub"), 60), email: clean(req.headers.get("x-test-email"), 120).toLowerCase(), name: "", avatar: "", test: true };
      } else a = await authUser(req);
      if (a.test && String(body.action || "").startsWith("c.")) throw new E(403, "บัญชีทดสอบใช้ Console ไม่ได้");
      out = String(body.action || "").startsWith("c.") ? await consoleHandle(body, a) : await handle(body, a, clean((req.headers.get("x-forwarded-for") || "").split(",")[0], 60) || null);
    }
    return new Response(JSON.stringify(out), { headers: { ...h, "Content-Type": "application/json" } });
  } catch (e) {
    const code = e instanceof E ? e.code : 500;
    if (!(e instanceof E)) console.error(e);
    return new Response(JSON.stringify({ error: e instanceof E ? e.message : "ระบบขัดข้อง ลองใหม่" }), { status: code, headers: { ...h, "Content-Type": "application/json" } });
  }
});
