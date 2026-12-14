// End-to-end: กดใช้งานจริงบน Chromium ทุกฟีเจอร์ของหน้าสมาชิกและหลังบ้าน แค็ปภาพทุกขั้น
// API จำลอง (ข้อมูลชุดเดียวกับต้นแบบ) บันทึกทุกคำขอเพื่อตรวจว่าหน้าเว็บส่งข้อมูลถูก
// ใช้: python3 -m http.server 8765 (ที่ root repo) แล้ว node e2e.js <mock-snapshot.json> <outdir>
const { chromium } = require('playwright');
const fs = require('fs');
const SNAP = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const OUT = process.argv[3]; fs.mkdirSync(OUT, { recursive: true });
const UMD = process.argv[4] ? fs.readFileSync(process.argv[4], 'utf8') : '';
const BASE = 'http://localhost:8765/alumni/?org=DEMO';
const results = []; let n = 0;
let calls = [], phase = 'full';
const me = SNAP.me, other = SNAP.members.findIndex((m, i) => i !== me && m.st === 'ok' && m.biz >= 0);
const otherBiz = SNAP.members[other].biz;
SNAP.invites = [{ id: 'inv1', b: otherBiz, role: 'ที่ปรึกษา' }];
const snap = () => phase === 'new' ? { org: { ...SNAP.org, status: null, admin: false, owner: false, rooms: 0 }, members: [], me: -1, biz: [], news: [], campaigns: [] }
  : phase === 'terms' ? { ...SNAP, terms: { version: '2026-12-04', accepted: false } }
  : phase === 'pending' ? { org: { ...SNAP.org, status: 'PENDING', admin: false, owner: false }, members: [{ ...SNAP.members[me], st: 'wait' }], me: 0, biz: [], news: [], campaigns: [] } : SNAP;
const reply = b => ({
  snapshot: snap(),  bcSave: { ok: true, status: 'sent', n: 120 }, bcTest: { ok: true, mail: true },
  payConfirm: { ok: true, number: 'DN-2569-0001' }, newCode: { code: 'DM52-AB12', gen: 52, expiresInDays: 7 },
  export: { rows: SNAP.members.slice(0, 5).map(m => ({ fn: m.fn, ln: m.ln, gen: m.cls, status: m.st === 'ok' ? 'ACTIVE' : 'PENDING' })) },
  importRoster: { ok: 3, skipped: 0, total: 3 },
  receiptUrl: { url: 'about:blank' }, myData: { exportedAt: '2026-12-04', consents: [] },
}[b.action] || (b.action === 'acceptTerms' ? (phase = 'full', { ok: true }) : b.action === 'join' ? (phase = 'pending', { status: 'PENDING' }) : { ok: true }));

