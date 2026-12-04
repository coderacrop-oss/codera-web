// เทสต์หลังบ้านจริง: ยิง Edge Function alumni บน Supabase กับองค์กรทดสอบ ZTA และ ZTB (config.test = true)
// ตัวตนทดสอบส่งผ่าน x-test-key (เก็บในตาราง AppSecret) ใช้ได้เฉพาะองค์กรทดสอบเท่านั้น
// ใช้: ALUMNI_TEST_KEY=... ALUMNI_CRON_KEY=... node tests/alumni-api/api.test.mjs
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";

const URL = process.env.ALUMNI_API || "https://bbiccottugbroixfcldv.supabase.co/functions/v1/alumni";
const KEY = process.env.ALUMNI_TEST_KEY, CRON = process.env.ALUMNI_CRON_KEY;
if (!KEY) { console.error("ต้องตั้ง ALUMNI_TEST_KEY"); process.exit(2); }
const RUN = Date.now().toString(36);
const sha = (s) => createHash("sha256").update(s).digest("hex");
const results = [];
let cur = "";

async function call(who, org, action, body = {}, headers = {}) {
  const h = { "content-type": "application/json", ...headers };
  if (who) Object.assign(h, { "x-test-key": KEY, "x-test-sub": who.sub, "x-test-email": who.email });
  const r = await fetch(URL, { method: "POST", headers: h, body: JSON.stringify({ action, org, ...body }) });
  const j = await r.json().catch(() => ({}));
  return { status: r.status, ...j };
}
const ok = (cond, msg, extra) => { if (!cond) throw new Error(msg + (extra !== undefined ? " · " + JSON.stringify(extra).slice(0, 300) : "")); };
async function test(area, name, fn) {
  const t0 = Date.now();
  try { await fn(); results.push({ area, name, ok: true, ms: Date.now() - t0 }); console.log("PASS", area, "·", name); }
  catch (e) { results.push({ area, name, ok: false, note: e.message, ms: Date.now() - t0 }); console.log("FAIL", area, "·", name, "→", e.message); }
}
const user = (tag, email) => ({ sub: `${tag}`, email: email || `${tag}@test.local` });
const fresh = (tag) => user(`${tag}-${RUN}`);

const ownerA = user("owner-a", "owner-a@test.local"), ownerB = user("owner-b", "owner-b@test.local");
const a1 = fresh("a1"), a2 = fresh("a2"), a3 = fresh("a3"), lead = fresh("lead"), strangerB = fresh("strangerb"), coder = fresh("coder"), rost = fresh("rost");
const joinAs = (u, org, gen, extra = {}) => call(u, org, "join", { fn: "ทดสอบ", ln: u.sub, gen, sid: extra.sid || ("S" + sha(u.sub).slice(0, 8)), method: extra.method || "sid", accept: true, ...extra });
const meOf = async (u, org) => (await call(u, org, "me")).member;

