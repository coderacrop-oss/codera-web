// ทดสอบการทำงาน: สมัคร -> รอตรวจ -> เข้าใช้ -> บันทึกโปรไฟล์/ธุรกิจ/ความเป็นส่วนตัว -> ผู้ดูแลอนุมัติ/บรอดแคสต์/แคมเปญ/ยืนยันยอด
const { chromium } = require('playwright');
const fs = require('fs');
const FULL = JSON.parse(fs.readFileSync(__dirname + '/mock-snapshot.json', 'utf8'));
const calls = [];
let phase = 'new';
const snap = () => {
  if (phase === 'new') return { org: { ...FULL.org, status: null, admin: false, owner: false, base: 2535, yearOffset: 2535, yearLabel: 'เข้าปี', rooms: 0, idLabel: 'รหัสนิสิต', rule: { level: '3', faculty: '23' } }, members: [], me: -1, biz: [], news: [], campaigns: [] };
  if (phase === 'pending') { const m = { ...FULL.members[0], st: 'wait' }; return { org: { ...FULL.org, status: 'PENDING', admin: false, owner: false }, members: [m], me: 0, biz: [], news: [], campaigns: [] }; }
  return FULL;
};
(async () => {
  const br = await chromium.launch();
  const ctx = await br.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.route(/fonts\.|cdn\.jsdelivr/, r => r.abort());
  await ctx.addInitScript(() => { window.ALUMNI_TEST = 1; });
  await ctx.route(/functions\/v1\/alumni/, r => {
    const b = JSON.parse(r.request().postData()); calls.push(b.action + (b.action === 'join' ? ':' + b.method + ':' + b.sid : ''));
    let body = { ok: true };
    if (b.action === 'snapshot') body = snap();
    if (b.action === 'join') { phase = 'pending'; body = { status: 'PENDING' }; }
    if (b.action === 'bcSave') body = { ok: true, status: 'sent', n: 120 };
    if (b.action === 'payConfirm') body = { ok: true, number: 'DN-2569-0001' };
    if (b.action === 'newCode') body = { code: 'CS52-AB12' };
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
  });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const ok = (c, m) => console.log(c ? 'PASS' : 'FAIL', m);
  await p.goto('http://localhost:8765/alumni/?org=CSCU#home'); await p.waitForTimeout(400);
  ok(await p.isVisible('#rf'), 'ผู้ใช้ใหม่เห็นฟอร์มสมัคร');
  await p.fill('#rfn', 'ทดสอบ'); await p.fill('#rln', 'ระบบ');
  await p.selectOption('#rgen', '29'); await p.fill('#rsid', '6431234523'); await p.waitForTimeout(100);
  ok((await p.$$eval('#sidchk li.ok', l => l.length)) === 4, 'เช็กรหัสนิสิตผ่านครบ 4 ข้อ');
  await p.check('#rf input[type=checkbox]'); await p.click('#rf button[type=submit]'); await p.waitForTimeout(400);
  ok(calls.includes('join:sid:6431234523'), 'ส่งคำขอสมัครด้วยรหัสนิสิต');
  ok((await p.textContent('#view')).includes('ส่งคำขอแล้ว'), 'หน้ารอตรวจ');
  phase = 'active'; await p.click('[data-reload]'); await p.waitForTimeout(400);
  ok((await p.textContent('#view')).includes('สวัสดี'), 'อนุมัติแล้วเข้าหน้าแรกได้');
  await p.goto('http://localhost:8765/alumni/?org=CSCU#edit'); await p.waitForTimeout(400);
  await p.fill('[name=about]', 'แนะนำตัวใหม่'); await p.click('#ef .btn.pri'); await p.waitForTimeout(300);
  ok(calls.includes('profile'), 'บันทึกข้อมูลส่วนตัว');
  await p.click('[data-etab=biz]'); await p.fill('[name=name]', 'ร้านทดสอบ'); await p.click('#ef .btn.pri'); await p.waitForTimeout(300);
  ok(calls.includes('bizSave'), 'บันทึกธุรกิจ');
  await p.click('[data-etab=pv]'); await p.click('#ef .btn.pri'); await p.waitForTimeout(300);
  ok(calls.includes('vis'), 'บันทึกความเป็นส่วนตัว');
  await p.click('[data-etab=edu]'); await p.click('#ef .btn.pri'); await p.waitForTimeout(300);
  ok(calls.includes('edu'), 'บันทึกการศึกษา');
  await p.goto('http://localhost:8765/alumni/?org=CSCU#admin'); await p.waitForTimeout(400);
  await p.click('.side [data-adm=mem]'); await p.click('[data-st$=":ok"]'); await p.waitForTimeout(300);
  ok(calls.includes('decide'), 'อนุมัติคำขอสมาชิก');
  await p.click('[data-invite]'); await p.click('[data-newcode]'); await p.waitForTimeout(300);
  ok((await p.textContent('#ivout')).includes('CS52-AB12'), 'สร้างรหัสเชิญ');
  await p.click('#modal [data-close]');
  await p.click('.side [data-adm=bc]'); await p.click('[data-bcnew="1"]'); await p.fill('[data-bcf=s]', 'หัวข้อ'); await p.fill('[data-bcf=body]', 'ข้อความ'); await p.click('[data-bcsend]'); await p.click('[data-bcgo]'); await p.waitForTimeout(400);
  ok(calls.includes('bcSave'), 'ส่งบรอดแคสต์');
  await p.click('.side [data-adm=cp]'); await p.click('[data-payid]'); await p.waitForTimeout(300);
  ok(calls.includes('payConfirm'), 'ยืนยันยอดบริจาค ออกใบเสร็จ');
  await p.click('[data-cpnew="1"]'); await p.fill('[name=n]', 'แคมเปญทดสอบ'); await p.click('#cpform .btn.pri'); await p.waitForTimeout(300);
  ok(calls.includes('cpSave'), 'สร้างแคมเปญ');
  await p.goto('http://localhost:8765/alumni/?org=CSCU#home'); await p.waitForTimeout(400);
  await p.click('[data-donate]'); await p.fill('[name=taxId]', '1100100234567'); await p.click('#donf .btn.pri'); await p.waitForTimeout(300);
  ok(calls.includes('pledge'), 'สมาชิกแจ้งโอนบริจาค');
  ok(!errs.length, 'ไม่มี error ในหน้า ' + errs.join(' | '));
  await br.close();
})();
