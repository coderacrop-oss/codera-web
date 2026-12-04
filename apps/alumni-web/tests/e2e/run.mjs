// Click through the Next app as real users: sign-in, terms gate, join, directory, profile
// visibility, edit, privacy, PDPA export and delete, and approvals.
// Runs against a fresh local PGlite database with test sign-in; touches nothing real.
//   npm run build && npm run e2e [-- <screenshot dir>]
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const OUT = process.argv[2] || "e2e-shots";
const PORT = 3190, BASE = `http://demo-school.localhost:${PORT}`;
const env = { ...process.env, DATABASE_URL: "pglite:.e2e-db", ALUMNI_TEST_AUTH: "1", NODE_ENV: "production" };
mkdirSync(OUT, { recursive: true });
rmSync(".e2e-db", { recursive: true, force: true });
execFileSync("npx", ["tsx", "scripts/local-seed.ts"], { env, stdio: "inherit" });
const srv = spawn("node_modules/.bin/next", ["start", "-p", String(PORT)], { env, stdio: ["ignore", "pipe", "pipe"], detached: true });
let log = ""; srv.stdout.on("data", (d) => (log += d)); srv.stderr.on("data", (d) => (log += d));
await new Promise((r) => setTimeout(r, 300));
if (srv.exitCode !== null) { console.error(log); process.exit(1); }
for (let i = 0; i < 60; i++) { try { await fetch(`http://127.0.0.1:${PORT}/terms`, { headers: { host: `demo-school.localhost:${PORT}` } }); break; } catch { await new Promise((r) => setTimeout(r, 500)); } }

