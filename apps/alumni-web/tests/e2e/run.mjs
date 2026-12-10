// Click through the Next app as real users: sign-in, terms gate, join, directory, profile
// visibility, edit, privacy, PDPA export and delete, and approvals.
// Runs against a fresh local PGlite database with test sign-in; touches nothing real.
//   npm run build && npm run e2e [-- <screenshot dir>]
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync, readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const OUT = process.argv[2] || "e2e-shots";
const PORT = 3190, BASE = `http://demo-school.localhost:${PORT}`;
const OUTBOX = ".e2e-files/outbox.jsonl";
// Stand-in for api.line.me: one good token, everything else is 401, like the real API.
const LINE_PORT = 3192, LINE_OK = "goodLineToken" + "x".repeat(40);
const { createServer } = await import("node:http");
const lineStub = createServer((q, r) => {
  const ok = q.headers.authorization === `Bearer ${LINE_OK}`, j = (c, b) => { r.writeHead(c, { "content-type": "application/json" }); r.end(JSON.stringify(b)); };
  if (!ok) return j(401, { message: "Authentication failed" });
  if (q.url === "/v2/bot/info") return j(200, { displayName: "สมาคมทดสอบ", basicId: "@demo123" });
  if (q.url === "/v2/bot/message/quota") return j(200, { type: "limited", value: 300 });
  if (q.url === "/v2/bot/message/quota/consumption") return j(200, { totalUsage: 12 });
  j(404, {});
}).listen(LINE_PORT);
const env = { ...process.env, LINE_API: `http://127.0.0.1:${LINE_PORT}`, MAIL_OUTBOX: OUTBOX, DATABASE_URL: "pglite:.e2e-db", STORAGE_DIR: ".e2e-files", STORAGE_URL: "", RESEND_API_KEY: "", ALUMNI_TEST_AUTH: "1", NODE_ENV: "production" };
mkdirSync(OUT, { recursive: true });
rmSync(".e2e-db", { recursive: true, force: true });
rmSync(".e2e-files", { recursive: true, force: true });
execFileSync("npx", ["tsx", "scripts/local-seed.ts"], { env, stdio: "inherit" });
mkdirSync(".e2e-files", { recursive: true });
const mails = () => { try { return readFileSync(OUTBOX, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; } };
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
// What a person would see as broken: a picture that failed to load, something wider than
// the screen, a placeholder cut off inside its box. Text checks alone pass all of these.
const looks = (p) => p.evaluate(() => {
  const bad = [], vw = innerWidth, seen = (e) => { const r = e.getBoundingClientRect(), s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden"; };
  const label = (e) => e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + (e.className && typeof e.className === "string" ? "." + e.className.trim().split(/\s+/).join(".") : "");
  for (const i of document.images) if (seen(i) && i.complete && i.naturalWidth === 0) bad.push("รูปเสีย " + (i.getAttribute("src") || "").slice(0, 60));
  const scrolls = (e) => { for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const o = getComputedStyle(a).overflowX; if (o !== "visible") return true; } return false; };
  for (const e of document.querySelectorAll("main *")) { if (!seen(e)) continue; const r = e.getBoundingClientRect(); if (r.right > vw + 2 && !scrolls(e)) { bad.push("ล้นจอ " + label(e) + " กว้างถึง " + Math.round(r.right) + "/" + vw); break; } }
  const c = document.createElement("canvas").getContext("2d");
  for (const i of document.querySelectorAll("input[placeholder],textarea[placeholder]")) {
    if (!seen(i) || i.value) continue; const s = getComputedStyle(i); c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    const room = i.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), need = c.measureText(i.placeholder).width;
    if (i.tagName === "INPUT" && need > room + 1) bad.push(`ข้อความในช่องถูกตัด "${i.placeholder}"`);
  }
  return bad;
});
// Sticky header and fixed bottom bar land mid-page in a full-page shot; pin them in place
// for the shot only so the picture shows the page as a person scrolls through it.
const flat = (p) => p.addStyleTag({ content: ".top,.tabbar,.mbar,.savebar,.sticky{position:static!important}" }).catch(() => {});
async function step(p, name, act, check) {
  n++;
  let ok = true, note = "";
  try { await act(p); await p.waitForLoadState("networkidle"); await p.waitForTimeout(300); const c = await check(p); if (c !== true) { ok = false; note = String(c); } }
  catch (e) { ok = false; note = e.message.split("\n")[0]; }
  if (p.errs.length) { ok = false; note += " JS: " + p.errs.join("; "); p.errs = []; }
  const ugly = await looks(p).catch(() => []);
  if (ugly.length) { ok = false; note += (note ? " · " : "") + "หน้าจอ: " + ugly.join("; "); }
  await flat(p);
  const file = `${String(n).padStart(2, "0")}-${name.replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")}.png`;
  if (p.proof) { // a file or an HTTP answer has no page of its own: picture what came back
    const q = await p.context().newPage(); await q.setContent(`<body style="font:15px system-ui;margin:24px">${p.proof}</body>`); await q.waitForTimeout(200);
    await q.screenshot({ path: `${OUT}/${file}`, fullPage: true }).catch(() => {}); await q.close(); p.proof = "";
  } else await p.screenshot({ path: `${OUT}/${file}`, fullPage: true }).catch(() => {});
  results.push({ n, name, ok, note, file });
  console.log(`${ok ? "PASS" : "FAIL"} ${n} ${name}${note ? " · " + note : ""}`);
}
const at = (path) => (p) => new URL(p.url()).pathname === path || `อยู่ที่ ${p.url()} ไม่ใช่ ${path}`;
const sees = (s) => async (p) => (await p.textContent("main")).includes(s) || `ไม่เห็น "${s}"`;
const notSees = (s) => async (p) => !(await p.textContent("main")).includes(s) || `เห็น "${s}" ทั้งที่ไม่ควร`;
const all = (...fs) => async (p) => { for (const f of fs) { const r = await f(p); if (r !== true) return r; } return true; };
const posted = (p) => p.waitForResponse((r) => r.request().method() === "POST" && r.url().startsWith(BASE));
// e-Donation deadline for something confirmed today: the 5th of next month, Thai short month, Buddhist year.
const due5 = () => { const d = new Date(Date.now() + 7 * 36e5), m = (d.getUTCMonth() + 1) % 12, y = d.getUTCFullYear() + (m === 0 ? 1 : 0) + 543;
  return `5 ${["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."][m]} ${y}`; };
