// แค็ปหน้าต้นแบบ (/alumni/app/) กับหน้าจริง (/alumni/ ใช้ API จำลองที่คืนข้อมูลชุดเดียวกัน) ทุกหน้า 2 ขนาดจอ
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = __dirname + '/shots';
fs.mkdirSync(OUT, { recursive: true });
const SNAP = fs.readFileSync(__dirname + '/mock-snapshot.json', 'utf8');
const UMD = fs.readFileSync(__dirname + '/../node_modules/@supabase/supabase-js/dist/umd/supabase.js', 'utf8');
const BASE = 'http://localhost:8765';
const only = process.argv[2] ? new RegExp(process.argv[2]) : null;
const click = s => async p => { await p.click(s); await p.waitForTimeout(150); };
const adm = k => [click(`.side [data-adm=${k}]`)];
const SCREENS = [
  ['login', 'login', []],
  ['home', 'home', []],
  ['directory', 'directory', []],
  ['dir-filter', 'directory', [async p => { await p.evaluate(() => { const b = [...document.querySelectorAll('[data-fc]')].find(x => x.offsetParent && x.dataset.fc === 'cls:52'); if (b) b.click(); }); }]],
  ['profile-me', 'profile', []],
  ['profile-other', 'directory', [click('.rlist [data-prof] .b, .rlist a[data-prof]')]],
  ['edit-me', 'edit', []],
  ['edit-edu', 'edit', [click('[data-etab=edu]')]],
  ['edit-work', 'edit', [click('[data-etab=work]')]],
  ['edit-biz', 'edit', [click('[data-etab=biz]')]],
  ['edit-ct', 'edit', [click('[data-etab=ct]')]],
  ['privacy', 'privacy', []],
  ['business', 'business', []],
  ['groups-chart', 'groups', [click('[data-gv=chart]')]],
  ['groups-list', 'groups', [click('[data-gv=list]')]],
  ['admin-ov', 'admin', adm('ov')],
  ['admin-mem', 'admin', adm('mem')],
  ['admin-grp', 'admin', adm('grp')],
  ['admin-biz', 'admin', adm('biz')],
  ['admin-bc', 'admin', adm('bc')],
  ['admin-bc-new', 'admin', [...adm('bc'), click('[data-bcnew="1"]')]],
  ['admin-cp', 'admin', adm('cp')],
  ['admin-cp-sponsor', 'admin', [...adm('cp'), click('[data-cp="1"]')]],
  ['admin-cp-new', 'admin', [...adm('cp'), click('[data-cpnew="1"]')]],
  ['admin-io', 'admin', adm('io')],
  ['admin-role', 'admin', adm('role')],
];
const SIZES = [['desk', { width: 1280, height: 900 }], ['mob', { width: 390, height: 844 }]];
(async () => {
  const br = await chromium.launch();
  for (const [sz, vp] of SIZES) {
    for (const kind of ['proto', 'real']) {
      const ctx = await br.newContext({ viewport: vp, deviceScaleFactor: 1, reducedMotion: 'reduce' });
      await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
      await ctx.route(/cdn\.jsdelivr\.net/, r => r.fulfill({ status: 200, contentType: 'text/javascript', body: UMD }));
      await ctx.route(/functions\/v1\/alumni/, r => r.fulfill({ status: 200, contentType: 'application/json', body: SNAP }));
      if (kind === 'real') await ctx.addInitScript(() => { if (location.hash !== '#login') window.ALUMNI_TEST = 1; });
      const page = await ctx.newPage();
      const errs = []; page.on('pageerror', e => errs.push(e.message));
      for (const [name, hash, steps] of SCREENS) {
        if (only && !only.test(name)) continue;
        const url = kind === 'proto' ? `${BASE}/alumni/app/#${hash}` : `${BASE}/alumni/?org=DEMO#${hash}`;
        await page.goto('about:blank');
        await page.goto(url);
        await page.waitForTimeout(250);
        if (kind === 'real') await page.waitForFunction(() => !document.querySelector('.loadv'), null, { timeout: 5000 }).catch(() => {});
        for (const s of steps) await s(page).catch(e => errs.push(name + ': ' + e.message.split('\n')[0]));
        await page.addStyleTag({ content: '*{animation:none!important;transition:none!important;caret-color:transparent!important}.toast{display:none!important}' });
        await page.evaluate(() => document.activeElement && document.activeElement.blur && document.activeElement.blur());
        await page.waitForTimeout(150);
        await page.screenshot({ path: `${OUT}/${sz}-${name}-${kind}.png`, fullPage: true });
      }
      if (errs.length) console.log(kind, sz, 'errors:', errs.slice(0, 5));
      await ctx.close();
    }
  }
  await br.close();
})();