// ---------- 1) แยกข้อมูลระหว่างองค์กร ----------
await test("แยกองค์กร", "บัญชีทดสอบเข้าองค์กรจริงไม่ได้", async () => {
  const r = await call(a1, "CSCU", "snapshot");
  ok(r.status === 403, "ควรได้ 403", r);
});
await test("ผู้ดูแลคนแรก", "คนที่อีเมลไม่ตรง ownerEmail ไม่ได้เป็นผู้ดูแลสูงสุด", async () => {
  const r = await joinAs(strangerB, "ZTB", 1);
  ok(r.ok && r.status !== 409, "สมัครไม่ผ่าน", r);
  const me = await call(strangerB, "ZTB", "me");
  ok(!me.owner, "ไม่ควรเป็นผู้ดูแล", me);
  ok(me.user.status === "PENDING", "ควรรอตรวจ", me.user);
});
await test("ผู้ดูแลคนแรก", "อีเมลตรง ownerEmail ได้เป็นผู้ดูแลสูงสุด", async () => {
  for (const [u, org] of [[ownerA, "ZTA"], [ownerB, "ZTB"]]) {
    const r = await joinAs(u, org, 1);
    ok(r.ok || r.status === 409, "สมัครเจ้าของไม่ผ่าน", r);
    const me = await call(u, org, "me");
    ok(me.owner && me.user.status === "ACTIVE", "ควรเป็นผู้ดูแลสูงสุด " + org, me);
  }
});
await test("เงื่อนไขการใช้งาน", "สมัครโดยไม่กดยอมรับเงื่อนไขไม่ได้", async () => {
  const r = await joinAs(fresh("noaccept"), "ZTA", 1, { accept: false });
  ok(r.status === 400, "ควรได้ 400", r);
});
await test("เงื่อนไขการใช้งาน", "ยังไม่ยอมรับฉบับปัจจุบันใช้งานไม่ได้ จนกว่าจะกดยอมรับ", async () => {
  for (const [u, org] of [[ownerA, "ZTA"], [ownerB, "ZTB"]]) {
    const s0 = await call(u, org, "snapshot");
    ok(s0.terms?.version, "snapshot ไม่มีฉบับเงื่อนไข", s0.terms);
    if (!s0.terms.accepted) {
      const blocked = await call(u, org, "members");
      ok(blocked.status === 428, "ควรได้ 428 ก่อนยอมรับ", blocked);
    }
    const bad = await call(u, org, "acceptTerms", { version: "1999-01-01" });
    ok(bad.status === 409, "ฉบับเก่าควรได้ 409", bad);
    ok((await call(u, org, "acceptTerms", { version: s0.terms.version })).ok, "ยอมรับไม่ผ่าน");
    const s1 = await call(u, org, "snapshot");
    ok(s1.terms.accepted === true, "ยอมรับแล้วแต่ snapshot ยังไม่บอก", s1.terms);
  }
});
await test("เงื่อนไขการใช้งาน", "สมัครพร้อมยอมรับ บันทึกหลักฐานความยินยอมทั้งสองฉบับ", async () => {
  const u = fresh("terms");
  await joinAs(u, "ZTA", 1);
  const d = await call(u, "ZTA", "myData");
  const kinds = new Set(d.consents.filter((c) => c.granted).map((c) => c.kind));
  ok(kinds.has("terms") && kinds.has("privacy"), "ไม่มีบันทึก terms/privacy", d.consents);
});
await test("แยกองค์กร", "สมาชิก A ไม่เห็นข้อมูลองค์กร B และกลับกัน", async () => {
  await joinAs(a1, "ZTA", 1);
  const sB = await call(ownerB, "ZTB", "members");
  ok(Array.isArray(sB.items), "โหลดรายชื่อ B ไม่ได้", sB);
  ok(!sB.items.some((m) => m.ln === a1.sub), "รายชื่อ B มีคนของ A หลุดมา");
  const asB = await call(a1, "ZTB", "me");
  ok(!asB.member && !asB.user, "บัญชี A กลายเป็นสมาชิก B", asB);
  const dir = await call(a1, "ZTB", "dir");
  ok(dir.status === 403, "คนนอกค้นทำเนียบ B ได้", dir);
});
await test("แยกองค์กร", "ผู้ดูแล A สั่งงานกับสมาชิกของ B ไม่ได้", async () => {
  const sB = await call(ownerB, "ZTB", "members");
  const target = sB.items.find((m) => m.ln === strangerB.sub);
  ok(target, "ไม่พบสมาชิกใน B");
  const r = await call(ownerA, "ZTA", "memberAdmin", { memberId: target.id, op: "suspend" });
  ok(r.status === 404, "ควรหาไม่เจอ (404)", r);
  const r2 = await call(ownerA, "ZTA", "decide", { userId: target.id, approve: true });
  ok(r2.status === 404, "อนุมัติข้ามองค์กรได้", r2);
});