(async () => {
  const br = await chromium.launch();
  const mk = async (vp, test) => {
    const ctx = await br.newContext({ viewport: vp, deviceScaleFactor: 1, acceptDownloads: true, ...(vp.width < 500 ? { isMobile: true, hasTouch: true } : {}) });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    await ctx.route(/cdn\.jsdelivr\.net/, r => UMD ? r.fulfill({ status: 200, contentType: 'text/javascript', body: UMD }) : r.abort());
    await ctx.route(/functions\/v1\/alumni/, r => { const b = JSON.parse(r.request().postData() || '{}'); calls.push(b); r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(reply(b)) }); });
    if (test) await ctx.addInitScript(() => { window.ALUMNI_TEST = 1; });
    const p = await ctx.newPage(); p.setDefaultTimeout(6000); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) p.errs.push(m.text()); });
    return p;
  };
  const step = async (p, area, name, fn, check) => {
    const id = String(++n).padStart(2, '0'); calls = calls.filter(() => false); const e0 = p.errs.length;
    let ok = true, note = '';
    try { await fn(p); await p.waitForTimeout(350); const r = await check(p); if (r !== true) { ok = false; note = r || 'ผลไม่ตรงที่คาด'; } }
    catch (e) { ok = false; note = e.message.split('\n')[0].slice(0, 160); }
    if (p.errs.length > e0) { ok = false; note += ' | error: ' + p.errs.slice(e0).join(' ; ').slice(0, 160); }
    const file = `${id}-${name.replace(/[^\wก-๙]+/g, '-').slice(0, 40)}.png`;
    await p.screenshot({ path: `${OUT}/${file}` }).catch(() => {});
    results.push({ id, area, name, ok, note, file, api: calls.map(c => c.action) });
    console.log(ok ? 'PASS' : 'FAIL', id, area, name, note);
  };
  const go = (h) => async p => { await p.goto('about:blank'); await p.goto(`${BASE}#${h}`); await p.waitForTimeout(500); };
  const has = (a, f) => () => { const c = calls.find(x => x.action === a); return c ? (f ? f(c) || `ส่ง ${a} แต่ข้อมูลไม่ถูก` : true) : `ไม่ได้เรียก API ${a}`; };
  const vis = (sel) => async p => (await p.isVisible(sel)) || `ไม่เห็น ${sel}`;
  const txt = (s) => async p => (await p.textContent('body')).includes(s) || `ไม่พบข้อความ "${s}"`;

  // ===== 1) เข้าสู่ระบบและสมัคร =====
  let p = await mk({ width: 1280, height: 900 }, false);
  await step(p, 'เข้าสู่ระบบ', 'หน้า login ก่อนเข้าระบบ', go('login'), async p => (await p.isVisible('#orgc')) && (await p.isVisible('.gbtn')) || 'ไม่เห็นช่องรหัสองค์กรหรือปุ่ม Google');
  await step(p, 'เข้าสู่ระบบ', 'กดไม่รู้รหัสองค์กร', p => p.click('[data-orghelp]', { timeout: 3000 }), async p => true);
  await step(p, 'เข้าสู่ระบบ', 'ไม่ใส่รหัสองค์กรแล้วกดเข้า', async p => { await go('login')(p); await p.fill('#orgc', ''); await p.click('.gbtn', { timeout: 3000 }); }, async p => (await p.evaluate(() => !document.querySelector('#orgc').checkValidity())) || 'ไม่เตือนว่าต้องใส่รหัส');
  await p.context().close();

  p = await mk({ width: 1280, height: 900 }, true); phase = 'new';
  await step(p, 'สมัครสมาชิก', 'ผู้ใช้ใหม่เห็นฟอร์มสมัคร', go('home'), vis('#rf'));
  await step(p, 'สมัครสมาชิก', 'ใส่รหัสนิสิตผิดรูปแบบ', async p => { await p.fill('#rfn', 'ทดสอบ'); await p.fill('#rln', 'ระบบ'); await p.fill('#rsid', '12'); }, async p => (await p.$$eval('#sidchk li.no', l => l.length)) > 0 || 'ไม่แสดงว่ารหัสผิด');
  await step(p, 'สมัครสมาชิก', 'ใส่รหัสนิสิตถูกต้อง', async p => { await p.selectOption('#rgen', '29'); await p.fill('#rsid', '6431234523'); }, async p => (await p.$$eval('#sidchk li', l => l.length > 0 && l.every(x => x.className === 'ok'))) || 'เช็กรหัสยังมีข้อไม่ผ่าน');
  await step(p, 'สมัครสมาชิก', 'สลับไปใช้รหัสจากผู้นำรุ่น', p => p.click('[data-how=code]'), vis('#rcode'));
  await step(p, 'สมัครสมาชิก', 'ส่งคำขอสมัครด้วยรหัสนิสิต', async p => { await p.click('[data-how=sid]'); await p.selectOption('#rgen', '29'); await p.fill('#rsid', '6431234523'); await p.check('#rf input[type=checkbox][required]'); await p.click('#rf button[type=submit]'); }, has('join', c => c.method === 'sid' && c.sid === '6431234523' && c.accept === true));
  await step(p, 'สมัครสมาชิก', 'หน้ารอผู้ดูแลตรวจ', async () => {}, txt('ส่งคำขอแล้ว'));
  phase = 'full';
  await step(p, 'สมัครสมาชิก', 'ตรวจสถานะอีกครั้งหลังอนุมัติ', p => p.click('[data-reload]'), txt('สวัสดี'));
  phase = 'terms';
  await step(p, 'เงื่อนไขการใช้งาน', 'เงื่อนไขฉบับใหม่ต้องยอมรับก่อนใช้งาน', p => p.evaluate(() => load()), vis('#tagree'));
  await step(p, 'เงื่อนไขการใช้งาน', 'กดโดยไม่ติ๊กยอมรับไม่ได้', p => p.click('[data-terms]'), async () => !calls.some(x => x.action === 'acceptTerms') || 'เรียก acceptTerms ทั้งที่ไม่ได้ติ๊ก');
  await step(p, 'เงื่อนไขการใช้งาน', 'ติ๊กแล้วยอมรับ กลับเข้าใช้งานได้', async p => { await p.check('#tagree'); await p.click('[data-terms]'); await p.waitForSelector('#tagree', { state: 'detached' }); }, has('acceptTerms', c => c.version === '2026-12-04'));

  // ===== 2) หน้าสมาชิก =====
  await step(p, 'หน้าสมาชิก', 'หน้าแรก + คำเชิญธุรกิจร่วม', go('home'), vis('.invc'));
  await step(p, 'หน้าสมาชิก', 'ยืนยันคำเชิญธุรกิจร่วม', p => p.click('[data-inv="inv1:1"]'), has('bizTeamAnswer', c => c.ok === true));
  await step(p, 'หน้าสมาชิก', 'ค้นหาเพื่อนจากหน้าแรก', async p => { await go('home')(p); await p.fill('#hq', 'วิศวกร'); await p.press('#hq', 'Enter'); }, async p => p.url().includes('#directory') || 'ไม่ไปหน้าค้นหา');
  await step(p, 'หน้าสมาชิก', 'ทำเนียบ: กรองตามรุ่น', async p => { await go('directory')(p); await p.evaluate(() => { const b = [...document.querySelectorAll('[data-fc]')].find(x => x.offsetParent); b && b.click(); }); }, async p => (await p.$$('.rlist [data-prof], .rlist a')).length > 0 || 'ไม่มีผลลัพธ์');
  await step(p, 'หน้าสมาชิก', 'ทำเนียบ: เปลี่ยนหน้า', async p => { await go('directory')(p); await p.click('[data-pg="2"]', { timeout: 3000 }); }, async () => true);
  await step(p, 'หน้าสมาชิก', 'เปิดโปรไฟล์เพื่อนโดยกดที่การ์ด', async p => { await go('directory')(p); await p.click('.rlist article.ri p.sm', { timeout: 3000 }); }, async p => p.url().includes('#profile') || 'กดที่การ์ดแล้วไม่เปิดโปรไฟล์');
  await step(p, 'หน้าสมาชิก', 'เปิดโปรไฟล์เพื่อนจากปุ่มดูโปรไฟล์', async p => { await go('directory')(p); await p.click('.rlist a.btn[data-prof]', { timeout: 3000 }); }, async p => p.url().includes('#profile') || 'ไม่เปิดโปรไฟล์');
  await step(p, 'หน้าสมาชิก', 'กดติดต่อเพื่อน', async p => { await go('directory')(p); await p.click('.rlist [data-contact]', { timeout: 3000 }); }, vis('#modal'));
  await step(p, 'หน้าสมาชิก', 'แก้ไขโปรไฟล์: ข้อมูลส่วนตัว', async p => { await go('edit')(p); await p.fill('[name=about]', 'ทดสอบ E2E'); await p.click('#ef .btn.pri'); }, has('profile', c => c.about === 'ทดสอบ E2E'));
  await step(p, 'หน้าสมาชิก', 'แก้ไขโปรไฟล์: การศึกษา', async p => { await p.click('[data-etab=edu]'); await p.click('#ef .btn.pri'); }, has('edu'));
  await step(p, 'หน้าสมาชิก', 'แก้ไขโปรไฟล์: การทำงาน', async p => { await p.click('[data-etab=work]'); await p.click('#ef .btn.pri'); }, has('profile', c => Array.isArray(c.jobs)));
  await step(p, 'หน้าสมาชิก', 'แก้ไขโปรไฟล์: ธุรกิจ + ตำแหน่งเจ้าของ', async p => { await p.click('[data-etab=biz]'); await p.fill('[name=ownerRole]', 'ผู้ก่อตั้ง'); await p.click('#ef .btn.pri'); }, has('bizSave', c => c.ownerRole === 'ผู้ก่อตั้ง'));
  await step(p, 'หน้าสมาชิก', 'ธุรกิจ: เพิ่มหุ้นส่วนพร้อมตำแหน่ง', async p => { await p.click('[data-etab=biz]'); const v = await p.$eval('#tmlist option', o => o.value); await p.fill('#tmq', v); await p.fill('#tmr', 'CTO'); await p.click('[data-tadd]', { timeout: 3000 }); }, has('bizTeamAdd', c => c.role === 'CTO' && !!c.uid));
  await step(p, 'หน้าสมาชิก', 'แก้ไขโปรไฟล์: ช่องทางติดต่อ', async p => { await go('edit')(p); await p.click('[data-etab=ct]'); await p.fill('[name=line]', 'e2e_line'); await p.click('#ef .btn.pri'); }, has('profile', c => (c.contacts || []).some(x => x.kind === 'line' && x.value === 'e2e_line')));
  await step(p, 'หน้าสมาชิก', 'ความเป็นส่วนตัว: บันทึก', async p => { await go('privacy')(p); await p.click('#ef .btn.pri, .btn.pri[data-savepv], main .btn.pri', { timeout: 3000 }); }, has('vis'));
  await step(p, 'หน้าสมาชิก', 'PDPA: เปิดรับข่าวทางอีเมล', async p => { await go('privacy')(p); await p.check('[data-newsch=email]'); }, has('consent', c => c.granted === true && c.ch === 'email'));
  await step(p, 'หน้าสมาชิก', 'PDPA: ดาวน์โหลดข้อมูลของฉัน', async p => { await go('privacy')(p); const [d] = await Promise.all([p.waitForEvent('download', { timeout: 4000 }), p.click('[data-mydata]')]); if (!/\.json$/.test(d.suggestedFilename())) throw new Error('ชื่อไฟล์ไม่ใช่ .json'); }, has('myData'));
  await step(p, 'หน้าสมาชิก', 'PDPA: ลบบัญชีต้องพิมพ์ยืนยัน', async p => { await go('privacy')(p); await p.click('[data-delme]'); await p.fill('#delc', 'ลบ'); await p.click('[data-delgo]'); }, async () => calls.some(x => x.action === 'deleteMe') ? 'เรียก deleteMe ทั้งที่พิมพ์ไม่ตรง' : true);
  await step(p, 'หน้าสมาชิก', 'ธุรกิจศิษย์เก่า: เปิดดูธุรกิจ', async p => { await go('business')(p); await p.click('[data-biz]', { timeout: 3000 }); }, vis('#modal'));
  await step(p, 'หน้าสมาชิก', 'รุ่น: แผนผัง', async p => { await go('groups')(p); await p.click('[data-gv=chart]'); }, vis('#oc'));
  await step(p, 'หน้าสมาชิก', 'บริจาค: แจ้งโอน', async p => { await go('home')(p); await p.click('[data-donate]', { timeout: 3000 }); await p.fill('[name=taxId]', '1100100234567'); await p.click('#donf .btn.pri'); }, has('pledge', c => c.amt >= 100));

  // ===== 3) หลังบ้านผู้ดูแล =====
  const adm = k => async p => { await go('admin')(p); await p.click(`.side [data-adm=${k}]`); };
  await step(p, 'หลังบ้าน', 'ภาพรวม', adm('ov'), txt('ภาพรวมสมาชิก'));
  await step(p, 'หลังบ้าน', 'สมาชิก: ค้นหาชื่อ', async p => { await adm('mem')(p); await p.fill('#aq', SNAP.members[3].fn); }, async p => (await p.textContent('#view')).includes(SNAP.members[3].fn) || 'ค้นไม่เจอ');
  await step(p, 'หลังบ้าน', 'สมาชิก: อนุมัติคำขอ', async p => { await adm('mem')(p); await p.click('[data-st$=":ok"]', { timeout: 3000 }); }, has('decide', c => c.approve === true));
  await step(p, 'หลังบ้าน', 'สมาชิก: ไม่ผ่าน', async p => { await adm('mem')(p); await p.click('[data-st$=":no"]', { timeout: 3000 }); }, has('decide', c => c.approve === false));
  await step(p, 'หลังบ้าน', 'สมาชิก: ระงับบัญชี', async p => { await adm('mem')(p); await p.click('[data-st$=":off"]', { timeout: 3000 }); }, has('memberAdmin', c => c.op === 'suspend'));
  await step(p, 'หลังบ้าน', 'สมาชิก: เปิดใช้บัญชีที่ระงับ', async p => { await adm('mem')(p); for (let i = 0; i < 15 && !(await p.$('[data-st$=":on"]')); i++) { const nx = await p.$('[data-apg]:not([disabled]):last-child'); if (!nx) break; await nx.click(); await p.waitForTimeout(100); } await p.click('[data-st$=":on"]', { timeout: 3000 }); }, has('memberAdmin', c => c.op === 'activate'));
  await step(p, 'หลังบ้าน', 'สมาชิก: เปลี่ยนหน้า', async p => { await adm('mem')(p); await p.click('[data-apg="2"]', { timeout: 3000 }); }, async () => true);
  await step(p, 'หลังบ้าน', 'สร้างรหัสเชิญเข้ารุ่น', async p => { await adm('mem')(p); await p.click('[data-invite]'); await p.click('[data-newcode]'); }, async p => (await p.textContent('#ivout')).includes('DM52-AB12') || 'ไม่แสดงรหัส');
  await step(p, 'หลังบ้าน', 'รุ่นและกลุ่ม: ตั้งประธานรุ่น', async p => { await adm('grp')(p); await p.click('[data-gedit]', { timeout: 3000 }); await p.click('[data-lead$=":1"]', { timeout: 3000 }); }, has('setLeader', c => c.on === true));
  await step(p, 'หลังบ้าน', 'ข้อมูลธุรกิจ: ตรวจธุรกิจ', async p => { await adm('biz')(p); await p.click('#view [data-biz]', { timeout: 3000 }); }, vis('#modal'));
  await step(p, 'หลังบ้าน', 'บรอดแคสต์: เขียนข้อความ', async p => { await adm('bc')(p); await p.click('[data-bcnew="1"]'); await p.fill('[data-bcf=s]', 'ข่าว E2E'); await p.fill('[data-bcf=body]', 'สวัสดี {ชื่อ}'); }, vis('[data-bcsend]'));
  await step(p, 'หลังบ้าน', 'บรอดแคสต์: ส่งทดสอบถึงตัวเอง', p => p.click('[data-bctest]', { timeout: 3000 }), has('bcTest'));
  await step(p, 'หลังบ้าน', 'บรอดแคสต์: ส่งจริง', async p => { await p.click('[data-bcsend]'); await p.click('[data-bcgo]'); }, has('bcSave', c => c.s === 'ข่าว E2E'));
  await step(p, 'หลังบ้าน', 'แคมเปญ: ยืนยันยอดโอน ออกใบเสร็จ', async p => { await adm('cp')(p); await p.click('[data-payid]', { timeout: 3000 }); }, has('payConfirm'));
  await step(p, 'หลังบ้าน', 'แคมเปญ: บันทึก e-Donation', async p => { await adm('cp')(p); await p.click('[data-edon]', { timeout: 3000 }); }, has('eDonation'));
  await step(p, 'หลังบ้าน', 'แคมเปญ: เปิดใบเสร็จ', async p => { await adm('cp')(p); await p.click('[data-doc]', { timeout: 3000 }); }, has('receiptUrl'));
  await step(p, 'หลังบ้าน', 'แคมเปญ: หน้าสปอนเซอร์', async p => { await adm('cp')(p); await p.click('[data-cp="1"]'); }, async () => true);
  await step(p, 'หลังบ้าน', 'แคมเปญ: สร้างแคมเปญใหม่', async p => { await adm('cp')(p); await p.click('[data-cpnew="1"]'); await p.fill('[name=n]', 'แคมเปญ E2E'); await p.click('#cpform .btn.pri'); }, has('cpSave', c => c.n === 'แคมเปญ E2E'));
  await step(p, 'หลังบ้าน', 'นำเข้ารายชื่อ CSV (แปลงเป็นแฮช)', async p => { await adm('io')(p); await p.setInputFiles('#xf', { name: 'roster.csv', mimeType: 'text/csv', buffer: Buffer.from('รหัส,รุ่น\n6431234523,29\n6431234623,29\n6431234723,29\n') }); await p.waitForTimeout(800); }, has('importRoster', c => c.rows?.length === 3 && c.rows.every(r => /^[0-9a-f]{64}$/.test(r.hash)) && !JSON.stringify(c).includes('6431234523')));
  await step(p, 'หลังบ้าน', 'ส่งออกรายชื่อ CSV', async p => { await adm('io')(p); const [d] = await Promise.all([p.waitForEvent('download', { timeout: 4000 }), p.click('[data-exp=mem]')]); p.dl = d.suggestedFilename(); }, async p => (has('export')() === true && !!p.dl) || 'ไม่ได้ไฟล์');
  await step(p, 'หลังบ้าน', 'สิทธิ์ผู้ดูแล', adm('role'), txt('สิทธิ์ผู้ดูแล'));
  await p.context().close();

  // ===== 4) มือถือ =====
  p = await mk({ width: 390, height: 844 }, true);
  await step(p, 'มือถือ', 'หน้าแรก', go('home'), vis('#tabbar'));
  await step(p, 'มือถือ', 'แท็บแก้ไขโปรไฟล์ไม่ซ้อนกัน', async p => { await go('edit')(p); await p.click('[data-etab=biz]'); }, async p => (await p.evaluate(() => { const b = [...document.querySelectorAll('.tabs button')]; return b.every((x, i) => !i || x.getBoundingClientRect().left >= b[i - 1].getBoundingClientRect().right - 1); })) || 'แท็บซ้อนกัน');
  await step(p, 'มือถือ', 'ตัวกรองทำเนียบ', async p => { await go('directory')(p); await p.click('[data-fsheet]', { timeout: 3000 }); }, vis('#modal'));
  await step(p, 'มือถือ', 'หลังบ้านบนมือถือ', go('admin'), txt('ภาพรวม'));
  await step(p, 'มือถือ', 'PDPA: ลบบัญชีแล้วออกจากระบบ', async p => { await go('privacy')(p); await p.click('[data-delme]'); await p.fill('#delc', 'ลบบัญชี'); await p.click('[data-delgo]'); await p.waitForSelector('#orgc', { timeout: 4000 }); }, has('deleteMe', c => c.confirm === 'ลบบัญชี'));
  await p.context().close();
  await br.close();
  fs.writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 1));
  console.log(`\n${results.filter(r => r.ok).length}/${results.length} ผ่าน`);
})();
