// สร้าง snapshot จำลองจากตัวสร้างข้อมูลของต้นแบบ เพื่อให้หน้าจริงแสดงข้อมูลชุดเดียวกับต้นแบบ แล้วเทียบภาพได้ตรง ๆ
const fs = require('fs');
const src = fs.readFileSync('/home/user/codera-web/alumni/app/index.html', 'utf8');
const a = src.indexOf('const FN=['), b = src.indexOf('const ADMIN=true;');
const c = src.indexOf("const CP=[{n:"), d = src.indexOf('const newDraft=');
const code = src.slice(a, b) + src.slice(c, d) + ';return {M,ME,BIZ,CO,CP,PAY,SPON,BCS};';
const P = new Function(code)();
const { M, ME, BIZ, CO, CP, PAY, SPON, BCS } = P;
const cs = (m, f) => m.id === ME.id || m.vis[f] === 'pub' || (m.vis[f] === 'cls' && m.cls === ME.cls);
const UNI = ['จุฬาลงกรณ์มหาวิทยาลัย', 'มหาวิทยาลัยเชียงใหม่', 'มหาวิทยาลัยธรรมศาสตร์', 'มหาวิทยาลัยขอนแก่น'];
const members = M.map(m => {
  let pj = CO[(m.id + 3) % CO.length]; if (pj[0] === m.co || pj[0] === 'ธุรกิจส่วนตัว') pj = CO[(m.id + 5) % CO.length];
  const mine = m.id === ME.id, ct = {};
  if (cs(m, 'line')) ct.line = '@' + (m.name.split(' ')[0].length > 3 ? 'nat' : 'alum') + m.id + 'x';
  if (cs(m, 'email')) ct.email = 'member' + m.id + '@example.com';
  if (cs(m, 'phone')) ct.phone = '08x-xxx-' + String(1000 + m.id * 37).slice(-4);
  return { id: m.id, uid: 'm' + m.id, user: 'u' + m.id, name: m.name, fn: m.name.split(' ')[0], ln: m.name.split(' ').slice(1).join(' '), nick: mine ? 'นัท' : '', headline: '',
    cls: m.cls, room: m.room, co: m.co, pos: m.pos, ind: m.ind, exp: m.exp, biz: m.biz, city: m.city, st: m.st,
    vis: { ...m.vis, jobs: 'pub', biz: 'pub', listed: true, set: false }, ct,
    about: mine ? 'ทำงานด้านผลิตภัณฑ์ดิจิทัลมา 10 ปี ยินดีคุยเรื่องการเปลี่ยนสายงานมาทำเทคโนโลยี และช่วยน้อง ๆ ที่สนใจงาน Product' : `${m.pos} ที่ ${m.co} ถนัดด้าน${m.exp.join(' และ ')} ยินดีช่วยเพื่อนศิษย์เก่าที่สนใจสายงานนี้`,
    jobs: [{ co: m.co, pos: m.pos, ind: m.ind, from: '2022-01', to: '', cur: true, when: `ม.ค. 2565 – ปัจจุบัน · ${m.city}` }, { co: pj[0], pos: pj[1], ind: '', from: '2016-06', to: '2021-12', cur: false, when: 'มิ.ย. 2559 – ธ.ค. 2564' }],
    edu: [{ inst: UNI[m.id % 4], deg: 'ปริญญาตรี', end: '' }],
    avatar: `/alumni/app/img/avatar-${String(m.id % 12 + 1).padStart(2, '0')}.jpg`, lead: M.find(x => x.cls === m.cls && x.st === 'ok') === m, owner: m.id === 1, donor: false, lineLinked: mine ? false : undefined };
});
const biz = BIZ.map((b, i) => { const o = M.find(m => m.biz === i) || ME;
  return { id: 'b' + i, owner: o.id, name: b[0], cat: b[1], detail: b[2], phone: '02-xxx-' + (1200 + i), web: '', line: '@' + b[0].replace(/\s/g, '').toLowerCase().slice(0, 10), imgs: [1, 2, 3].map(k => `/alumni/app/img/biz-${i}-${k}.jpg`) }; });
const snap = {
  org: { id: 'demo', code: 'DEMO', name: 'Alumni Community', short: 'Alumni Community', school: 'โรงเรียนของสมาคม', level: 'มัธยมปลาย', yearLabel: 'จบปี', yearOffset: 2510, base: 2510,
    gens: [48, 49, 50, 51, 52, 53, 54, 55], rooms: 6, admin: true, owner: true, leads: [], status: 'ACTIVE', idLabel: 'รหัสนักเรียนเดิม', rule: null, otp: false, cpTitle: 'โรงเรียน' },
  members, me: 0, biz,
  news: BCS.filter(b => b.st === 'sent' && b.ch.includes('ในระบบ') && !b.grp && !b.a.length).slice(0, 3).map(b => ({ s: b.s, body: b.body, btn: b.btn || '', link: '' })),
  campaigns: CP.map((c, i) => ({ id: 'c' + i, n: c.n, t: c.t, goal: c.goal, got: c.got, ppl: c.ppl, end: c.end, d: '', img: c.img || 'cover-1', open: c.end !== 'ปิดแล้ว' })),
  broadcasts: BCS.map((b, i) => ({ id: 'bc' + i, s: b.s, body: b.body, btn: b.btn || '', link: '', ch: b.ch, a: b.a, room: b.room || '', grp: b.grp || '', st: b.st, n: b.n, ok: b.ok, open: b.open, at: b.at || '', mine: false })),
  payments: PAY.map((p, i) => ({ id: 'p' + i, cp: 0, who: p[0] < 0 ? 'บริษัท บ้านดีพร็อพเพอร์ตี้ จำกัด' : M[p[0] + 10].name, type: p[1], amt: p[2], method: p[3], st: p[4], slip: '', doc: p[5] || 'DN-2570-0' + (149 + i), ed: p[6] })),
  sponsors: SPON.map((s, i) => ({ id: 's' + i, cp: 1, name: s[0], tier: s[1], amt: s[2], st: s[3], doc: s[4], wht: s[5], ben: s[6].map(Boolean) })),
  stats: { consent: 1284, total: M.length * 10, line: 836, mail: true, mailSent: 4120, mailQuota: 50000, sentMonth: BCS.filter(b => b.st === 'sent').length, docs: PAY.filter(p => p[4] === 'ok').length + 142, promptpayPct: 81, complete: 64 },
  roles: [{ m: 1, role: 'OWNER' }, { m: 2, role: 'DATA_ADMIN' }, { m: 4, role: 'FINANCE' }, { m: 3, role: 'UNIT_ADMIN', gen: M[3].cls }],
  promptpay: '', bank: '', taxStatus: 'หน่วยรับบริจาคในระบบ e-Donation · ไม่ได้จด VAT · ตั้งค่าโดยผู้ดูแลการเงิน',
};
{ const mb = snap.members[snap.me].biz; if (mb >= 0) { snap.biz[mb].ownerRole = 'ผู้ก่อตั้ง & CEO'; snap.biz[mb].team = [{ id: 't1', m: 1, role: 'CTO', st: 'ok' }, { id: 't2', m: 2, role: 'หุ้นส่วน', st: 'wait' }]; } }
fs.writeFileSync(__dirname + '/mock-snapshot.json', JSON.stringify(snap));
console.log('members', members.length, 'biz', biz.length, 'news', snap.news.length);