// ---------- 2) สมัครและอนุมัติ ----------
let a1Member;
await test("สมัคร", "รหัสไม่อยู่ในรายชื่อ → รอผู้ดูแลตรวจ", async () => {
  const me = await call(a1, "ZTA", "me");
  ok(me.user.status === "PENDING", "ควรเป็น PENDING", me.user);
});
await test("สมัคร", "ผู้ดูแลอนุมัติแล้วเป็นสมาชิก", async () => {
  const p = await call(ownerA, "ZTA", "pending");
  const req = p.items.find((x) => x.ln === a1.sub);
  ok(req, "ไม่พบคำขอ", p);
  const r = await call(ownerA, "ZTA", "decide", { userId: req.userId, approve: true });
  ok(r.ok, "อนุมัติไม่ผ่าน", r);
  const me = await call(a1, "ZTA", "me");
  ok(me.user.status === "ACTIVE", "ยังไม่ ACTIVE", me.user);
  a1Member = me.member;
});
await test("สมัคร", "รหัสตรงรายชื่อที่นำเข้า (แฮช) → ผ่านทันที", async () => {
  const sid = "R" + RUN;
  const imp = await call(ownerA, "ZTA", "importRoster", { rows: [{ hash: sha(`zta:${sid}`), gen: 2 }], source: "api-test" });
  ok(imp.ok !== false && imp.status !== 400, "นำเข้าไม่ผ่าน", imp);
  const r = await joinAs(rost, "ZTA", 2, { sid });
  ok(r.status === "ACTIVE", "ควรผ่านทันที", r);
});
await test("สมัคร", "รหัสเดียวกันใช้สมัครซ้ำไม่ได้", async () => {
  const r = await joinAs(fresh("dup"), "ZTA", 2, { sid: "R" + RUN });
  ok(r.status === 409, "ควรได้ 409", r);
});
await test("สมัคร", "นำเข้ารายชื่อที่ไม่ใช่แฮชถูกปฏิเสธ", async () => {
  const r = await call(ownerA, "ZTA", "importRoster", { rows: [{ hash: "6431234523", gen: 1 }] });
  ok(r.status === 400, "ควรปฏิเสธรหัสดิบ", r);
});

// ---------- 3) ผู้นำรุ่นและขอบเขตสิทธิ์ ----------
await test("สิทธิ์", "ตั้งผู้นำรุ่น 1", async () => {
  await joinAs(lead, "ZTA", 1);
  const p = await call(ownerA, "ZTA", "pending");
  await call(ownerA, "ZTA", "decide", { userId: p.items.find((x) => x.ln === lead.sub).userId, approve: true });
  const m = await meOf(lead, "ZTA");
  const r = await call(ownerA, "ZTA", "setLeader", { memberId: m.id, on: true });
  ok(r.ok, "ตั้งไม่ผ่าน", r);
  const me = await call(lead, "ZTA", "me");
  ok(me.leads.includes(1), "ยังไม่เป็นผู้นำรุ่น 1", me);
});
await test("สิทธิ์", "ผู้นำรุ่น 1 ออกรหัสเชิญรุ่น 1 ได้ รุ่น 2 ไม่ได้", async () => {
  const c1 = await call(lead, "ZTA", "newCode", { gen: 1 });
  ok(c1.code, "ออกรหัสรุ่น 1 ไม่ได้", c1);
  const c2 = await call(lead, "ZTA", "newCode", { gen: 2 });
  ok(c2.status === 403, "ออกรหัสรุ่น 2 ได้", c2);
  const j = await call(coder, "ZTA", "join", { fn: "รหัส", ln: coder.sub, method: "code", code: c1.code, accept: true });
  ok(j.status === "ACTIVE", "สมัครด้วยรหัสเชิญไม่ผ่าน", j);
  const again = await call(fresh("reuse"), "ZTA", "join", { fn: "ซ้ำ", ln: "x", method: "code", code: c1.code, accept: true });
  ok(again.status === 400, "รหัสเชิญใช้ซ้ำได้", again);
});
await test("สิทธิ์", "ผู้นำรุ่น 1 อนุมัติคำขอรุ่น 2 ไม่ได้", async () => {
  await joinAs(a2, "ZTA", 2);
  const p = await call(ownerA, "ZTA", "pending");
  const req = p.items.find((x) => x.ln === a2.sub);
  const lp = await call(lead, "ZTA", "pending");
  ok(!lp.items.some((x) => x.ln === a2.sub), "ผู้นำรุ่น 1 เห็นคำขอรุ่น 2");
  const r = await call(lead, "ZTA", "decide", { userId: req.userId, approve: true });
  ok(r.status === 403, "ควรได้ 403", r);
  await call(ownerA, "ZTA", "decide", { userId: req.userId, approve: true });
});
await test("สิทธิ์", "ผู้นำรุ่นบรอดแคสต์ได้เฉพาะรุ่นตัวเอง", async () => {
  const r = await call(lead, "ZTA", "bcSave", { s: "ทดสอบ", body: "ข้อความ", ch: ["ในระบบ"], a: [2] });
  ok(r.status === 403, "ส่งข้ามรุ่นได้", r);
});
await test("สิทธิ์", "สมาชิกทั่วไปเรียกงานผู้ดูแลไม่ได้", async () => {
  for (const act of ["members", "export", "audit", "importRoster", "cpSave"]) {
    const r = await call(a1, "ZTA", act, {});
    ok(r.status === 403, act + " ควรได้ 403", r);
  }
});