const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
const proofHttp = (p, req, status, extra = "") => (p.proof = `<h3>คำขอ ${esc(req)}</h3><p>ระบบตอบกลับ <b style="font-size:22px">${status}</b> ${esc(extra)}</p>`);
const proofCsv = (p, csv) => (p.proof = `<h3>ไฟล์ CSV ที่ดาวน์โหลดได้</h3><table border=1 cellpadding=6 style="border-collapse:collapse">${csv.replace(/^\ufeff/, "").trim().split(/\r?\n/).slice(0, 15).map((l) => "<tr>" + l.split(",").map((c) => `<td>${esc(c.replace(/^"|"$/g, ""))}</td>`).join("") + "</tr>").join("")}</table>`);
const proofPdf = (p, b64) => { const d = `.e2e-files/proof-${n}`; mkdirSync(d, { recursive: true }); writeFileSync(`${d}/r.pdf`, Buffer.from(b64, "base64"));
  execFileSync("pdftoppm", ["-png", "-r", "70", "-f", "1", "-l", "1", `${d}/r.pdf`, `${d}/r`]); const img = readdirSync(d).find((f) => f.endsWith(".png"));
  p.proof = `<h3>หน้าแรกของไฟล์ PDF ที่ได้</h3><img style="border:1px solid #999;max-width:100%" src="data:image/png;base64,${readFileSync(`${d}/${img}`).toString("base64")}">`; };