const br = await chromium.launch();
const results = [];
let n = 0;
async function as(sub, vp = { width: 1280, height: 900 }) {
  const ctx = await br.newContext({ viewport: vp });
  const p = await ctx.newPage();
  p.setDefaultTimeout(15000);
  p.errs = [];
  p.on("pageerror", (e) => p.errs.push(e.message));
  if (sub) {
    await p.goto(`${BASE}/login`);
    await p.fill(".test-login [name=email]", `${sub}@example.com`);
    await p.fill(".test-login [name=sub]", sub);
    await p.fill(".test-login [name=name]", "ทดสอบ " + sub);
    await Promise.all([p.waitForURL((u) => !u.pathname.startsWith("/login")), p.click(".test-login button")]);
  }
  return p;
}
async function step(p, name, act, check) {
  n++;
  let ok = true, note = "";
  try { await act(p); await p.waitForLoadState("networkidle"); const c = await check(p); if (c !== true) { ok = false; note = String(c); } }
  catch (e) { ok = false; note = e.message.split("\n")[0]; }
  if (p.errs.length) { ok = false; note += " JS: " + p.errs.join("; "); p.errs = []; }
  const file = `${String(n).padStart(2, "0")}-${name.replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")}.png`;
  await p.screenshot({ path: `${OUT}/${file}`, fullPage: true }).catch(() => {});
  results.push({ n, name, ok, note, file });
  console.log(`${ok ? "PASS" : "FAIL"} ${n} ${name}${note ? " · " + note : ""}`);
}
const at = (path) => (p) => new URL(p.url()).pathname === path || `อยู่ที่ ${p.url()} ไม่ใช่ ${path}`;
const sees = (s) => async (p) => (await p.textContent("main")).includes(s) || `ไม่เห็น "${s}"`;
const notSees = (s) => async (p) => !(await p.textContent("main")).includes(s) || `เห็น "${s}" ทั้งที่ไม่ควร`;
const all = (...fs) => async (p) => { for (const f of fs) { const r = await f(p); if (r !== true) return r; } return true; };
const profileOf = async (p, name) => { await p.goto(`${BASE}/directory?q=${encodeURIComponent(name)}`); await Promise.all([p.waitForURL(/\/m\//), p.click(".person")]); };

try {
  let p = await as(null);
  await step(p, "ยังไม่เข้าระบบ เปิดทำเนียบถูกส่งไปหน้าเข้าสู่ระบบ", (p) => p.goto(`${BASE}/directory`), all(at("/login"), sees("เงื่อนไขการใช้งาน")));
  await step(p, "หน้าเงื่อนไขการใช้งานเปิดได้", (p) => p.goto(`${BASE}/terms`), sees("เงื่อนไขการใช้งาน"));
  await step(p, "หน้านโยบายความเป็นส่วนตัวเปิดได้", (p) => p.goto(`${BASE}/privacy`), sees("PDPA"));
  await p.context().close();

  p = await as("new32");
  await step(p, "ผู้ใช้ใหม่ถูกส่งไปหน้าสมัคร", (p) => p.goto(`${BASE}/`), at("/join"));
  await step(p, "สมัครโดยไม่ติ๊กยอมรับเงื่อนไขถูกกัน", async (p) => { await p.selectOption("[name=gen]", "32"); await p.fill("[name=sid]", "DEMO32"); await p.click("form button.pri"); await p.waitForSelector(".err"); },
    all(at("/join"), sees("ยอมรับ")));
  await step(p, "ติ๊กยอมรับแล้วสมัครสำเร็จ ตรงรายชื่อเข้าได้ทันที", async (p) => { await p.selectOption("[name=gen]", "32"); await p.fill("[name=sid]", "DEMO32"); await p.check("#accept"); await Promise.all([p.waitForURL(/welcome=1/), p.click("form button.pri")]); },
    sees("สมัครสำเร็จ"));
  await step(p, "ค้นหาในทำเนียบ", (p) => p.goto(`${BASE}/directory?q=${encodeURIComponent("อนันต์")}`), all(sees("พบ 1 คน"), sees("อนันต์ รักเรียน")));
  await step(p, "คนที่ตั้งไม่แสดงในผลค้นหาไม่ขึ้น", (p) => p.goto(`${BASE}/directory?q=${encodeURIComponent("ปกรณ์")}`), sees("พบ 0 คน"));
  await step(p, "กรองตามรุ่น", (p) => p.goto(`${BASE}/directory?gen=31`), all(sees("กมลา"), notSees("อนันต์")));
  await step(p, "ต่างรุ่นไม่เห็นเบอร์ที่ตั้งเฉพาะรุ่น และไม่เห็นอีเมลที่ตั้งเฉพาะผู้ดูแล", (p) => profileOf(p, "อนันต์"),
    all(sees("anan.r"), notSees("0899999999"), notSees("anan@example.com"), sees("ปั่นจักรยาน")));
  await p.context().close();

  p = await as("oldterms");
  await step(p, "สมาชิกเดิมที่ยังไม่ยอมรับเงื่อนไขถูกพาไปหน้ายอมรับ", (p) => p.goto(`${BASE}/directory`), all(at("/accept"), sees("เงื่อนไขการใช้งานและความเป็นส่วนตัว")));
  await step(p, "กดยอมรับโดยไม่ติ๊กถูกกัน", async (p) => { await p.click("form button.pri"); await p.waitForSelector(".err"); }, at("/accept"));
  await step(p, "ติ๊กยอมรับแล้วเข้าทำเนียบได้", async (p) => { await p.check("[name=agree]"); await Promise.all([p.waitForURL((u) => u.pathname === "/directory"), p.click("form button.pri")]); }, sees("พบ"));
  await step(p, "รุ่นเดียวกันเห็นเบอร์ที่ตั้งเฉพาะรุ่น", (p) => profileOf(p, "อนันต์"), all(sees("0899999999"), notSees("anan@example.com")));
  await p.context().close();

  p = await as("lead31");
  await step(p, "ประธานรุ่นเห็นคำขอของรุ่นตัวเอง", (p) => p.goto(`${BASE}/admin/approvals`), all(sees("รอ อนุมัติ"), sees("ไม่พบในรายชื่อ")));
  await step(p, "ประธานรุ่นอนุมัติ", (p) => Promise.all([p.waitForURL(/done=approved/), p.click("button[name=approve][value='1']")]), sees("ไม่มีคำขอค้าง"));
  await p.context().close();

  p = await as("mem31");
  await step(p, "แก้โปรไฟล์ อีเมลผิดรูปแบบถูกกัน", async (p) => { await p.goto(`${BASE}/profile/edit`); await p.fill("[name=headline]", "อายุรแพทย์ · รพ.รามาธิบดี"); await p.fill("[name=ct_email]", "ไม่ใช่อีเมล"); await p.click(".savebar button"); await p.waitForSelector("#ct_email-e"); },
    all(at("/profile/edit"), sees("อีเมลไม่ถูกต้อง")));
  await step(p, "แก้โปรไฟล์ บันทึกสำเร็จ", async (p) => { await p.fill("[name=ct_email]", "kamala@example.com"); await p.selectOption("[name=x_house]", "ฟ้า"); await p.fill("[name=job_title_0]", "อายุรแพทย์"); await p.fill("[name=job_company_0]", "รพ.รามาธิบดี");
    await Promise.all([p.waitForURL(/\/m\//), p.click(".savebar button")]); }, all(sees("อายุรแพทย์ · รพ.รามาธิบดี"), sees("kamala@example.com"), sees("ฟ้า")));
  await step(p, "ตั้งเบอร์ให้สมาชิกทุกคนเห็น และเปิดรับข่าวทางอีเมล", async (p) => { await p.goto(`${BASE}/settings/privacy`); await p.selectOption("[name=cv_phone]", "PUBLIC_MEMBERS"); await p.check("[name=news]");
    await Promise.all([p.waitForURL(/saved=1/), p.click("form button.pri")]); }, async (p) => (await p.isChecked("[name=news]")) && (await p.inputValue("[name=cv_phone]")) === "PUBLIC_MEMBERS" || "ค่าไม่ถูกบันทึก");
  await step(p, "ดาวน์โหลดข้อมูลของฉัน", async () => {}, async (p) => {
    const { cd, j } = await p.evaluate(async () => { const r = await fetch("/api/my-data"); return { cd: r.headers.get("content-disposition"), j: await r.json() }; });
    if (!/attachment/.test(cd || "")) return "ไม่ใช่ไฟล์ดาวน์โหลด";
    return (j.member?.firstName === "กมลา" && j.consents.some((c) => c.kind === "terms") && j.consents.some((c) => c.kind === "news" && c.granted) && j.contacts.length >= 3) || "ข้อมูลไม่ครบ " + JSON.stringify(j).slice(0, 200);
  });
  await p.context().close();

  p = await as("mem30");
  await step(p, "ต่างรุ่นเห็นเบอร์หลังเจ้าของเปิดให้ทุกคน แต่ไม่เห็น LINE ที่ซ่อน", (p) => profileOf(p, "กมลา"), all(sees("0811111111"), notSees("kamala\n"), notSees("LINE")));
  await p.context().close();

  p = await as("owner");
  await step(p, "ผู้ดูแลสูงสุดเห็นอีเมลที่ตั้งเฉพาะผู้ดูแล", (p) => profileOf(p, "อนันต์"), sees("anan@example.com"));
  await step(p, "ผู้ดูแลสูงสุดคนเดียวลบบัญชีตัวเองไม่ได้", async (p) => { await p.goto(`${BASE}/settings/privacy`); await p.click("text=ลบบัญชีของฉัน"); await p.fill("#confirm", "ลบบัญชี"); await p.click("text=ยืนยันลบบัญชี"); await p.waitForSelector(".danger-box .err"); },
    sees("ผู้ดูแลสูงสุดคนเดียว"));
  await p.context().close();

  p = await as("new32");
  await step(p, "ลบบัญชี พิมพ์ยืนยันผิดถูกกัน", async (p) => { await p.goto(`${BASE}/settings/privacy`); await p.click("text=ลบบัญชีของฉัน"); await p.fill("#confirm", "ลบ"); await p.click("text=ยืนยันลบบัญชี"); await p.waitForSelector(".danger-box .err"); }, at("/settings/privacy"));
  await step(p, "ลบบัญชีสำเร็จและออกจากระบบ", async (p) => { await p.fill("#confirm", "ลบบัญชี"); await Promise.all([p.waitForURL(/deleted=1/), p.click("text=ยืนยันลบบัญชี")]); }, all(sees("ลบบัญชีเรียบร้อยแล้ว"), sees("เข้าสู่ระบบด้วย Google")));
  await p.context().close();
  p = await as("mem30");
  await step(p, "คนที่ลบบัญชีแล้วไม่อยู่ในทำเนียบ", (p) => p.goto(`${BASE}/directory?gen=32`), sees("พบ 0 คน"));
  await p.context().close();

  p = await as("mem31", { width: 390, height: 844 });
  await step(p, "มือถือ ทำเนียบ", (p) => p.goto(`${BASE}/directory`), async (p) => (await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) || "เลื่อนแนวนอนได้");
  await step(p, "มือถือ โปรไฟล์ของฉัน", (p) => p.goto(`${BASE}/`), async (p) => (await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) || "เลื่อนแนวนอนได้");
  await step(p, "มือถือ ความเป็นส่วนตัว", (p) => p.goto(`${BASE}/settings/privacy`), async (p) => (await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) || "เลื่อนแนวนอนได้");
  await p.context().close();
} finally {
  await br.close();
  try { process.kill(-srv.pid); } catch { srv.kill(); }
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 1));
  if (results.some((r) => !r.ok)) writeFileSync(`${OUT}/server.log`, log);
  rmSync(".e2e-db", { recursive: true, force: true });
  const ok = results.filter((r) => r.ok).length;
  console.log(`\n${ok}/${results.length} ผ่าน`);
  process.exit(ok === results.length ? 0 : 1);
}