// ---------- 4) การมองเห็นข้อมูล ----------
await test("ความเป็นส่วนตัว", "เบอร์ที่ตั้งเห็นเฉพาะรุ่นเดียวกัน ถูกตัดออกที่เซิร์ฟเวอร์", async () => {
  const r = await call(a1, "ZTA", "profile", { fn: "ทดสอบ", ln: a1.sub, contacts: [{ kind: "phone", value: "0810000000", visibility: "SAME_UNIT" }, { kind: "email", value: "x@test.local", visibility: "HIDDEN" }] });
  ok(r.ok, "บันทึกโปรไฟล์ไม่ผ่าน", r);
  const same = await call(lead, "ZTA", "member", { id: a1Member.id });
  ok(same.contacts.some((c) => c.kind === "phone"), "รุ่นเดียวกันไม่เห็นเบอร์", same.contacts);
  ok(!same.contacts.some((c) => c.kind === "email"), "เห็นอีเมลที่ซ่อน");
  const other = await call(a2, "ZTA", "member", { id: a1Member.id });
  ok(!other.contacts.some((c) => c.kind === "phone"), "ต่างรุ่นเห็นเบอร์", other.contacts);
  ok(!JSON.stringify(other).includes("0810000000"), "เบอร์หลุดในคำตอบ");
});
await test("ความเป็นส่วนตัว", "รหัสนักเรียนไม่ส่งให้สมาชิกคนอื่น", async () => {
  const other = await call(a2, "ZTA", "member", { id: a1Member.id });
  ok(!other.sid, "เห็นรหัสคนอื่น", other.sid);
});

// ---------- 5) รูปภาพ ----------
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200, 1)]).toString("base64");
await test("รูปภาพ", "รับ PNG", async () => {
  const r = await call(a1, "ZTA", "avatar", { data: "data:image/png;base64," + png });
  ok(r.ok && /\.png$/.test(r.avatar), "ไม่รับ PNG", r);
});
await test("รูปภาพ", "ไฟล์ที่ไม่ใช่รูป (ปลอมนามสกุล) ถูกปฏิเสธ", async () => {
  const r = await call(a1, "ZTA", "avatar", { data: "data:image/jpeg;base64," + Buffer.from("<script>alert(1)</script>".repeat(10)).toString("base64") });
  ok(r.status === 400, "รับไฟล์ปลอม", r);
});
await test("รูปภาพ", "เกิน 5 MB ถูกปฏิเสธ", async () => {
  const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(5 * 1024 * 1024 + 10)]).toString("base64");
  const r = await call(a1, "ZTA", "avatar", { data: big });
  ok(r.status === 400 || r.status === 413 || r.status === 546, "รับไฟล์ใหญ่เกิน", r);
});