const profileOf = async (p, name) => { await p.goto(`${BASE}/directory?q=${encodeURIComponent(name)}`); await Promise.all([p.waitForURL(/\/m\//), p.click(".person")]); };

try {
  let p = await as(null);
  await step(p, "ยังไม่เข้าระบบ เปิดทำเนียบถูกส่งไปหน้าเข้าสู่ระบบ", (p) => p.goto(`${BASE}/directory`), all(at("/login"), sees("เงื่อนไขการใช้งาน")));
  await step(p, "หน้าเงื่อนไขการใช้งานเปิดได้", (p) => p.goto(`${BASE}/terms`), sees("เงื่อนไขการใช้งาน"));
  await step(p, "หน้านโยบายความเป็นส่วนตัวเปิดได้", (p) => p.goto(`${BASE}/privacy`), sees("PDPA"));
  await p.context().close();

  p = await as("new32");
  await step(p, "ผู้ใช้ใหม่ถูกส่งไปหน้าสมัคร", (p) => p.goto(`${BASE}/`), all(at("/join"), sees("DEMO001"), sees("ยืนยันตัวตน")));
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
  await step(p, "หน้าต่างติดต่อไม่กระพริบเมื่อเอาเมาส์วาง", async (p) => {
    await p.goto(`${BASE}/directory`); await p.click(".ri button:has-text('ติดต่อ') >> nth=0"); await p.waitForSelector(".mbox");
    const b = await p.locator(".mbox").boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await p.waitForTimeout(400);
  }, async (p) => {
    const a = await p.locator(".mbox").boundingBox(); await p.waitForTimeout(300); const b = await p.locator(".mbox").boundingBox();
    const inBody = await p.evaluate(() => document.querySelector(".modal")?.parentElement === document.body);
    return inBody && Math.abs(a.y - b.y) < 1 ? true : `modal moved or not in body (${inBody}, ${a.y} → ${b.y})`;
  });
  await p.context().close();

  p = await as("lead31", { width: 390, height: 844 });
  await step(p, "มือถือ ประธานรุ่นเห็นคำขอ ฟอร์มไม่ล้นจอ", (p) => p.goto(`${BASE}/admin/approvals`), all(sees("รออนุมัติ"), async (p) => (await p.locator("input[name=reason]").count()) > 0 || "ไม่เห็นช่องเหตุผล"));
  await p.context().close();
  p = await as("lead31");
  await step(p, "ประธานรุ่นเห็นคำขอของรุ่นตัวเอง", (p) => p.goto(`${BASE}/admin/approvals`), all(sees("รออนุมัติ"), sees("ไม่พบในรายชื่อ")));
  await step(p, "ประธานรุ่นอนุมัติ", (p) => Promise.all([p.waitForURL(/done=approved/), p.click("button[name=approve][value='1']")]), sees("ไม่มีคำขอค้าง"));
  await p.context().close();

  p = await as("mem31");
  await step(p, "แก้โปรไฟล์ อีเมลผิดรูปแบบถูกกัน", async (p) => { await p.goto(`${BASE}/profile/edit`); await p.fill("[name=headline]", "อายุรแพทย์ · รพ.รามาธิบดี"); await p.click("[role=tab]:has-text('ช่องทางติดต่อ')"); await p.fill("[name=ct_email]", "ไม่ใช่อีเมล"); await p.click(".savebar button"); await p.waitForSelector("#ct_email-e"); },
    all(at("/profile/edit"), sees("อีเมลไม่ถูกต้อง")));
  await step(p, "แก้โปรไฟล์ บันทึกสำเร็จ", async (p) => { await p.fill("[name=ct_email]", "kamala@example.com"); await p.click("[role=tab]:has-text('ข้อมูลส่วนตัว')"); await p.selectOption("[name=x_house]", "ฟ้า"); await p.click("[role=tab]:has-text('การทำงาน')"); await p.fill("[name=job_title_0]", "อายุรแพทย์"); await p.fill("[name=job_company_0]", "รพ.รามาธิบดี");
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
  await step(p, "ต่างรุ่นเห็นเบอร์หลังเจ้าของเปิดให้ทุกคน แต่ไม่เห็น LINE ที่ซ่อน", (p) => profileOf(p, "กมลา"), all(sees("0811111111"), notSees("kamala\n"), sees("LINE ซ่อน")));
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

  // ---------- photos, education, businesses ----------
  p = await as("mem31");
  const png = readFileSync("public/img/avatar-03.jpg"), shopPic = readFileSync("public/img/biz-0-1.jpg"), slipPic = readFileSync("public/img/biz-5-2.jpg");
  await step(p, "อัปโหลดไฟล์ที่ไม่ใช่รูปถูกกัน", async (p) => { await p.goto(`${BASE}/profile/edit`); await p.setInputFiles("#photo", { name: "x.png", mimeType: "image/png", buffer: Buffer.from("not an image at all, just text pretending to be a png file............................................................") }); await p.click('button:has-text("อัปโหลดรูป")'); await p.waitForSelector("#photo-e"); },
    sees("รองรับเฉพาะรูป JPG PNG หรือ WebP"));
  await step(p, "อัปโหลดรูปโปรไฟล์", async (p) => { await p.setInputFiles("#photo", { name: "me.jpg", mimeType: "image/jpeg", buffer: png }); await Promise.all([p.waitForURL(/photo=1/), p.click('button:has-text("อัปโหลดรูป")')]); },
    async (p) => { const src = await p.getAttribute(".nav .av img", "src"); if (!src) return "ไม่เห็นรูป"; const ok = await p.evaluate(async (u) => { const x = await fetch(u); await x.arrayBuffer(); return x.headers.get("content-type"); }, src); return ok === "image/jpeg" || `รูปโหลดไม่ได้ ${ok}`; });
  await step(p, "ปีที่จบการศึกษาผิดรูปแบบถูกกัน", async (p) => { await p.click("[role=tab]:has-text('การศึกษา')"); await p.fill("[name=edu_inst_0]", "จุฬาลงกรณ์มหาวิทยาลัย"); await p.fill("[name=edu_deg_0]", "แพทยศาสตรบัณฑิต"); await p.fill("[name=edu_end_0]", "ปี"); await p.click(".savebar button"); await p.waitForSelector("#edu_end_0-e"); }, sees("ตัวเลข 4 หลัก"));
  await step(p, "บันทึกประวัติการศึกษา", async (p) => { await p.fill("[name=edu_end_0]", "2560"); await Promise.all([p.waitForURL(/\/m\//), p.click(".savebar button")]); }, all(sees("จุฬาลงกรณ์มหาวิทยาลัย"), sees("2560")));
  await step(p, "หน้าธุรกิจ เห็นธุรกิจที่เปิดให้ทุกคน", (p) => p.goto(`${BASE}/business`), all(sees("ร้านกาแฟรักเรียน"), sees("คลินิกหมอกมลา")));
  await step(p, "ค้นหาธุรกิจตามหมวด", (p) => p.goto(`${BASE}/business?cat=${encodeURIComponent("สุขภาพ")}`), all(sees("คลินิกหมอกมลา"), notSees("ร้านกาแฟรักเรียน")));
  await step(p, "เพิ่มธุรกิจ ไม่ใส่หมวดถูกกัน", async (p) => { await p.goto(`${BASE}/business/mine`); await p.fill("#new-name", "ร้านดอกไม้กมลา"); await p.evaluate(() => document.querySelector("#new-cat").removeAttribute("required")); await p.click('button:has-text("เพิ่มธุรกิจ")'); await p.waitForSelector("p.err"); }, sees("ใส่ชื่อธุรกิจและหมวด"));
  await step(p, "เพิ่มธุรกิจใหม่", async (p) => { await p.fill("#new-name", "ร้านดอกไม้กมลา"); await p.fill("#new-cat", "ของขวัญ"); await p.fill("#new-web", "https://flowers.example.com"); await Promise.all([posted(p), p.click('button:has-text("เพิ่มธุรกิจ")')]); }, sees("บันทึกธุรกิจแล้ว"));
  await step(p, "อัปโหลดรูปธุรกิจ", async (p) => { const sec = p.locator("section", { hasText: "ร้านดอกไม้กมลา" }).first(); await sec.locator("input[name=photo]").first().setInputFiles({ name: "shop.jpg", mimeType: "image/jpeg", buffer: shopPic }); await Promise.all([posted(p), sec.locator(".slot button").first().click()]); await p.waitForSelector("p.ok:has-text('อัปโหลดรูปแล้ว')"); },
    async (p) => (await p.locator("section", { hasText: "ร้านดอกไม้กมลา" }).first().locator(".slot img").count()) === 1 || "ไม่เห็นรูป");
  await step(p, "ตั้งธุรกิจให้เห็นเฉพาะรุ่นเดียวกัน", async (p) => { const sec = p.locator("section", { hasText: "คลินิกหมอกมลา" }).first(); await sec.locator("select[name=visibility]").selectOption("SAME_UNIT"); await Promise.all([posted(p), sec.locator("button:has-text('บันทึก')").click()]); },
    async (p) => (await p.locator("section", { hasText: "คลินิกหมอกมลา" }).first().locator("select[name=visibility]").inputValue()) === "SAME_UNIT" || "ไม่ถูกบันทึก");
  await step(p, "ค้นหาสมาชิกแล้วเชิญเข้าทีม", async (p) => { const sec = p.locator("section", { hasText: "ร้านดอกไม้กมลา" }).first(); await sec.locator("input[name=q]").fill("อนันต์"); await Promise.all([p.waitForURL(/team=/), sec.locator("text=ค้นหา").click()]);
    const s2 = p.locator("section", { hasText: "ร้านดอกไม้กมลา" }).first(); await s2.locator("input[name=role]").first().fill("หุ้นส่วน"); await Promise.all([posted(p), s2.locator("text=เพิ่มในทีม").first().click()]); }, sees("รอยืนยัน"));
  await p.context().close();

  p = await as("mem30");
  await step(p, "ต่างรุ่นไม่เห็นธุรกิจที่ตั้งเฉพาะรุ่น", (p) => p.goto(`${BASE}/business`), all(notSees("คลินิกหมอกมลา"), sees("ร้านดอกไม้กมลา"), sees("หุ้นส่วน")));
  await step(p, "ยืนยันคำเชิญเข้าทีมธุรกิจ", (p) => Promise.all([posted(p), p.click(".invite button[value='1']")]), sees("ยืนยันแล้ว"));
  await step(p, "ธุรกิจที่อยู่ในทีมขึ้นในโปรไฟล์", (p) => profileOf(p, "อนันต์"), all(sees("ร้านกาแฟรักเรียน"), sees("ร้านดอกไม้กมลา"), sees("เป็นหุ้นส่วน")));

  // ---------- donation by a member ----------
  await step(p, "บริจาค เลขผู้เสียภาษีไม่ครบถูกกัน", async (p) => { await p.goto(`${BASE}/donate`); await p.click("summary"); await p.fill("[name=amount]", "1500"); await p.check("[name=wantsTax]"); await p.fill("[name=taxId]", "123"); await p.click(".pledge button.pri"); await p.waitForSelector("p.err"); }, sees("13 หลัก"));
  await step(p, "บริจาคพร้อมสลิป", async (p) => { await p.click("summary"); await p.fill("[name=amount]", "1500"); await p.check("[name=wantsTax]"); await p.fill("[name=taxId]", "1234567890123"); await p.check("[name=method][value=transfer]");
    await p.setInputFiles("[name=slip]", { name: "slip.jpg", mimeType: "image/jpeg", buffer: slipPic }); await Promise.all([posted(p), p.click(".pledge button.pri")]); }, all(sees("ขอบคุณที่ร่วมสนับสนุน"), sees("รอตรวจยอด")));
  await p.context().close();

  // ---------- owner: org chart, leaders, members, import/export, broadcast, donations ----------
  p = await as("owner");
  await step(p, "แผนผังรุ่นเห็นประธานรุ่น", (p) => p.goto(`${BASE}/org`), all(sees("วิภา"), sees("ตัวแทนรุ่น วิภา")));
  await step(p, "ตั้งประธานรุ่น", async (p) => { await p.goto(`${BASE}/org/30`); const row = p.locator(".person-row", { hasText: "อนันต์" }); await Promise.all([posted(p), row.locator("button").click()]); },
    async (p) => (await p.locator(".person-row", { hasText: "อนันต์" }).textContent()).includes("ถอน") || "ปุ่มไม่เปลี่ยน");
  await step(p, "สร้างรหัสเชิญเข้ารุ่น", (p) => Promise.all([p.waitForURL(/code=/), p.click('button:has-text("สร้างรหัสเชิญ")')]), async (p) => /DE30-[A-Z0-9]{4}/.test(await p.textContent(".code")) || "ไม่เห็นรหัส");
  await step(p, "ระงับสมาชิก", async (p) => { await p.goto(`${BASE}/admin/members?q=${encodeURIComponent("ธนา")}`); await Promise.all([posted(p), p.click(".admin-row button[value=suspend]")]); }, sees("ระงับ"));
  await step(p, "เปิดใช้สมาชิกอีกครั้ง", (p) => Promise.all([posted(p), p.click(".admin-row button[value=activate]")]), async (p) => (await p.locator(".admin-row button[value=suspend]").count()) === 1 || "ยังถูกระงับ");
  await step(p, "นำเข้ารายชื่อ ส่งเฉพาะค่าแฮช", async (p) => { await p.goto(`${BASE}/admin/io`); const sent = []; p.on("request", (r) => { if (r.method() === "POST") sent.push(r.postData() || ""); });
    await p.setInputFiles("#roster", { name: "roster.csv", mimeType: "text/csv", buffer: Buffer.from("รหัส,รุ่น\nDEMO40,40\nDEMO41,40\n") }); await p.waitForSelector("p.ok:has-text('เพิ่มใหม่')"); p.sentRoster = sent; },
    async (p) => (await p.textContent("p.ok")).includes("เพิ่มใหม่ 2") && !p.sentRoster.some((b) => b.includes("DEMO40")) || "ไม่ได้นำเข้าหรือส่งรหัสจริงออกไป");
  await step(p, "ส่งออกรายชื่อเป็น CSV", async () => {}, async (p) => { const r = await p.evaluate(async () => { const x = await fetch("/api/export?gen=30"); const u = new Uint8Array(await x.clone().arrayBuffer()); return { t: x.headers.get("content-type"), bom: u[0] === 0xef && u[1] === 0xbb && u[2] === 0xbf, b: await x.text() }; });
    proofCsv(p, r.b); return (r.t.startsWith("text/csv") && r.bom && r.b.includes("อนันต์") && !r.b.includes("วิภา")) || "ไฟล์ไม่ถูก " + r.b.slice(0, 80); });
  // ---------- ตั้งค่าการส่ง: API key ของอีเมลและ LINE OA ----------
  await step(p, "ตั้งค่าการส่ง ยังไม่ได้ใส่คีย์", (p) => p.goto(`${BASE}/admin/settings`), all(sees("ตั้งค่าการส่ง"), sees("Resend"), sees("Brevo"), sees("ฟรี 300 ฉบับ/วัน"), sees("ยังไม่เชื่อม")));
  await step(p, "บันทึกอีเมล Brevo คีย์ถูกซ่อน", async (p) => { await p.click("label.prov:has-text('Brevo')"); await p.fill("#m-name", "สมาคมทดสอบ"); await p.fill("#m-from", "news@demo-school.example");
    await p.fill("#m-key", "xkeysib-test1234567890abcdWXYZ"); await Promise.all([posted(p), p.click("#mail-save")]); await p.waitForSelector("p.ok"); },
    all(sees("บันทึกการตั้งค่าอีเมลแล้ว"), sees("ใช้บัญชีขององค์กร · Brevo"), async (p) => (await p.getAttribute("#m-key", "placeholder")).includes("••••••••WXYZ") || "ไม่เห็นคีย์แบบซ่อน",
      async (p) => !(await p.content()).includes("xkeysib-test1234") || "คีย์เต็มหลุดมาที่หน้าเว็บ", async (p) => (await p.inputValue("#m-from")) === "news@demo-school.example" || "อีเมลผู้ส่งไม่ตรง"));
  await step(p, "ส่งอีเมลทดสอบผ่านบัญชีขององค์กร", (p) => Promise.all([posted(p), p.click("#mail-test")]),
    all(sees("ส่งอีเมลทดสอบไปที่ owner@example.com แล้ว"), async () => { const m = mails().at(-1); return (m?.to === "owner@example.com" && m.via === "brevo:tenant:สมาคมทดสอบ <news@demo-school.example>") || "ไม่ได้ส่งผ่าน Brevo ขององค์กร: " + JSON.stringify(m?.via); }));
  await step(p, "Gmail ใส่รหัสผ่านปกติแทน App Password ถูกกัน", async (p) => { await p.click("label.prov:has-text('Gmail')"); await p.fill("#m-from", "alumni.demo@gmail.com"); await p.fill("#m-key", "MyPassword123!");
    await Promise.all([posted(p), p.click("#mail-save")]); await p.waitForSelector("p.err"); }, all(sees("App Password ของ Gmail ต้องเป็นตัวอักษร 16 ตัว"), sees("ใช้บัญชีขององค์กร · Brevo")));
  await step(p, "บันทึก Gmail SMTP ด้วย App Password", async (p) => { await p.click("label.prov:has-text('Gmail')"); await p.fill("#m-name", "สมาคมทดสอบ"); await p.fill("#m-from", "alumni.demo@gmail.com");
    await p.fill("#m-key", "abcd efgh ijkl mnop"); await Promise.all([posted(p), p.click("#mail-save")]); await p.waitForSelector("p.ok"); },
    all(sees("ใช้บัญชีขององค์กร · Gmail (SMTP)"), async (p) => (await p.getAttribute("#m-key", "placeholder")).includes("••••••••mnop") || "ไม่เห็นคีย์แบบซ่อน", async (p) => !(await p.content()).includes("abcdefghijklmnop") || "รหัสเต็มหลุดมาที่หน้าเว็บ"));
  await step(p, "ส่งอีเมลทดสอบผ่าน Gmail", (p) => Promise.all([posted(p), p.click("#mail-test")]),
    all(sees("ส่งอีเมลทดสอบไปที่ owner@example.com แล้ว"), async () => { const m = mails().at(-1); return m?.via === "gmail:tenant:สมาคมทดสอบ <alumni.demo@gmail.com>" || "ไม่ได้ส่งผ่าน Gmail: " + JSON.stringify(m?.via); }));
  await step(p, "LINE token ผิดถูกกัน", async (p) => { await p.fill("#l-token", "wrongToken" + "y".repeat(40)); await Promise.all([posted(p), p.click("#line-save")]); await p.waitForSelector("p.err"); },
    all(sees("LINE ไม่รับ Channel access token นี้"), sees("ยังไม่เชื่อม")));
  await step(p, "เชื่อม LINE OA เห็นชื่อและโควตา", async (p) => { await p.fill("#l-token", LINE_OK); await Promise.all([posted(p), p.click("#line-save")]); await p.waitForSelector("p.ok"); },
    all(sees("LINE OA “สมาคมทดสอบ” @demo123"), sees("ใช้ไป 12 จาก 300"), sees("เชื่อมแล้ว"), async (p) => !(await p.content()).includes(LINE_OK) || "token เต็มหลุดมาที่หน้าเว็บ"));
  await step(p, "วิธีเอา API key และ LINE token", async (p) => { await p.click("#mail details summary"); await p.click("#line details summary"); },
    all(sees("xkeysib-"), sees("Channel access token (long-lived) กด Issue")));
  await step(p, "บรอดแคสต์เห็น LINE เชื่อมแล้ว", (p) => p.goto(`${BASE}/admin/broadcast`), async (p) => (await p.locator(".kpi", { hasText: "LINE OA" }).textContent()).includes("เชื่อมแล้ว") || "ยังขึ้นว่าไม่เชื่อม");
  await step(p, "บรอดแคสต์ ไม่ใส่หัวข้อถูกกัน", async (p) => { await p.goto(`${BASE}/admin/broadcast?new=1`); await p.evaluate(() => document.querySelectorAll("[required]").forEach((e) => e.removeAttribute("required"))); await p.click("form .btn.pri"); await p.waitForSelector("p.err"); }, sees("ใส่หัวข้อและข้อความ"));
  await step(p, "ส่งบรอดแคสต์ถึงรุ่น 30", async (p) => { await p.fill("#subject", "งานคืนสู่เหย้า 2570"); await p.fill("#body", "เชิญ{ชื่อ}ร่วมงานคืนสู่เหย้า"); await p.click(".gens label:has(input[value='30'])"); await p.check("[name=ch][value='อีเมล']");
    await Promise.all([posted(p), p.click("form .btn.pri")]); }, all(sees("ส่งถึง"), sees("งานคืนสู่เหย้า 2570")));
  await step(p, "ยืนยันยอดบริจาคและออกใบเสร็จ", async (p) => { await p.goto(`${BASE}/admin/donations`); const row = p.locator(".pay", { hasText: "1,500" });
    const slip = await row.locator("a", { hasText: "ดูสลิป" }).getAttribute("href"); p.slipType = await p.evaluate(async (u) => { const x = await fetch(u); await x.arrayBuffer(); return x.headers.get("content-type"); }, slip);
    await Promise.all([posted(p), row.locator("button").click()]); }, all(sees("DN-"), async (p) => p.slipType === "image/jpeg" || "เปิดสลิปไม่ได้"));
  await step(p, "ใบเสร็จเป็น PDF", async () => {}, async (p) => { const href = await p.locator(".pay", { hasText: "1,500" }).locator("a", { hasText: "PDF" }).getAttribute("href");
    const r = await p.evaluate(async (u) => { const x = await fetch(u); const b = new Uint8Array(await x.arrayBuffer()); let s = ""; for (const c of b) s += String.fromCharCode(c); return { t: x.headers.get("content-type"), n: b.length, h: s.slice(0, 5), b64: btoa(s) }; }, href);
    if (r.h === "%PDF-") try { proofPdf(p, r.b64); } catch { proofHttp(p, "GET " + href, r.t, `${r.n} ไบต์ ขึ้นต้น ${r.h} (เครื่องนี้ไม่มี pdftoppm จึงไม่ได้วาดหน้า PDF)`); } delete r.b64; return (r.t === "application/pdf" && r.h === "%PDF-" && r.n > 2000) || "ไม่ใช่ PDF " + JSON.stringify(r); });
  await step(p, "เห็นรายการรอส่ง e-Donation พร้อมวันกำหนดส่ง", (p) => p.goto(`${BASE}/admin/donations`), async (p) => {
    const row = p.locator(".edon .edrow", { hasText: "อนันต์" }); if (!(await row.count())) return "ไม่เห็นรายการรอส่ง e-Donation";
    const t = await row.textContent(); return (t.includes("DN-") && t.includes("1,500.00") && t.includes("อยู่ในไฟล์") && t.includes(due5())) || "แถวไม่ครบ: " + t; });
  await step(p, "ไฟล์ e-Donation ตามแม่แบบกรมสรรพากร", async () => {}, async (p) => {
    const r = await p.evaluate(async () => { const x = await fetch("/api/edonation"); const b = new Uint8Array(await x.arrayBuffer()); return { t: x.headers.get("content-type"), d: x.headers.get("content-disposition"), text: new TextDecoder("windows-874").decode(b), utf8: new TextDecoder().decode(b) }; });
    const lines = r.text.split("\r\n").filter(Boolean), c = (lines[0] || "").split("\t");
    const heads = ["วันที่บริจาค", "ประเภท", "เลขผู้เสียภาษี", "คำนำหน้า", "ชื่อ", "นามสกุล", "ชื่อนิติบุคคล", "เงินสด", "ทรัพย์สิน", "มูลค่าทรัพย์สิน"];
    p.proof = `<h3>ไฟล์ ${esc((r.d || "").replace(/.*filename="|"$/g, ""))} (Tab-delimited, Windows-874) อ่านตามแม่แบบกรมสรรพากร</h3><table border=1 cellpadding=6 style="border-collapse:collapse"><tr>${heads.map((h) => `<th>${h}</th>`).join("")}</tr>${lines.map((l) => "<tr>" + l.split("\t").map((x) => `<td>${esc(x)}</td>`).join("") + "</tr>").join("")}</table>`;
    if (!/windows-874/.test(r.t || "") || !/\.txt"/.test(r.d || "")) return "ชนิดไฟล์ไม่ถูก " + r.t + " " + r.d;
    if (r.utf8.includes("อนันต์")) return "ไฟล์เป็น UTF-8 ไม่ใช่ Windows-874";
    return (lines.length === 1 && c.length === 10 && /^\d{8}$/.test(c[0]) && c[1] === "1" && c[2] === "1234567890123" && c[4] === "อนันต์" && c[5] === "รักเรียน" && c[7] === "1500.00" && c[9] === "0.00") || "ข้อมูลในไฟล์ไม่ถูก " + JSON.stringify(c); });
  await step(p, "บันทึกว่าส่ง e-Donation แล้วทั้งไฟล์", async (p) => { await p.check(".edon [name=confirm]"); await Promise.all([posted(p), p.click('.edon button:has-text("บันทึกว่าส่งครบ")')]); },
    all(sees("บันทึกว่าส่ง e-Donation แล้ว 1 รายการ"), sees("ส่ง e-Donation แล้ว"), async (p) => (await p.locator(".edon").count()) === 0 || "ยังมีรายการค้าง"));
  await step(p, "สร้างแคมเปญใหม่", async (p) => { await p.goto(`${BASE}/admin/donations?new=1`); await p.fill("#cp-name", "ปรับปรุงห้องสมุด"); await p.fill("#cp-goal", "200000"); await p.fill("#cp-end", "2027-06-30"); await Promise.all([posted(p), p.click('button:has-text("สร้างแคมเปญ")')]); }, sees("ปรับปรุงห้องสมุด"));
  await p.context().close();

  p = await as("mem30");
  await step(p, "สมาชิกรุ่น 30 เห็นข่าวในหน้าแรก", (p) => p.goto(`${BASE}/`), sees("งานคืนสู่เหย้า 2570"));
  await step(p, "ผู้บริจาคดาวน์โหลดใบเสร็จของตัวเองได้", (p) => p.goto(`${BASE}/donate`), async (p) => { const a = p.locator("a", { hasText: "ใบเสร็จ DN-" }); if (!(await a.count())) return "ไม่เห็นใบเสร็จ";
    const t = await p.evaluate(async (u) => { const x = await fetch(u); await x.arrayBuffer(); return x.headers.get("content-type"); }, await a.getAttribute("href")); return t === "application/pdf" || "เปิดไม่ได้ " + t; });
  await step(p, "ประธานรุ่นที่เพิ่งตั้งเห็นเมนูผู้ดูแล", (p) => p.goto(`${BASE}/admin`), all(at("/admin"), sees("อนุมัติสมาชิก"), notSees("นำเข้าและส่งออก")));
  await p.context().close();

  p = await as("mem31");
  await step(p, "สมาชิกต่างรุ่นไม่เห็นข่าวที่ส่งถึงรุ่น 30", (p) => p.goto(`${BASE}/`), notSees("งานคืนสู่เหย้า 2570"));
  await step(p, "สมาชิกทั่วไปเข้าหน้าผู้ดูแลไม่ได้", (p) => p.goto(`${BASE}/admin/members`), at("/"));
  await step(p, "สมาชิกทั่วไปส่งออกรายชื่อไม่ได้", async () => {}, async (p) => (await p.evaluate(async () => { const x = await fetch("/api/export"); await x.arrayBuffer(); return x.status; }).then((st) => (proofHttp(p, "GET /api/export (สมาชิกทั่วไป)", st), st))) === 403 || "ส่งออกได้");
  await step(p, "สมาชิกทั่วไปเปิดใบเสร็จของคนอื่นไม่ได้", async () => {}, async (p) => { const r = await p.evaluate(async () => { const x = await fetch("/api/slip/x"); await x.arrayBuffer(); return x.status; }); proofHttp(p, "GET /api/slip/x (สลิปของคนอื่น)", r); return r === 403 || "เปิดสลิปได้"; });
  await p.context().close();

  // Personal links (one per member ID) and picking a community by org code.
  let links = [];
  const logo = (name) => async (p) => (await p.textContent(".logo, .alog")).includes(name) || `โลโก้ไม่ใช่ ${name}`;
  const testLogin = async (p, sub) => { await p.fill(".test-login [name=email]", `${sub}@example.com`); await p.fill(".test-login [name=sub]", sub); await p.fill(".test-login [name=name]", "ทดสอบ " + sub); await Promise.all([p.waitForURL((u) => !u.pathname.startsWith("/login")), p.click(".test-login button")]); };
  const joinWith = async (p, sid) => { await p.fill("[name=fn]", "ลิงก์"); await p.fill("[name=ln]", "ทดสอบ"); await p.fill("[name=sid]", sid); await p.check("[name=accept]"); await p.click("form button.pri"); };
  p = await as("owner");
  await step(p, "ผู้ดูแลสร้างลิงก์ส่วนตัวจากไฟล์รายชื่อ", async (p) => { await p.goto(`${BASE}/admin/io`); await p.setInputFiles("#linkfile", { name: "roster.csv", mimeType: "text/csv", buffer: Buffer.from("ชื่อ,รหัส,รุ่น\nลิงก์ ทดสอบ,LINK77,30\nอีกคน,LINK78,31\n") }); await p.waitForSelector("a[download]");
    const csv = await p.evaluate(async () => (await fetch(document.querySelector("a[download]").href)).text()); links = csv.match(/http\S+\/i\/[^,\s"]+/g) || []; },
    async () => (links.length === 2 && links.every((l) => l.startsWith(`${BASE}/i/`))) || `ได้ลิงก์ ${links.length} ลิงก์`);
  await p.context().close();
  p = await as(null);
  await step(p, "เปิดลิงก์ส่วนตัว ล็อกอินแล้วกลับมาหน้าสมัคร", async (p) => { await p.goto(links[0]); await testLogin(p, "link77"); }, all(at("/join"), sees("ลิงก์ส่วนตัว"), async (p) => (await p.locator("select[name=gen]").count()) === 0 || "ยังให้เลือกรุ่น"));
  await step(p, "ลิงก์ส่วนตัว ใส่รหัสของคนอื่นถูกกัน", async (p) => { await joinWith(p, "LINK78"); await p.waitForSelector("p.err"); }, sees("รหัสไม่ตรงกับลิงก์นี้"));
  await step(p, "ลิงก์ส่วนตัว ใส่รหัสตัวเองเข้าใช้ได้ทันที", async (p) => { await Promise.all([p.waitForURL((u) => u.pathname === "/"), joinWith(p, "LINK77")]); }, all(at("/"), async (p) => (await p.locator(".nav").count()) === 1 || "ยังไม่ได้เป็นสมาชิก"));
  await p.context().close();
  p = await as(null);
  await step(p, "ลิงก์ที่ใช้แล้ว คนอื่นใช้ซ้ำไม่ได้", async (p) => { await p.goto(links[0]); await testLogin(p, "link99"); await joinWith(p, "LINK77"); await p.waitForSelector("p.err"); }, sees("มีคนใช้สมัครแล้ว"));
  await step(p, "ลิงก์ที่ถูกแก้ไขใช้ไม่ได้", (p) => p.goto(links[1].replace(".31.", ".32.")), all(at("/start"), sees("ลิงก์นี้หมดอายุ")));
  await p.context().close();
  p = await as(null);
  await step(p, "รหัสองค์กรผิดถูกกัน", async (p) => { await p.goto(`${BASE}/start`); await p.fill("#org-code", "NOPE"); await p.click("form button.pri"); await p.waitForSelector("p.err"); }, sees("ไม่พบรหัสองค์กร"));
  await step(p, "ใส่รหัสองค์กรแล้วไปหน้าเข้าสู่ระบบของ community นั้น", async (p) => { await p.fill("#org-code", "cscu"); await Promise.all([p.waitForURL((u) => u.pathname !== "/start"), p.click("form button.pri")]); await p.goto(`${BASE}/login`); }, all(logo("CSCU Alumni"), sees("CSCU")));
  await p.context().close();
  p = await as("mem30");
  await step(p, "คนเดียวอยู่หลาย community เห็นครบในรายการ", (p) => p.goto(`${BASE}/start`), all(sees("Demo Alumni"), sees("CSCU Alumni")));
  await step(p, "สลับไป community อื่นจากรายการ", (p) => Promise.all([p.waitForURL((u) => u.pathname === "/"), p.locator("form", { hasText: "CSCU Alumni" }).locator("button").click()]), logo("CSCU Alumni"));
  await step(p, "สลับกลับมา", async (p) => { await p.goto(`${BASE}/start`); await Promise.all([p.waitForURL((u) => u.pathname === "/"), p.locator("form", { hasText: "Demo Alumni" }).locator("button").click()]); }, logo("Demo Alumni"));
  await p.context().close();

  // Newest cohorts: member ID + a code sent to the school mailbox ({id}@student.chula.ac.th on CSCU).
  p = await as(null);
  await step(p, "รุ่นเก่ากว่าปีที่กำหนดไม่มีตัวเลือกยืนยันทางอีเมล", async (p) => { await p.goto(`${BASE}/start`); await p.fill("#org-code", "cscu"); await Promise.all([p.waitForURL((u) => u.pathname !== "/start"), p.click("form button.pri")]); await p.goto(`${BASE}/login`); await testLogin(p, "otp01");
    await p.goto(`${BASE}/join`); await p.selectOption("[name=gen]", "20"); }, async (p) => (await p.locator(".otpbox").count()) === 0 || "เห็นกล่อง OTP ทั้งที่เข้าปี 2555");
  await step(p, "ขอรหัส OTP ไปที่อีเมลสถาบัน", async (p) => { await p.selectOption("[name=gen]", "28"); await p.fill("[name=fn]", "ใหม่"); await p.fill("[name=ln]", "ล่าสุด"); await p.fill("[name=sid]", "6331234523"); await p.click("#otp-send"); await p.waitForSelector("#otp"); },
    all(sees("ส่งรหัสไปที่ 633•••••@student.chula.ac.th"), async () => mails().some((m) => m.to === "6331234523@student.chula.ac.th" && /\d{6}/.test(m.subject)) || "ไม่มีอีเมลรหัสในกล่องส่งออก"));
  await step(p, "ใส่รหัส OTP ผิดถูกกัน", async (p) => { const code = mails().at(-1).subject.match(/\d{6}/)[0]; await p.fill("#otp", code === "000000" ? "111111" : "000000"); await p.check("[name=accept]"); await p.click("form button.pri"); await p.waitForSelector("p.err"); }, sees("รหัสยืนยันไม่ถูกต้อง"));
  await step(p, "ใส่รหัส OTP ถูก เข้าใช้ได้ทันทีโดยไม่ต้องรออนุมัติ", async (p) => { const code = mails().at(-1).subject.match(/\d{6}/)[0]; await p.fill("#otp", code); if (!(await p.isChecked("[name=accept]"))) await p.check("[name=accept]");
    await Promise.all([p.waitForURL((u) => u.pathname === "/"), p.click("form button.pri")]); }, all(at("/"), logo("CSCU Alumni"), sees("ใหม่")));
  await p.context().close();

  p = await as("owner", { width: 390, height: 844 });
  await step(p, "มือถือ ตั้งค่าการส่ง", (p) => p.goto(`${BASE}/admin/settings`), all(sees("ใช้บัญชีขององค์กร · Gmail (SMTP)"), async (p) => (await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) || "เลื่อนแนวนอนได้"));
  await p.context().close();
  p = await as("lead31");
  await step(p, "ประธานรุ่นเปิดหน้าตั้งค่าการส่งไม่ได้", (p) => p.goto(`${BASE}/admin/settings`), async (p) => (new URL(p.url()).pathname === "/admin" && !(await p.textContent("main")).includes("Channel access token")) || "เปิดได้ " + p.url());
  await p.context().close();

  // Platform Console: sign in by email, see every tenant, close one, members see /closed, open it again.
  p = await as(null);
  await step(p, "Console ยังไม่มีสิทธิ์", async (p) => { await p.goto(`${BASE}/console`); await p.fill("form[aria-label='เข้าสู่ระบบทดสอบ'] [name=email]", "nobody@example.com"); await Promise.all([p.waitForURL(/\/console/), p.click("form[aria-label='เข้าสู่ระบบทดสอบ'] button")]); }, sees("ยังไม่มีสิทธิ์เข้า Console"));
  await p.context().close();
  p = await as(null);
  await step(p, "Console องค์กรทั้งหมด", async (p) => { await p.goto(`${BASE}/console`); await p.fill("form[aria-label='เข้าสู่ระบบทดสอบ'] [name=email]", "console@example.com"); await Promise.all([p.waitForURL(/\/console/), p.click("form[aria-label='เข้าสู่ระบบทดสอบ'] button")]); }, all(sees("องค์กรทั้งหมด"), sees("demo-school.localhost")));
  await step(p, "Console รายละเอียดองค์กร", (p) => p.goto(`${BASE}/console/t/demo-school`), all(sees("สมาชิก (ล่าสุด 300)"), sees("สมชาย"), sees("ปิดองค์กรชั่วคราว")));
  await step(p, "Console ปิดองค์กร", async (p) => { await p.fill("form[aria-label='เปิดหรือปิดองค์กร'] [name=reason]", "ทดสอบปิด"); await Promise.all([posted(p), p.click("form[aria-label='เปิดหรือปิดองค์กร'] button")]); }, all(sees("ปิดอยู่: ทดสอบปิด"), sees("เปิดองค์กรอีกครั้ง")));
  const q = await as("mem30");
  await step(q, "สมาชิกเห็นว่าองค์กรปิด", (q) => q.goto(`${BASE}/directory`), at("/closed"));
  await step(p, "Console เปิดองค์กรอีกครั้ง", async (p) => { await Promise.all([posted(p), p.click("form[aria-label='เปิดหรือปิดองค์กร'] button")]); }, sees("ปิดองค์กรชั่วคราว"));
  await step(q, "สมาชิกเข้าได้อีกครั้ง", (q) => q.goto(`${BASE}/directory`), at("/directory"));
  await q.context().close();
  await step(p, "Console เพิ่มคนในทีม", async (p) => { await p.goto(`${BASE}/console/team`); await p.fill("form[aria-label='เพิ่มคนในทีม'] [name=email]", "dev@example.com"); await p.fill("form[aria-label='เพิ่มคนในทีม'] [name=name]", "นักพัฒนาใหม่"); await Promise.all([posted(p), p.click("form[aria-label='เพิ่มคนในทีม'] button")]); }, all(sees("dev@example.com"), sees("นักพัฒนาใหม่")));
  await step(p, "Console ประวัติการใช้งาน", (p) => p.goto(`${BASE}/console/audit`), all(sees("เปลี่ยนสถานะองค์กร"), sees("เพิ่มคนในทีม"), sees("ทดสอบปิด")));
  await p.context().close();

  p = await as("mem31", { width: 390, height: 844 });
  await step(p, "มือถือ ทำเนียบ", (p) => p.goto(`${BASE}/directory`), async (p) => (await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) || "เลื่อนแนวนอนได้");
  await step(p, "มือถือ โปรไฟล์ของฉัน", (p) => p.goto(`${BASE}/`), async (p) => (await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) || "เลื่อนแนวนอนได้");
  await step(p, "มือถือ ธุรกิจ", (p) => p.goto(`${BASE}/business`), async (p) => (await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) || "เลื่อนแนวนอนได้");
  await step(p, "มือถือ บริจาค", (p) => p.goto(`${BASE}/donate`), async (p) => (await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) || "เลื่อนแนวนอนได้");
  await step(p, "มือถือ ธุรกิจของฉัน ปุ่มเลือกรูป", (p) => p.goto(`${BASE}/business/mine`), async (p) => (await p.locator("input[type=file]").count()) > 0 || "ไม่เห็นช่องเลือกรูป");
  await step(p, "มือถือ ความเป็นส่วนตัว", (p) => p.goto(`${BASE}/settings/privacy`), async (p) => (await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) || "เลื่อนแนวนอนได้");
  await p.context().close();
} finally {
  await br.close();
  lineStub.close();
  try { process.kill(-srv.pid); } catch { srv.kill(); }
  writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 1));
  if (results.some((r) => !r.ok)) writeFileSync(`${OUT}/server.log`, log);
  rmSync(".e2e-db", { recursive: true, force: true });
  rmSync(".e2e-files", { recursive: true, force: true });
  const ok = results.filter((r) => r.ok).length;
  console.log(`\n${ok}/${results.length} ผ่าน`);
  process.exit(ok === results.length ? 0 : 1);
}
