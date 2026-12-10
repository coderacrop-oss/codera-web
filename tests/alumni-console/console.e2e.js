// กดผ่าน Platform Console ทุกหน้าด้วย API จำลอง (ไม่แตะฐานข้อมูลจริง)
// ใช้: python3 -m http.server 8765 (ที่ root ของ repo) แล้ว node tests/alumni-console/console.e2e.js <โฟลเดอร์ภาพ>
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = process.argv[2] || 'console-shots';
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.BASE || 'http://localhost:8765/alumni/console/';
const T = [
  { id: 'cscu', code: 'CSCU', name: 'สมาคมนิสิตเก่าวิทยาศาสตร์คอมพิวเตอร์', short: 'CSCU Alumni', status: 'ACTIVE', reason: '', plan: 'standard', active: 41, pending: 3, roster: 1200, domains: [], createdAt: '2026-12-01T03:00:00Z' },
  { id: 'zta', code: 'ZTA', name: 'องค์กรทดสอบ A', short: 'ZTA', status: 'SUSPENDED_READONLY', reason: 'ค้างชำระ', plan: 'standard', active: 5, pending: 0, roster: 0, domains: [{ host: 'alumni.zta.test', primary: true }], createdAt: '2026-12-03T03:00:00Z' },
];
let role = 'OWNER';
const calls = [];
const reply = (b) => {
  switch (b.action) {
    case 'c.me': return { me: { name: 'ทีม Codera', email: 'owner@codera.test', role } };
    case 'c.overview': return { tenants: T };
    case 'c.tenant': {
      const t = T.find((x) => x.id === b.id);
      return {
        tenant: { id: t.id, name: t.name, status: t.status, reason: t.reason, plan: 'standard', config: { orgCode: t.code, brand: { short: t.short }, ownerEmail: 'owner@school.test', orgLevels: [{ key: 'gen', label: 'รุ่น', fromEntryYear: { base: 2535 } }], signup: { memberId: { label: 'รหัสนิสิต', recentFromEntryYear: 2562, recentVerify: 'otp:{id}@student.chula.ac.th' } } } },
        members: [{ id: 'm1', fn: 'สมชาย', ln: 'ใจดี', gen: 29, status: 'ACTIVE', roles: ['OWNER'], at: '2026-12-02T03:00:00Z' }], pending: [], audit: [],
      };
    }
    case 'c.createTenant': T.push({ id: b.code.toLowerCase(), code: b.code, name: b.name, short: b.short, status: 'ACTIVE', reason: '', active: 0, pending: 0, roster: 0, domains: [], createdAt: new Date().toISOString() }); return { ok: true, id: b.code.toLowerCase() };
    case 'c.updateTenant': { const t = T.find((x) => x.id === b.id); if (b.status) { t.status = b.status; t.reason = b.reason || ''; } if (b.name) t.name = b.name; return { ok: true }; }
    case 'c.audit': return { items: [{ who: 'ทีม Codera', tenantId: 'cscu', action: 'tenant:create', reason: null, at: '2026-12-01T03:00:00Z' }] };
    case 'c.team': return { items: [{ id: 'u1', email: 'owner@codera.test', name: 'ทีม Codera', role: 'OWNER', disabledAt: null, lastLoginAt: '2026-12-04T03:00:00Z' }, { id: 'u2', email: 'dev@codera.test', name: 'Dev', role: 'DEVELOPER', disabledAt: null, lastLoginAt: null }] };
    default: return { ok: true };
  }
};
const results = [];
let br, n = 0;
async function mk(vp) {
  const ctx = await br.newContext({ viewport: vp });
  const p = await ctx.newPage();
  p.setDefaultTimeout(5000);
  p.errs = [];
  p.on('pageerror', (e) => p.errs.push(e.message));
  await p.addInitScript(() => { window.ALUMNI_TEST = 1; });
  await p.route('**/functions/v1/alumni', async (r) => { const b = JSON.parse(r.request().postData() || '{}'); calls.push(b); await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(reply(b)) }); });
  await p.route('**/supabase.min.js', (r) => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
  return p;
}
async function step(p, name, act, check) {
  n++;
  let ok = true, note = '';
  try { await act(p); await p.waitForTimeout(250); const c = await check(p); if (c !== true) { ok = false; note = String(c); } }
  catch (e) { ok = false; note = e.message.split('\n')[0]; }
  if (p.errs.length) { ok = false; note += ' JS: ' + p.errs.join('; '); p.errs = []; }
  const file = `${String(n).padStart(2, '0')}-${name.replace(/[^\p{L}\p{N}]+/gu, '-')}.png`;
  await p.screenshot({ path: `${OUT}/${file}`, fullPage: true });
  results.push({ n, name, ok, note, file });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${name}${note ? ' ' + note : ''}`);
}
const has = (a, f) => () => { const c = calls.filter((x) => x.action === a).pop(); return c ? (f ? f(c) || `${a} ส่งข้อมูลไม่ถูก ${JSON.stringify(c)}` : true) : `ไม่ได้เรียก ${a}`; };
const txt = (s) => async (p) => (await p.textContent('#view')).includes(s) || `ไม่เห็น "${s}"`;
const rowsN = (k) => async (p) => (await p.$$('#trows tr.tap')).length === k || `ไม่เห็น ${k} แถว`;

(async () => {
  br = await chromium.launch();
  let p = await mk({ width: 1280, height: 900 });
  await step(p, 'เปิดแล้วเห็นองค์กรทั้งหมด', (p) => p.goto(BASE), rowsN(2));
  await step(p, 'ค้นหาองค์กร', (p) => p.fill('#tq', 'zta'), rowsN(1));
  await step(p, 'เปิดหน้าองค์กร', async (p) => { await p.fill('#tq', ''); await p.click('[data-open=cscu]'); await p.waitForSelector('#jl'); }, txt('?org=CSCU'));
  await step(p, 'แท็บตั้งค่า บันทึก', async (p) => { await p.click('[data-tab=cfg]'); await p.fill('[name=short]', 'CS Alumni'); await p.fill('[name=addGens]', '2'); await p.click('#cf .btn.pri'); },
    has('c.updateTenant', (c) => c.id === 'cscu' && c.short === 'CS Alumni' && c.addGens === 2 && c.ownerEmail === 'owner@school.test'));
  await step(p, 'แท็บโดเมน เพิ่ม', async (p) => { await p.click('[data-tab=dom]'); await p.fill('[name=host]', 'alumni.cscu.test'); await p.click('#df .btn'); }, has('c.domain', (c) => c.host === 'alumni.cscu.test' && !c.remove));
  await step(p, 'ระงับต้องพิมพ์รหัสให้ตรง', async (p) => { await p.click('[data-tab=st]'); await p.click('[data-act=susp][data-k=SUSPENDED_READONLY]'); await p.fill('#why', 'ทดสอบ'); await p.fill('#cfm', 'ผิด'); await p.click('[data-act=dosusp]'); },
    async () => !calls.some((c) => c.action === 'c.updateTenant' && c.status) || 'ระงับทั้งที่พิมพ์ไม่ตรง');
  await step(p, 'ระงับจริง', async (p) => { await p.fill('#cfm', 'cscu'); await p.click('[data-act=dosusp]'); }, has('c.updateTenant', (c) => c.status === 'SUSPENDED_READONLY' && c.reason === 'ทดสอบ'));
  await step(p, 'เปิดใช้งานอีกครั้ง', (p) => p.click('[data-act=resume]'), has('c.updateTenant', (c) => c.status === 'ACTIVE'));
  await step(p, 'เพิ่มองค์กร ข้อมูลไม่ครบถูกกัน', async (p) => { await p.click('#side a[href="#new"]'); await p.fill('[data-nw=name]', 'สมาคมใหม่'); await p.click('#nf .btn.pri'); },
    async () => !calls.some((c) => c.action === 'c.createTenant') || 'ส่งทั้งที่ข้อมูลไม่ครบ');
  await step(p, 'เพิ่มองค์กร รหัสซ้ำถูกกัน', async (p) => { await p.fill('[data-nw=code]', 'cscu'); await p.fill('[data-nw=ownerEmail]', 'boss@new.test'); await p.click('#nf .btn.pri'); },
    async () => !calls.some((c) => c.action === 'c.createTenant') || 'ส่งทั้งที่รหัสซ้ำ');
  await step(p, 'เพิ่มองค์กร สร้างสำเร็จ', async (p) => { await p.fill('[data-nw=code]', 'newu'); await p.fill('[data-nw=gens]', '12'); await p.click('#nf .btn.pri'); await p.waitForSelector('#jl'); },
    async (p) => { const c = has('c.createTenant', (c) => c.code === 'NEWU' && c.gens === 12 && c.ownerEmail === 'boss@new.test' && c.base === 2535)(); if (c !== true) return c; return (await p.textContent('#jl')).includes('?org=NEWU') || 'ไม่เห็นลิงก์'; });
  await step(p, 'องค์กรใหม่ขึ้นในรายการ', (p) => p.click('#side a[href="#overview"]'), rowsN(3));
  await step(p, 'Audit log', (p) => p.click('#side a[href="#audit"]'), txt('สร้างองค์กร'));
  await step(p, 'ทีม เพิ่มคน', async (p) => { await p.click('#side a[href="#team"]'); await p.fill('#tf [name=email]', 'new@codera.test'); await p.click('#tf .btn'); }, has('c.teamAdd', (c) => c.email === 'new@codera.test' && c.role === 'DEVELOPER'));
  await step(p, 'ทีม ปิดบัญชีคนอื่น', (p) => p.click('[data-act=ttog][data-id=u2]'), has('c.teamToggle', (c) => c.id === 'u2' && c.disable === true));
  await p.context().close();
  role = 'DEVELOPER';
  p = await mk({ width: 390, height: 844 });
  await step(p, 'มือถือ Developer ไม่มีปุ่มเพิ่มองค์กร', (p) => p.goto(BASE + '#overview'), async (p) => !(await p.$('a[href="#new"]')) || 'Developer เห็นปุ่มเพิ่ม');
  await step(p, 'มือถือ Developer ตั้งค่าอ่านอย่างเดียว', async (p) => { await p.click('[data-open=cscu]'); await p.waitForSelector('#jl'); await p.click('[data-tab=cfg]'); }, async (p) => !(await p.$('#cf .btn.pri')) || 'Developer เห็นปุ่มบันทึก');
  await p.context().close();
  await br.close();
  fs.writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 1));
  console.log(`\n${results.filter((r) => r.ok).length}/${results.length} ผ่าน`);
})();