// ---------- 6) บริจาค ใบเสร็จ และเลขเอกสาร ----------
let cpId, pledges = [];
await test("บริจาค", "สร้างแคมเปญและแจ้งโอน 4 รายการ (มีเลขผู้เสียภาษี)", async () => {
  const end = new Date(Date.now() + 864e5 * 30).toISOString().slice(0, 10);
  const c = await call(ownerA, "ZTA", "cpSave", { n: "ทุนทดสอบ " + RUN, goal: 10000, end, t: "บริจาค" });
  ok(c.id, "สร้างแคมเปญไม่ผ่าน", c); cpId = c.id;
  for (let i = 0; i < 4; i++) {
    const p = await call(a1, "ZTA", "pledge", { cp: cpId, amt: 1000 + i, name: "ผู้บริจาคทดสอบ", wantsTax: true, taxId: "1103700012345", method: "promptpay" });
    ok(p.id, "แจ้งโอนไม่ผ่าน", p); pledges.push(p.id);
  }
});
await test("บริจาค", "ยืนยันพร้อมกัน 4 รายการ เลขใบเสร็จไม่ซ้ำไม่เว้น", async () => {
  const rs = await Promise.all(pledges.map((id) => call(ownerA, "ZTA", "payConfirm", { id })));
  const nums = rs.map((r) => r.number);
  ok(nums.every(Boolean), "บางรายการไม่ได้เลข", rs);
  const ns = nums.map((n) => +n.split("-")[2]).sort((x, y) => x - y);
  ok(new Set(ns).size === ns.length, "เลขซ้ำ", nums);
  ok(ns[ns.length - 1] - ns[0] === ns.length - 1, "เลขเว้น", nums);
});
await test("บริจาค", "กดยืนยันซ้ำรายการเดิมพร้อมกัน ไม่ออกใบเสร็จเพิ่ม", async () => {
  const p = await call(a1, "ZTA", "pledge", { cp: cpId, amt: 500, name: "ซ้ำ", method: "promptpay" });
  const rs = await Promise.all([1, 2, 3].map(() => call(ownerA, "ZTA", "payConfirm", { id: p.id })));
  ok(rs.filter((r) => r.number).length === 1, "ออกเลขมากกว่า 1 ใบ", rs);
});
let pdfFile = "";
await test("บริจาค", "ใบเสร็จ PDF เปิดได้ และเลขผู้เสียภาษีถูกถอดรหัสใส่ใบเสร็จ", async () => {
  const r = await call(a1, "ZTA", "receiptUrl", { id: pledges[0] });
  ok(r.url, "ไม่ได้ลิงก์ใบเสร็จ", r);
  const f = await fetch(r.url); const buf = Buffer.from(await f.arrayBuffer());
  ok(buf.slice(0, 4).toString() === "%PDF", "ไม่ใช่ PDF");
  pdfFile = process.env.OUT ? `${process.env.OUT}/receipt-${r.number}.pdf` : "";
  if (pdfFile) writeFileSync(pdfFile, buf);
});
await test("บริจาค", "คนอื่นเปิดใบเสร็จของเราไม่ได้", async () => {
  const r = await call(a2, "ZTA", "receiptUrl", { id: pledges[0] });
  ok(r.status === 403, "เปิดได้", r);
});
await test("บริจาค", "ดาวน์โหลดข้อมูลตัวเองไม่มีเลขผู้เสียภาษี (เก็บแบบเข้ารหัส)", async () => {
  const d = await call(a1, "ZTA", "myData");
  ok(!JSON.stringify(d).includes("1103700012345"), "เลขผู้เสียภาษีหลุด");
  ok(d.pledges.length >= 4, "ไม่มีรายการบริจาค", d.pledges);
});

// ---------- 7) บรอดแคสต์ ----------
await test("บรอดแคสต์", "ช่องทาง LINE ถูกปฏิเสธจนกว่าจะเชื่อม LINE OA", async () => {
  const r = await call(ownerA, "ZTA", "bcSave", { s: "LINE", body: "ทดสอบ", ch: ["LINE"] });
  ok(r.status === 400, "รับ LINE ทั้งที่ยังไม่เชื่อม", r);
});
await test("บรอดแคสต์", "ส่งทันทีในระบบ สมาชิกเห็นข่าวในหน้าแรก", async () => {
  const s = "ข่าวทดสอบ " + RUN;
  const r = await call(ownerA, "ZTA", "bcSave", { s, body: "สวัสดี {ชื่อ}", ch: ["ในระบบ"] });
  ok(r.status === "sent" && r.n >= 1, "ส่งไม่ผ่าน", r);
  const snap = await call(a1, "ZTA", "snapshot");
  ok((snap.news || []).some((n) => n.s === s), "ไม่เห็นข่าว", snap.news);
});
await test("บรอดแคสต์", "ตั้งเวลาแล้ว cron ส่งเมื่อถึงเวลา", async () => {
  ok(CRON, "ต้องตั้ง ALUMNI_CRON_KEY");
  const s = "ตั้งเวลา " + RUN;
  const past = new Date(Date.now() + 7 * 3600e3 - 60e3).toISOString().slice(0, 16);
  const r = await call(ownerA, "ZTA", "bcSave", { s, body: "ตั้งเวลา", ch: ["ในระบบ"], when: "at", at: past });
  ok(r.status === "scheduled", "ไม่ได้สถานะตั้งเวลา", r);
  const before = await call(a1, "ZTA", "snapshot");
  ok(!(before.news || []).some((n) => n.s === s), "ส่งก่อนเวลา");
  const bad = await call(null, "", "cron", {}, { "x-cron-key": "wrong" });
  ok(bad.status === 401, "cron คีย์ผิดยังทำงาน", bad);
  const c = await call(null, "", "cron", {}, { "x-cron-key": CRON });
  ok(c.ok && c.fired >= 1, "cron ไม่ส่ง", c);
  const after = await call(a1, "ZTA", "snapshot");
  ok((after.news || []).some((n) => n.s === s), "ส่งแล้วแต่สมาชิกไม่เห็น", after.news);
});
await test("บรอดแคสต์", "ลิงก์เลิกรับที่ลายเซ็นผิดใช้ไม่ได้", async () => {
  const r = await call(null, "", "unsub", { t: "zta", u: "someone", k: "0".repeat(32) });
  ok(r.status === 400, "ควรปฏิเสธ", r);
});
await test("บรอดแคสต์", "ตั้งค่ารับข่าวรายช่องทาง", async () => {
  ok((await call(a1, "ZTA", "consent", { granted: true })).ok, "อีเมลไม่ผ่าน");
  ok((await call(a1, "ZTA", "consent", { granted: false, ch: "line" })).ok, "LINE ไม่ผ่าน");
  const d = await call(a1, "ZTA", "myData");
  ok(d.consents.some((c) => c.kind === "news" && c.granted) && d.consents.some((c) => c.kind === "news_line" && !c.granted), "ไม่ได้บันทึก", d.consents);
  const sn = await call(a1, "ZTA", "snapshot");
  ok(sn.my?.news === true && sn.my?.newsLine === false, "snapshot ไม่บอกสถานะรับข่าวของฉัน", sn.my);
  ok(sn.lineReady === false, "lineReady ควรเป็น false เมื่อยังไม่ตั้ง LINE OA", sn.lineReady);
});

// ---------- 8) บันทึกการกระทำ ----------
await test("Audit", "การอนุมัติ ตั้งผู้นำรุ่น ยืนยันเงิน และนำเข้ารายชื่อถูกบันทึก", async () => {
  const r = await call(ownerA, "ZTA", "audit");
  const acts = new Set((r.items || []).map((x) => x.action));
  for (const a of ["role:grant", "payment.confirm", "roster:import", "campaign.create", "signup"]) ok(acts.has(a), "ไม่มี " + a, [...acts]);
});

// ---------- 9) PDPA ลบบัญชี ----------
await test("PDPA", "ลบบัญชีต้องพิมพ์ยืนยัน", async () => {
  const r = await call(a2, "ZTA", "deleteMe", { confirm: "ok" });
  ok(r.status === 400, "ลบได้โดยไม่ยืนยัน", r);
});
await test("PDPA", "ลบบัญชีแล้วข้อมูลส่วนตัวหาย และไม่อยู่ในทำเนียบ", async () => {
  const m = await meOf(a2, "ZTA");
  const r = await call(a2, "ZTA", "deleteMe", { confirm: "ลบบัญชี" });
  ok(r.ok, "ลบไม่ผ่าน", r);
  const me = await call(a2, "ZTA", "me");
  ok(!me.user && !me.member, "ยังเข้าเป็นสมาชิกเดิมได้", me);
  const dir = await call(a1, "ZTA", "dir");
  ok(!dir.items.some((x) => x.id === m.id), "ยังอยู่ในทำเนียบ");
  const prof = await call(a1, "ZTA", "member", { id: m.id });
  ok(prof.status === 404, "ยังเปิดโปรไฟล์ได้", prof);
});
await test("PDPA", "ผู้ดูแลสูงสุดคนเดียวลบบัญชีตัวเองไม่ได้", async () => {
  const r = await call(ownerB, "ZTB", "deleteMe", { confirm: "ลบบัญชี" });
  ok(r.status === 409, "ควรได้ 409", r);
});

const pass = results.filter((r) => r.ok).length;
console.log(`\n${pass}/${results.length} ผ่าน`);
if (process.env.OUT) writeFileSync(`${process.env.OUT}/api-results.json`, JSON.stringify({ run: RUN, at: new Date().toISOString(), results }, null, 1));
process.exit(pass === results.length ? 0 : 1);
