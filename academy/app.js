(function () {
  const S = window.academyStore, $ = (s, r = document) => r.querySelector(s), main = $('#main');
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LINE = 'https://line.me/R/ti/p/@codera.th';

  /* บทเรียน ชื่อ ผลที่ได้ และคำถามก่อนรับไฟล์ */
  const LESSONS = [
    { id: '0', t: 'เตรียมเครื่องและข้อมูลสินค้า', kim: 'ต่อ Claude กับ Google Drive แล้วตอบข้อมูลกล้วยตากทีละข้อ', get: 'เครื่องพร้อมใช้ ข้อมูลร้าน 10 ช่อง และรูปสินค้า 3 มุม', use: 'แนบได้ทุกแชท ไม่ต้องเล่าใหม่',
      clip: ['ต่อ Claude กับ Google Drive, Chrome และ Gemini แล้วทดสอบทีละอย่าง', 'ตอบข้อมูลกล้วยตาก ถ่ายรูป 3 มุม แล้วเทียบคำตอบของ Claude ก่อนและหลัง'],
      todo: ['ให้ Claude พาเตรียมเครื่องด้วยไฟล์ในบทนี้', 'ตอบข้อมูลร้าน 10 ช่อง ข้อไหนไม่รู้ให้เขียนว่ายังไม่รู้', 'ถ่ายสินค้าจริง หน้าตรง มุมเฉียง และใกล้จนเห็นผิว'],
      ask: 'ข้อมูลข้อไหนทำให้ Claude ตอบเรื่องร้านคุณได้ตรงขึ้น เพราะอะไร', files: ['setup-session.md'], unlock: ['unlock-0.md'] },
    { id: '1', t: 'หาจุดที่ต่าง และสไตล์ที่ใช่', kim: 'ดูกล้วยตาก 12 รายการ แล้วพบว่ายังไม่มีใครทำให้เห็นความหนึบ', get: 'จุดขาย 1 ประโยค และสไตล์ภาพของร้าน 1 แบบ', use: 'ใช้เป็นหลักตอนเขียนทุกโพสต์',
      clip: ['เลือกลูกค้าคนแรก ดูคู่แข่ง จดคำที่ทุกคนพูดซ้ำ แล้วหาช่องว่าง', 'แกะภาพที่ชอบ เก็บวิธีคิดมาใช้ โดยไม่ลอกหน้าตา'],
      todo: ['ดูสินค้าแบบเดียวกัน 5 ราย และของที่ลูกค้าใช้แทน 2 อย่าง', 'เติมประโยค ลูกค้าอยากได้อะไร เราทำได้เพราะอะไร', 'คัดภาพที่ชอบ 15 ภาพ เขียนเหตุผลภาพละไม่เกิน 2 ข้อ'],
      ask: 'ถ้าใส่ชื่อคู่แข่งแทนชื่อร้านคุณ ประโยคนี้ยังใช้ได้ไหม เพราะอะไร', files: ['new-brand.md', 'look-and-fix.md'], unlock: ['unlock-1.md'] },
    { id: '2', t: 'ทำแบรนด์บุ๊คและฉลาก', kim: 'เลือกสี ตัวอักษร และตัวการ์ตูน แล้วเอาไปทำซองจริงทั้งหน้าและหลัง', get: 'สไลด์แบรนด์บุ๊ค ไฟล์สีและฟอนต์ และฉลากถ้ายังไม่มี', use: 'ใครทำต่อก็ได้สีเดียวกัน',
      clip: ['เลือกคำประจำ โลโก้ สี และฟอนต์ แล้วเก็บเป็นไฟล์แบรนด์', 'ทำสไลด์แบรนด์บุ๊คและฉลากหน้าหลัง เว้นช่องที่ยังไม่มีข้อมูล'],
      todo: ['บอกสีหลัก และสีนั้นมาจากอะไรในร้าน', 'ลอง 2 ชุดสี กับ 2 ฟอนต์', 'เลือกจุดเด่น 1 อย่างที่จะเห็นทุกโพสต์'],
      ask: 'ถ้าปิดโลโก้ อะไร 2 อย่างที่ยังบอกว่าเป็นร้านคุณ', files: ['label.md'], unlock: ['unlock-2.md', 'brand-book.md'] },
    { id: '3', t: 'ทำภาพแรก แล้วแก้ทีละเรื่อง', kim: 'แก้ภาพ 8 รอบให้ดูทุกคำสั่ง รอบไหนแย่ลงก็ย้อนกลับ', get: 'ภาพ 4 ภาพสำหรับเปิดเพจ และวิธีสั่งแก้ที่ใช้ซ้ำได้', use: 'สินค้าใหม่ก็ใช้วิธีเดิมได้',
      clip: ['คิดภาพ 10 ช่อง แล้วทำใน Gemini พร้อมแนบรูปสินค้า', 'ดู 8 ภาพที่แก้ทีละเรื่อง ตั้งแต่กล้วยการ์ตูนจนเห็นกล้วยออกจากซอง แล้วแก้แบรนด์บุ๊คให้ตรง'],
      todo: ['ดู 8 ภาพตัวอย่าง ลองทายก่อนว่าควรแก้อะไร', 'เติม 10 ช่อง แล้วทำภาพแรกของร้านคุณ', 'แก้รอบละ 1 เรื่อง ทำให้ครบ 3 ภาพ แล้วถ่ายสินค้าจริงอีก 1 ภาพ'],
      ask: 'ภาพแรกกับภาพสุดท้ายต่างกันตรงไหน และรอบไหนที่คุณย้อนกลับ', files: ['improve-step-by-step.md', 'improve-steps.jpg'], unlock: ['unlock-3.md'] },
    { id: '4', t: 'ทำ 4 โพสต์เปิดเพจ', kim: 'ทำสินค้าเดียวเป็น 7 โพสต์ แต่ละใบเล่าคนละเรื่อง', get: '4 โพสต์เปิดเพจ แนะนำตัว สินค้าหลัก ของจริง และราคากับวิธีซื้อ', use: 'เปลี่ยนสินค้า แล้วทำชุดใหม่ได้',
      clip: ['พาดหัวเดียวกัน วาง 3 แบบ แล้วแก้แบบที่อ่านยาก', 'ทำ 4 โพสต์เปิดเพจจากสินค้าเดียว ให้แต่ละใบเล่าคนละเรื่อง'],
      todo: ['ร่างในกระดาษ 2 แบบ', 'ย่อภาพให้เท่าในมือถือ แล้วเทียบกัน', 'ทำให้ครบ 4 โพสต์ แนะนำตัว สินค้าหลัก ของจริง และราคากับวิธีซื้อ'],
      ask: 'ตาไปที่ไหนก่อน ที่สอง และที่สาม แล้วคำไหนบอกว่าคุยกับใคร', files: [], unlock: ['unlock-4.md'] },
    { id: '5', t: 'วางแผนทั้งเดือนในคอนโซล', kim: 'วาง 24 โพสต์ใน 8 สัปดาห์ เริ่มจากโพสต์เปิดตัว 6 ใบ', get: 'อีก 2 โพสต์ให้ครบสัปดาห์แรก แผนรายโพสต์พร้อมแคปชัน และคอนโซลของร้านคุณ', use: 'เดือนหน้าใช้ไฟล์เดิมวางแผนต่อ',
      clip: ['แนบสินค้ากับแบรนด์บุ๊ค ให้ Claude วางแผนและใส่ในคอนโซล', 'ทำอีก 2 โพสต์ให้ครบสัปดาห์แรก แล้วแก้คำชวนและช่องทางติดต่อให้ชัด'],
      todo: ['คิดเอง 3 โพสต์ก่อนใช้ AI', 'บอกจำนวนโพสต์ต่อเดือนที่ทำไหวจริง', 'ตรวจพาดหัว คำชวน และช่องทางติดต่อทุกโพสต์'],
      ask: 'หยิบโพสต์ที่ชอบ 1 อัน เปลี่ยนคำตอบข้อไหนจะได้โพสต์ใหม่ที่ยังเป็นร้านคุณ', files: [], unlock: ['unlock-5.md', 'product-plan.md', 'work-console.html'] },
    { id: '6', t: 'เปิดเพจ ลงโพสต์แรก และรวมงาน', kim: 'ตรวจเพจ IG และ LINE ให้พร้อม ตั้งเวลาโพสต์ แล้วเปิด Codera Wrap', get: 'โพสต์แรกที่ตั้งเวลาแล้ว งานครบใน Drive และใบประกาศ', use: 'มีรายการตรวจก่อนลงทุกครั้ง',
      clip: ['ตรวจเพจ IG และ LINE แล้วทำรูปโปรไฟล์ ปก และริชเมนู', 'ให้ Claude กรอกแคปชัน เราใส่ภาพเอง เปิดป้าย AI แล้วค่อยอนุมัติ', 'รวมงานเข้า Drive รับใบประกาศ และดู Codera Wrap'],
      todo: ['ตรวจเพจ IG และ LINE ว่าพร้อมไหม', 'ลองกรอก 1 โพสต์ เปิดป้าย AI แล้วตรวจก่อนอนุมัติ', 'ทักร้านจากอีกเครื่อง ดูว่ามีคนตอบ'],
      ask: 'Claude ต้องหยุดรอคุณตรงไหน และก่อนอนุมัติต้องตรวจอะไร', files: ['page-check.md'], unlock: ['unlock-6.md', 'finish-course.md', 'thank-you.html'] }
  ];
  const FILE = {
    'setup-session.md': 'เตรียมเครื่องก่อนเรียน', 'new-brand.md': 'เริ่มแบรนด์ใหม่จากสินค้า', 'label.md': 'ทำฉลากหน้าและหลัง', 'improve-steps.jpg': 'ภาพตัวอย่างการแก้ 8 รอบ', 'work-console.html': 'คอนโซลทำงานของร้าน', 'thank-you.html': 'สไลด์ขอบคุณและใบประกาศ', 'look-and-fix.md': 'ภาพนี้ไม่ชอบเพราะอะไร', 'improve-step-by-step.md': 'ปรับภาพทีละขั้น',
    'brand-book.md': 'ทำสไลด์แบรนด์บุ๊ค', 'product-plan.md': 'แผนโพสต์ทั้งเดือน', 'page-check.md': 'ตรวจหน้าร้านออนไลน์', 'finish-course.md': 'รวมงานและใบประกาศ'
  };
  /* ไอคอนของเครื่องมือ วาดจากสิ่งที่แต่ละตัวทำให้ร้าน: สีพื้น กับรูป */
  const G = '#9bd137', K = '#141414', B = '#a3d3fc', R = '#e0a6b5', P = '#d12a72', W = '#fff';
  const ICON = {
    'setup-session.md': [B, `<rect x="20" y="24" width="56" height="38" rx="6" fill="${K}"/><rect x="26" y="30" width="44" height="26" rx="2" fill="${W}"/><path d="M12 66h72l-5 9H17z" fill="${K}"/><path d="M39 43l7 7 13-14" fill="none" stroke="${P}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`],
    'new-brand.md': [G, `<circle cx="42" cy="42" r="24" fill="${W}" stroke="${K}" stroke-width="7"/><path d="M60 60l18 18" stroke="${K}" stroke-width="11" stroke-linecap="round"/><path d="M42 28l4.200 9.800L56 42l-9.800 4.200L42 56l-4.200-9.800L28 42l9.800-4.200z" fill="${P}"/>`],
    'label.md': [R, `<path d="M26 17h44l-3 9v53q0 4-4 4H33q-4 0-4-4V26z" fill="${W}"/><path d="M26 17h44l-3 9H29z" fill="${K}"/><rect x="29" y="38" width="38" height="28" fill="${P}"/><path d="M37 48h22M37 57h14" stroke="${W}" stroke-width="5" stroke-linecap="round"/>`],
    'brand-book.md': [K, `<path d="M48 29q-13-9-32-6v46q19-3 32 6z" fill="${W}"/><path d="M48 29q13-9 32-6v46q-19-3-32 6z" fill="#e9e9e3"/><circle cx="32" cy="40" r="7" fill="${P}"/><circle cx="32" cy="57" r="7" fill="${B}"/><circle cx="64" cy="40" r="7" fill="${G}"/><circle cx="64" cy="57" r="7" fill="${R}"/>`],
    'look-and-fix.md': [P, `<rect x="17" y="19" width="50" height="58" rx="6" fill="${W}"/><circle cx="32" cy="35" r="6" fill="${G}"/><path d="M23 69l15-20 10 12 6-7 9 15z" fill="${K}"/><path d="M56 49h26q5 0 5 5v14q0 5-5 5H72l-9 9v-9h-7q-5 0-5-5V54q0-5 5-5z" fill="${K}"/><path d="M61 61h16" stroke="${W}" stroke-width="5" stroke-linecap="round"/>`],
    'improve-step-by-step.md': [B, `<rect x="15" y="58" width="19" height="22" rx="4" fill="${W}"/><rect x="38.500" y="44" width="19" height="36" rx="4" fill="${W}"/><rect x="62" y="28" width="19" height="52" rx="4" fill="${P}"/><path d="M18 43L46 21M46 21H32M46 21v13" fill="none" stroke="${K}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`],
    'improve-steps.jpg': [K, `<rect x="14" y="26" width="30" height="44" rx="5" fill="${B}"/><rect x="52" y="26" width="30" height="44" rx="5" fill="${G}"/><path d="M22 41l14 14M36 41L22 55" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M59 48l6 7 11-14" fill="none" stroke="${K}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`],
    'product-plan.md': [R, `<rect x="17" y="22" width="62" height="57" rx="8" fill="${W}"/><path d="M17 38v-8q0-8 8-8h46q8 0 8 8v8z" fill="${K}"/><path d="M33 15v13M63 15v13" stroke="${K}" stroke-width="7" stroke-linecap="round"/>${[[25, 45, P], [42, 45, B], [59, 45, G], [25, 61, G], [42, 61, P], [59, 61, '#e9e9e3']].map(([x, y, c]) => `<rect x="${x}" y="${y}" width="12" height="12" rx="3" fill="${c}"/>`).join('')}`],
    'work-console.html': [K, `<rect x="14" y="21" width="68" height="54" rx="8" fill="${W}"/><circle cx="34" cy="48" r="13" fill="none" stroke="#e9e9e3" stroke-width="7"/><path d="M34 35a13 13 0 1 1-12.400 17" fill="none" stroke="${G}" stroke-width="7" stroke-linecap="round"/><path d="M56 38h17M56 49h17M56 60h10" stroke="${B}" stroke-width="6" stroke-linecap="round"/><path d="M56 38h9" stroke="${P}" stroke-width="6" stroke-linecap="round"/>`],
    'page-check.md': [G, `<path d="M20 42h56v32q0 4-4 4H24q-4 0-4-4z" fill="${W}"/><path d="M22 19h52l8 21q0 8-8.500 8T65 40q0 8-8.500 8T48 40q0 8-8.500 8T31 40q0 8-8.500 8T14 40z" fill="${K}"/><path d="M36 63l9 9 17-18" fill="none" stroke="${P}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`],
    'finish-course.md': [B, `<path d="M14 30q0-6 6-6h18l7 8h31q6 0 6 6v34q0 6-6 6H20q-6 0-6-6z" fill="${K}"/><path d="M14 42h68v30q0 6-6 6H20q-6 0-6-6z" fill="${W}"/><circle cx="48" cy="60" r="11" fill="${G}"/><path d="M43 60l4 4 7-8" fill="none" stroke="${K}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`],
    'thank-you.html': [P, `<rect x="13" y="22" width="70" height="48" rx="6" fill="${W}"/><path d="M24 36h30M24 47h20" stroke="${K}" stroke-width="6" stroke-linecap="round"/><path d="M56 60l-3 22 11-6 11 6-3-22z" fill="${K}"/><circle cx="64" cy="54" r="13" fill="${G}"/><circle cx="64" cy="54" r="5" fill="${W}"/>`]
  };
  /* ผู้ช่วยประจำบท: หน้าเดียวกัน ถือของคนละชิ้น */
  const HELP = [[B, `<path d="M61 70h22v11H61z" fill="${W}"/><path d="M57 81h30" stroke="${W}" stroke-width="5" stroke-linecap="round"/>`], [G, `<circle cx="70" cy="70" r="9" fill="${W}" stroke="${P}" stroke-width="5"/><path d="M77 77l7 7" stroke="${P}" stroke-width="6" stroke-linecap="round"/>`], [R, `<circle cx="66" cy="78" r="8" fill="${P}"/><circle cx="80" cy="78" r="8" fill="${B}"/><circle cx="73" cy="66" r="8" fill="${G}"/>`],
    [B, `<path d="M62 84l3-11 15-15 8 8-15 15z" fill="${P}"/>`], [G, `<rect x="60" y="58" width="24" height="28" rx="4" fill="${P}"/><path d="M66 67h12M66 75h8" stroke="${W}" stroke-width="4" stroke-linecap="round"/>`], [R, `<rect x="58" y="60" width="27" height="25" rx="4" fill="${W}"/><path d="M58 68h27v-4q0-4-4-4H62q-4 0-4 4z" fill="${P}"/>`], [B, `<path d="M58 72l28-13-6 28-8-9z" fill="${P}"/>`]];
  const HELPN = ['เตรียมร้าน', 'หาจุดต่าง', 'ทำแบรนด์', 'แก้ภาพ', 'ทำโพสต์', 'วางแผน', 'เปิดเพจ'];
  const icon = f => {
    const h = /^unlock-(\d)/.exec(f), [c, d] = h ? HELP[h[1]] : ICON[f] || ICON['look-and-fix.md'];
    return `<svg class="ic" viewBox="0 0 96 96" aria-hidden="true"><rect width="96" height="96" rx="23" fill="${c}"/>${h ? `<path d="M28 19h40q12 0 12 12v24q0 12-12 12H46L31 80V67h-3q-12 0-12-12V31q0-12 12-12z" fill="${K}"/><circle cx="37" cy="41" r="5" fill="${W}"/><circle cx="59" cy="41" r="5" fill="${W}"/><path d="M41 52q7 6 14 0" fill="none" stroke="${W}" stroke-width="4" stroke-linecap="round"/>` : ''}${d}</svg>`;
  };
  /* ชื่อสั้น สิ่งที่ใส่ สิ่งที่ได้ และภาพผลงานตัวอย่าง */
  const TOOL = {
    'setup-session.md': ['เตรียมเครื่อง', 'Claude Pro และ Google AI Pro', 'เครื่องที่ต่อ Drive และ Chrome แล้ว', 'l0'],
    'new-brand.md': ['เริ่มแบรนด์', 'สินค้า 1 ชิ้น', 'จุดขายและสไตล์ภาพของร้าน', 'l1'],
    'label.md': ['ทำฉลาก', 'ข้อมูลสินค้า', 'ฉลากหน้าและหลัง', 'gb5'],
    'brand-book.md': ['แบรนด์บุ๊ค', 'สี ตัวอักษร และภาพที่เลือก', 'สไลด์แบรนด์บุ๊ค', 'gb1'],
    'look-and-fix.md': ['ตรวจภาพ', 'ภาพที่ยังไม่ถูกใจ', 'เหตุผล และคำสั่งแก้', ''],
    'improve-step-by-step.md': ['ปรับภาพ', 'ภาพแรกของร้าน', 'ภาพที่ดีขึ้นทีละเรื่อง', 'l3'],
    'improve-steps.jpg': ['ฝึกแก้ภาพ', 'เวลาดูภาพ 8 รอบ', 'รู้ว่าภาพพลาดตรงไหน', 'l3'],
    'product-plan.md': ['แผนทั้งเดือน', 'สินค้าและแบรนด์บุ๊ค', 'แผนรายโพสต์พร้อมแคปชัน', 'gp2'],
    'work-console.html': ['คอนโซลร้าน', 'แผนทั้งเดือน', 'หน้าเดียวที่เห็นงานทุกชิ้น', 'gp1'],
    'page-check.md': ['ตรวจหน้าร้าน', 'เพจ IG และ LINE ของร้าน', 'รายการที่ต้องแก้ก่อนเปิดเพจ', ''],
    'finish-course.md': ['รวมงาน', 'งานทั้งหมดที่ทำ', 'งานครบใน Google Drive', 'l6'],
    'thank-you.html': ['ใบประกาศ', 'ชื่อคุณและชื่อร้าน', 'ใบประกาศและสไลด์ขอบคุณ', 'gc1']
  };
  HELPN.forEach((n, i) => { TOOL[`unlock-${i}.md`] = [n, 'คำตอบของคุณในบทนี้', 'Claude ช่วยทำต่อ', 'l' + i]; });
  const SYS = [['ทำแบรนด์', ['setup-session.md', 'new-brand.md', 'label.md', 'brand-book.md']], ['ทำภาพและแผน', ['look-and-fix.md', 'improve-steps.jpg', 'improve-step-by-step.md', 'product-plan.md']], ['เปิดเพจและเก็บงาน', ['work-console.html', 'page-check.md', 'finish-course.md', 'thank-you.html']], ['ผู้ช่วยประจำบท', HELPN.map((_, i) => `unlock-${i}.md`)]];
  const NTOOL = SYS.reduce((n, g) => n + g[1].length, 0);
  const sysGrid = () => `<div class="gh"><h2>ระบบทำงานของร้านคุณ</h2><button data-act="gclose" aria-label="ปิด">✕</button></div><div class="sys" tabindex="0"><p class="sl">แถม ${NTOOL} เครื่องมือและสกิล ให้ Claude ของคุณเก่งขึ้น</p>${SYS.map(([n, a]) => `<section><h3>${n}</h3><div>${a.map(f => `<button type="button" data-tool="${f}">${icon(f)}<span>${TOOL[f][0]}</span></button>`).join('')}</div></section>`).join('')}</div>`;
  const sysOne = f => {
    const [n, a, b, i] = TOOL[f], l = LESSONS.find(x => [...x.files, ...x.unlock].includes(f));
    return `<div class="gh"><button class="bk" data-gal="files">‹ ทั้งหมด</button><button data-act="gclose" aria-label="ปิด">✕</button></div><div class="one" tabindex="0"><div class="oh">${icon(f)}<div><h2>${n}</h2><p>${l.id === '0' ? 'ใช้ก่อนเริ่มเรียน' : 'ใช้ใน' + no(l)}</p></div></div>
      <div class="io"><p><small>คุณใส่</small>${a}</p><i aria-hidden="true"></i><p class="o"><small>คุณได้</small>${b}</p></div>${i ? `<figure><img src="${i}.jpg" alt="ตัวอย่างผลงานจาก${n}"><figcaption>ตัวอย่างจากกล้วยนอนแดด แบรนด์สมมติ</figcaption></figure>` : ''}<p class="how">${/html$/.test(f) ? 'เป็นหน้าเว็บ เปิดใช้ได้เลย และให้ Claude เติมข้อมูลร้านให้' : /jpg$/.test(f) ? 'เป็นภาพ เปิดดูแล้วลองทายก่อนอ่านเฉลย' : 'ใส่เข้า Claude ครั้งเดียว แล้วตอบทีละข้อ'}</p></div>`;
  };
  const fileName = f => FILE[f] || 'ผู้ช่วยของ' + (f === 'unlock-0.md' ? 'ช่วงเตรียมร้าน' : 'บทที่ ' + f[7]);
  const no = l => l.id === '0' ? 'ก่อนเริ่ม' : 'บทที่ ' + l.id;
  const FOLLOW = { self: 'ทำได้เอง', stuck: 'ทำได้ แต่มีจุดที่ติด', cannot: 'ยังทำไม่ได้' };
  /* แบรนด์ที่ใช้เทียบก่อนและหลัง */
  const WALL = [['k1', 'h4', 'p1', 'k2', 'h2'], ['h3', 'p5', 'k3', 't1', 'k4'], ['p3', 'k5', 'h6', 'p7', 'h1']];
  const BRANDS = [
    { n: 'กล้วยนอนแดด', k: 'banana', c: '#0a5bff', b: 'ไม่รู้ว่าขายอะไร', a: 'เห็นซอง เห็นราคา' },
    { n: 'กร้วม', k: 'krum', c: '#c4170c', b: 'เป็นของร้านไหนก็ได้', a: 'เห็นแล้วรู้ว่าเป็นกร้วม' },
    { n: 'หาย', k: 'haai', c: '#0b57c4', b: 'มีแค่ขวดเปล่า', a: 'รู้ทันทีว่าใช้ทำอะไร' }
  ];
  /* กองภาพจอแรกบนมือถือ: ภาพ กับสีพื้นที่ทำให้ภาพเด่น */
  const DECK = [['k1', '#ffc629', 'กร้วม'], ['p1', '#ff7a14', 'กล้วยนอนแดด'], ['h3', '#a3d3fc', 'หาย'], ['p5', '#0a5bff', 'กล้วยนอนแดด'], ['k5', '#ffd9c2', 'กร้วม']];
  let brand = 0, top = 0, cut = 50, held = 0;
  const deal = d => { const e = $('.deck'); if (!e) return; top = (top + d + DECK.length) % DECK.length; e.style.setProperty('--d', DECK[top][1]);
    [...e.children].forEach((c, i) => { c.dataset.p = (i - top + DECK.length) % DECK.length; }); };
  setInterval(() => { if (!document.hidden && Date.now() > held && !matchMedia('(prefers-reduced-motion:reduce)').matches) deal(1); }, 2600);
  const compare = () => { const x = BRANDS[brand]; return `<div class="duel" style="--c:${x.c}"><figure class="b"><figcaption><b>ก่อน</b><span>${x.b}</span></figcaption><img src="b-${x.k}.jpg" width="900" height="1125" alt="ภาพแรกของ${x.n}"></figure>
      <figure class="a"><img src="a-${x.k}.jpg" width="900" height="1125" alt="ภาพของ${x.n}หลังใช้เครื่องมือในคอร์ส"><figcaption><b>หลัง</b><span>${x.a}</span></figcaption></figure></div>`; };

  let view = '', data = {}, open = null;
  /* ภาพตามขั้น: วัดตำแหน่งเอง เพราะ rootMargin ของ IntersectionObserver ใช้ไม่ได้เมื่อหน้าอยู่ใน iframe ข้ามโดเมน */
  let tick = 0;
  const watch = () => { cancelAnimationFrame(tick); tick = requestAnimationFrame(() => {
    const L = [...document.querySelectorAll('.path li')], bar = $('#bar'), form = $('#join'), hero = $('.hero');
    if (bar) bar.classList.toggle('on', !!hero && hero.getBoundingClientRect().bottom < 0 && form.getBoundingClientRect().top > innerHeight);
    if (!L.length) return;
    if (matchMedia('(max-width:860px)').matches) {
      const w = L[0].parentNode, n = w.scrollLeft + w.clientWidth > w.scrollWidth - 8 ? L.length - 1 : Math.round(w.scrollLeft / (L[1].offsetLeft - L[0].offsetLeft));
      document.querySelectorAll('[data-hop]').forEach((x, i) => x.toggleAttribute('aria-current', i === n)); return;
    }
    const box = $('.view').getBoundingClientRect(), mid = box.height ? box.top + box.height / 2 : innerHeight / 2;
    const far = L.map(x => { const r = x.getBoundingClientRect(); return Math.abs((r.top + r.bottom) / 2 - mid); }), n = far.indexOf(Math.min(...far));
    [L, [...document.querySelectorAll('.view img')]].forEach(g => g.forEach((x, i) => x.classList.toggle('on', i === n)));
  }); };
  document.addEventListener('scroll', watch, { passive: true, capture: true }); window.addEventListener('resize', watch);
  const go = h => { if (location.hash === '#' + h) render(); else location.hash = h; };
  const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2800); };
  const field = (id, label, o = {}) => `<div class="fld"><label for="${id}">${label}${o.opt ? ' <small>ไม่บังคับ</small>' : ''}</label>${o.hint ? `<p class="hint" id="${id}-h">${o.hint}</p>` : ''}${o.area
    ? `<textarea id="${id}" name="${id}" rows="${o.area}" maxlength="${o.max || 1000}" ${o.opt ? '' : 'required'} ${o.hint ? `aria-describedby="${id}-h"` : ''}>${esc(o.val)}</textarea>`
    : `<input id="${id}" name="${id}" type="${o.type || 'text'}" maxlength="${o.max || 200}" ${o.opt ? '' : 'required'} value="${esc(o.val)}" ${o.attr || ''} ${o.ac ? `autocomplete="${o.ac}"` : ''} ${o.hint ? `aria-describedby="${id}-h"` : ''}>`}</div>`;
  const radios = (name, label, opts, val, cls = '') => `<fieldset class="fld"><legend>${label}</legend><div class="opts ${cls}">${opts.map(([v, t], i) =>
    `<label class="opt" for="${name}-${i}"><input type="radio" id="${name}-${i}" name="${name}" value="${esc(v)}" ${String(val) === String(v) ? 'checked' : ''} required><span>${t}</span></label>`).join('')}</div></fieldset>`;
  const checkbox = (id, t, req, on) => `<label class="ck" for="${id}"><input type="checkbox" id="${id}" name="${id}" ${req ? 'required' : ''} ${on ? 'checked' : ''}><span>${t}</span></label>`;

  /* ร่างที่พิมพ์ค้าง เก็บในเครื่องนี้จนกว่าจะส่ง */
  const DK = 'academy-draft-';
  const draft = { get(k) { try { return JSON.parse(sessionStorage.getItem(DK + k)) || {}; } catch (e) { return {}; } }, set(k, v) { try { sessionStorage.setItem(DK + k, JSON.stringify(v)); } catch (e) { /* ไม่เป็นไร */ } }, del(k) { try { sessionStorage.removeItem(DK + k); } catch (e) { /* ไม่เป็นไร */ } } };
  const vals = f => { const o = {}; [...f.elements].forEach(e => { if (!e.name) return; if (e.type === 'checkbox') o[e.name] = e.checked; else if (e.type === 'radio') { if (e.checked) o[e.name] = e.value; } else o[e.name] = e.value.trim(); }); return o; };
  const fill = f => { const d = draft.get(f.dataset.form); Object.entries(d).forEach(([k, v]) => { [...f.elements].filter(e => e.name === k).forEach(e => { if (e.type === 'checkbox') e.checked = v; else if (e.type === 'radio') e.checked = e.value === v; else e.value = v; }); }); };

  /* ---------- หน้าขายและฟอร์มสมัคร ---------- */
  const TH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const thDate = d => { const [y, m, x] = d.split('-').map(Number); return `${x} ${TH[m - 1]} ${y + 543}`; };
  const baht = n => Number(n).toLocaleString('en-US') + ' บาท';
  const SENT = 'academy-sent';
  const sent = { get() { try { return JSON.parse(localStorage.getItem(SENT)); } catch (e) { return null; } }, set(v) { try { v ? localStorage.setItem(SENT, JSON.stringify(v)) : localStorage.removeItem(SENT); } catch (e) { /* ไม่เป็นไร */ } } };
  /* ราคาที่จ่ายตอนนี้: ช่วงเปิดตัวก่อน แล้วค่อยราคาเต็ม */
  const nextPrice = o => o.promo_price ? `หลังจากนั้น ${baht(o.promo_price)}${o.promo_until ? ' ถึง ' + thDate(o.promo_until) : ''} แล้วปรับเป็น ${baht(o.full_price)}` : `ราคาเต็ม ${baht(o.full_price)}`;
  const until = o => o.free_until ? `ถึง ${thDate(o.free_until)} หรือจนกว่าจะเต็ม` : 'จนกว่าจะเต็ม';

  const PAIN = [
    ['ภาพสวย', 'แต่เหมือนร้านอื่น', 'same', ['ร้าน ก', 'ร้าน ข', 'ร้านเรา'].map(t => `<span><img src="q-same.jpg" alt="" width="400" height="500" loading="lazy"><b>${t}</b></span>`).join('')],
    ['เจนใหม่ทุกครั้ง', 'สีเปลี่ยนทุกครั้ง', 'hue', '<img src="q-hue.jpg" alt="" width="420" height="420" loading="lazy">'.repeat(4)],
    ['มีรูปสินค้า', 'แต่คิดคำไม่ออก', 'word', '<img src="q-pack.jpg" alt="" width="560" height="560" loading="lazy"><i>พาดหัว<u></u></i>'],
    ['ถึงวันลง', 'เพิ่งนั่งคิดโพสต์', 'cal', Array.from({ length: 12 }, (_, i) => i === 6 ? '<b>วันนี้</b>' : `<span class="${i < 6 ? 'past' : ''}">${i + 9}</span>`).join('')]];
  const TURN = [['สั่งแล้วรอลุ้น', 'บอก AI ได้ว่าอยากได้ภาพแบบไหน'], ['ไม่ชอบก็เจนใหม่', 'รู้ว่าพลาดตรงไหน แก้ทีละจุด'], ['สีและฟอนต์เปลี่ยนทุกโพสต์', 'ทุกโพสต์เป็นร้านเดียวกัน'], ['คิดโพสต์วันต่อวัน', 'มีแผนครบทั้งเดือน']];
  const HAVE = [['l2', 'แบรนด์บุ๊ค', 'big', 'book'], ['six', '6 โพสต์เปิดเพจ', '', 'six'], ['l5', 'แผนทั้งเดือน', '', 'plan'], ['cert', 'ใบประกาศ', '', 'cert']];
  /* ของข้างในแต่ละการ์ด: ภาพ กับคำอธิบายสั้น */
  const SETCAP = ['ภาพแรกทำให้อยากปัด', 'เห็นเนื้อกล้วยใกล้ ๆ', 'ตัวละครเล่นกับพาดหัว', 'เล่าให้เห็นตอนที่ได้กิน', 'ตอบคนที่กลัวกินไม่หมด', 'ภาพสุดท้ายบอกวิธีสั่ง'];
  const GAL = {
    book: ['แบรนด์บุ๊ค', [['gb1', 'ตัวละครและภาพของแบรนด์'], ['gb2', 'ชื่อแบรนด์'], ['gb3', 'สีที่ใช้ได้'], ['gb4', 'หน้าตาสินค้า'], ['gb5', 'ฉลากด้านหลัง']]],
    six: ['6 โพสต์เปิดเพจ', [['six1', '1 แนะนำตัว'], ['six2', '2 เรื่องที่ลูกค้าเจอ'], ['six3', '3 สินค้าหลัก'], ['set1', '4 ตอบเรื่องที่ลังเล', 'set'], ['six5', '5 ให้เห็นของจริง'], ['six6', '6 ราคาและวิธีซื้อ']]],
    set: ['โพสต์ชุด ปัดดู 6 ภาพ', SETCAP.map((t, i) => ['set' + (i + 1), t])],
    plan: ['แผนโพสต์ทั้งเดือน', [['gp1', 'เปิดมาเห็นว่าเหลืองานอะไร'], ['gp2', 'แผนรายสัปดาห์'], ['gp3', 'เปิดแต่ละโพสต์ มีภาพและแคปชัน']]],
    cert: ['ใบประกาศ', [['gc1', 'ใบประกาศชื่อคุณ']]]
  };
  const gal = (k, n = 0) => {
    const d = $('#gal'), files = k === 'files', [t, L] = files ? ['', []] : GAL[k];
    d.className = files ? 'list' : ''; d.innerHTML = files ? sysGrid() : `<div class="gh"><h2>${t}</h2><button data-act="gclose" aria-label="ปิด">✕</button></div>` + (`<div class="gt" tabindex="0" role="group" aria-label="${t} ปัดดูได้">${L.map(([i, c, s]) => `<figure><img src="${i}.jpg" alt="${c}"><figcaption>${c}${s ? ` <button data-gal="${s}">ดูทั้งชุด 6 ภาพ</button>` : ''}</figcaption></figure>`).join('')}</div>
        <div class="gn"><button data-gstep="-1" aria-label="ภาพก่อนหน้า">ก่อนหน้า</button><span aria-live="polite"></span><button data-gstep="1" aria-label="ภาพถัดไป">ถัดไป</button></div>`);
    if (!d.open) { d.showModal(); document.documentElement.style.overflow = 'hidden'; }
    start(n);
  };
  const start = n => { const w = $('#gal .gt'); if (w) { w.scrollLeft = n * w.clientWidth; w.onscroll = gpos; gpos(); }
  };
  /* Codera Wrap: เปิดได้หลังเรียนครบ 7 ช่วง ใช้ข้อมูลที่ผู้เรียนกรอกเอง */
  const finished = r => LESSONS.every(l => ((r.progress || {})[l.id] || {}).follow);
  const wrapCard = r => finished(r) ? `<button type="button" class="wcard" data-act="wrap"><span><b>${esc(r.student.name)} เรียนจบแล้ว</b>เปิดดู Codera Wrap ของคุณ</span></button>` : '';
  const wrap = () => {
    const r = data.room; if (!r || !finished(r)) return;
    const st = r.student, P = r.progress, hard = LESSONS.filter(l => P[l.id].follow !== 'self'), say = (P['1'].answer || '').trim(), cutTo = (t, n) => t.length > n ? t.slice(0, n) + '…' : t;
    const S5 = [
      ['#9bd137', '#14200a', `<p>${esc(st.name)}</p><b class="big">7</b><h3>ช่วง คุณเรียนครบแล้ว</h3>`],
      ['#a3d3fc', '#141414', `<p>คุณเริ่มจากสินค้าชิ้นนี้</p><h3 class="xl">${esc(cutTo(st.sells || st.shop || 'สินค้าของคุณ', 60))}</h3>`],
      ['#d12a72', '#fff', `<p>ตอนบทที่ 1 คุณเขียนไว้ว่า</p><h3>${esc(cutTo(say, 150))}</h3>`],
      ['#e0a6b5', '#141414', hard.length ? `<b class="big">${hard.length}</b><h3>บทที่คุณติด แต่คุณก็ไปต่อจนจบ</h3><p>${hard.map(no).join(', ')}</p>` : '<h3 class="xl">คุณทำได้เองทุกบท</h3>'],
      ['#141414', '#fff', '<p>โพสต์ต่อไป</p><h3 class="xl">คุณทำเองได้แล้ว</h3><button class="btn green" data-act="copyshare">คัดลอกข้อความไปอวด</button>']];
    const d = $('#gal'); d.className = 'wr'; d.innerHTML = `<div class="gh"><h2>Codera Wrap</h2><button data-act="gclose" aria-label="ปิด">✕</button></div><div class="gt" tabindex="0" role="group" aria-label="Codera Wrap ปัดดูได้">${S5.map(([b, c, h]) => `<figure style="background:${b};color:${c}">${h}</figure>`).join('')}</div>
      <div class="gn"><button data-gstep="-1" aria-label="หน้าก่อนหน้า">ก่อนหน้า</button><span aria-live="polite"></span><button data-gstep="1" aria-label="หน้าถัดไป">ถัดไป</button></div>`;
    if (!d.open) { d.showModal(); document.documentElement.style.overflow = 'hidden'; } start(0);
    S.openWrap().catch(() => 0);
  };
  const gpos = () => { const w = $('#gal .gt'); if (!w) return; const n = Math.round(w.scrollLeft / w.clientWidth), m = w.children.length, b = document.querySelectorAll('#gal [data-gstep]');
    $('#gal .gn span').textContent = `${n + 1} จาก ${m}`; b[0].disabled = !n; b[1].disabled = n === m - 1; };
  const SHORT = ['ข้อมูลร้านครบ 1 ไฟล์', 'จุดขาย 1 ประโยค', 'ไฟล์สี ฟอนต์ และฉลาก', 'ภาพ 4 ภาพ พร้อมใส่ข้อความ', 'แนะนำตัว สินค้า ของจริง และราคา', 'แผนโพสต์พร้อมแคปชัน', 'โพสต์แรกที่ตั้งเวลาแล้ว'];

  function home() {
    const o = data.offer || {}, free = o.plan !== 'paid' && o.plan !== 'promo', st = data.room && data.room.student, cta = st ? ['learn', 'เข้าห้องเรียน'] : ['join', free ? 'สมัครเรียนฟรี' : 'สมัครเรียน'];
    const promo = o.plan === 'promo', price = o.full_price ? baht(promo ? o.promo_price : o.full_price) : '', once = promo ? `จ่ายครั้งเดียว ${o.promo_until ? 'ถึง ' + thDate(o.promo_until) + ' ' : ''}จากนั้น ${baht(o.full_price)}` : 'จ่ายครั้งเดียว';
    return `<section class="hero"><div class="wrap">
      <div class="copy"><h1><span>เรียนทำภาพ AI</span> <span>ให้เป็น<em>แบรนด์คุณ</em></span></h1>
        ${free ? `<p class="deal"><b>เรียนฟรี</b><span>${until(o)}</span></p>` : `<p class="deal"><b>${price}</b><span>${once}</span></p>`}
        <a class="btn green lg" href="#${cta[0]}">${cta[1]}</a>${free ? `<p class="seat"><span>รับ ${o.total || 10} คน</span><span>${nextPrice(o)}</span></p>` : ''}</div></div>
      <button class="deck" type="button" data-act="deal" style="--d:${DECK[top][1]}" aria-label="ดูภาพถัดไป">${DECK.map(([i, , n], k) => `<img src="${i}.jpg" alt="ภาพโพสต์ของ${n}" data-p="${(k - top + DECK.length) % DECK.length}" width="520" height="650">`).join('')}</button>
      <div class="wall" role="img" aria-label="ภาพโพสต์ของกร้วม หาย กล้วยนอนแดด และ Twin Orange Juice">${WALL.map(c => `<div>${[...c, ...c].map(i => `<img src="${i}.jpg" alt="" width="520" height="650">`).join('')}</div>`).join('')}</div></section>
    <section class="cmp" id="compare"><div class="wrap"><h2>สินค้าเดิม <em>ภาพใหม่</em></h2><div id="cmp">${compare()}</div>
      <div class="slide" id="slide" style="--x:${cut}%"><img id="s-a" src="a-${BRANDS[brand].k}.jpg" alt="ภาพหลังแก้" width="900" height="1125"><img id="s-b" src="b-${BRANDS[brand].k}.jpg" alt="ภาพก่อนแก้" width="900" height="1125"><span class="l">ก่อน</span><span class="r">หลัง</span><i></i><input type="range" min="4" max="96" value="${cut}" aria-label="เลื่อนเทียบภาพก่อนและหลัง"></div>
      <div class="under"><div class="tabs" role="group" aria-label="เลือกแบรนด์">${BRANDS.map((x, i) => `<button data-brand="${i}" aria-pressed="${i === brand}"><img src="a-${x.k}.jpg" alt="" width="44" height="55">${x.n}</button>`).join('')}</div>
      <p class="fine">ตัวอย่างโดยทีม Codera ภาพมี AI ช่วยสร้าง กล้วยนอนแดดและกร้วมเป็นแบรนด์สมมติ</p></div></div></section>
    <section id="fit" class="fit"><div class="wrap"><h2>ทำโพสต์เอง <em>เจอแบบนี้ไหม</em></h2><ul class="pain">${PAIN.map(([a, b, k, h]) => `<li><div class="px ${k}" aria-hidden="true">${h}</div><p><span>${a}</span> <span>${b}</span></p></li>`).join('')}</ul></div></section>
    <section class="turn"><div class="wrap"><h2>เรียนจบแล้ว <em>เปลี่ยนแบบนี้</em></h2><div class="tb"><div class="th" aria-hidden="true"><span>ก่อนเรียน</span><span>หลังเรียน</span></div>${TURN.map(([a, b]) => `<div class="tr"><p><span class="vh">ก่อนเรียน </span>${a}</p><p><span class="vh">หลังเรียน </span>${b}</p></div>`).join('')}</div></div></section>
    <section id="lessons"><div class="wrap"><div class="lh"><h2><span>ทำตามทีละขั้น</span> <span><em>ได้งานทุกบท</em></span></h2></div>
      <div class="steps"><div class="view" aria-hidden="true">${LESSONS.map((l, i) => `<img src="l${l.id}.jpg" alt="" class="${i ? '' : 'on'}" width="1120" height="840">`).join('')}</div>
      <div class="hop" role="group" aria-label="เลือกบท">${LESSONS.map((l, i) => `<button type="button" data-hop="${i}" aria-label="${no(l)}" ${i ? '' : 'aria-current="true"'}>${i || 'เริ่ม'}</button>`).join('')}</div>
      <ol class="path" tabindex="-1">${LESSONS.map((l, i) => `<li class="${i ? '' : 'on'}"><img src="l${l.id}.jpg" alt="" width="1120" height="840" loading="lazy"><p class="n">${no(l)}</p><h3>${l.t}</h3><p class="g">ได้ ${SHORT[i]}</p><p class="u">${l.use}</p></li>`).join('')}</ol></div></div></section>
    <section id="get" class="soft"><div class="wrap"><h2><span>เรียนจบ ได้ชุดนี้</span> <span><em>ของแบรนด์คุณ</em></span></h2><p class="ex">ภาพตัวอย่างจากกล้วยนอนแดด แบรนด์สมมติ</p><div class="have">${HAVE.map(([i, a, c, g]) => `<button type="button" class="it ${c}" data-gal="${g}"><img src="${i}.jpg" alt="" width="1120" height="840" loading="lazy"><span>${a}</span></button>`).join('')}
      <button type="button" class="kit" data-gal="files"><span class="mi" aria-hidden="true">${['new-brand.md', 'brand-book.md', 'improve-step-by-step.md', 'product-plan.md', 'work-console.html', 'page-check.md', 'unlock-1.md', 'thank-you.html'].map(icon).join('')}</span><span>ระบบทำงาน ${NTOOL} เครื่องมือ</span></button>
      <div class="sw"><div class="swt" tabindex="0" role="group" aria-label="โพสต์ชุด 6 ภาพ ปัดดูได้">${SETCAP.map((t, i) => `<button type="button" data-gal="set" data-n="${i}" aria-label="เปิดภาพที่ ${i + 1} ${t}"><img src="set${i + 1}.jpg" alt="" width="800" height="1000" loading="lazy"></button>`).join('')}</div><p><b>โพสต์ชุด</b> ปัดดูต่อกัน 6 ภาพ</p></div></div></div></section>
    <section class="prep"><div class="wrap"><h2>ก่อนเรียน มีแค่ 3 อย่าง</h2><ul class="need"><li><b>สินค้า 1 ชิ้น</b>ยังไม่มีโลโก้ก็เริ่มได้</li><li><b>คอมที่มี Chrome</b>มือถือดูคลิปได้</li><li><b>Claude Pro และ Google AI Pro</b>แพ็กนี้ขึ้นไป จ่ายเอง ไม่รวมในคอร์ส</li></ul></div></section>
    <section class="buy" id="price"><div class="wrap two"><div class="tag">${free ? `<h2>เรียนฟรี</h2><p class="big">${until(o)}</p><p class="full">${nextPrice(o)}</p>` : `<h2>${price}</h2><p class="big">${once}</p>`}
        <ul class="inc"><li>คลิปสอน 7 ช่วง</li><li>${NTOOL} เครื่องมือและสกิล ให้ Claude ของคุณเก่งขึ้น</li><li>ติดตรงไหน ถามทาง LINE</li></ul></div>
      <div class="card" id="join">${form(o, free, st)}</div></div></section>
    <section><div class="wrap two"><h2>ถามบ่อย</h2><div class="faq">
      <details><summary>สมัครแล้วเริ่มเรียนยังไง</summary><p>ทีมติดต่อกลับเพื่อยืนยัน${free ? '' : 'และแจ้งวิธีชำระ'} แล้วคุณเข้าเรียนด้วย Google</p></details>
      <details><summary>มีค่าอะไรเพิ่มไหม</summary><p>มีค่าแพ็กที่จ่ายกับเจ้าของโปรแกรมเอง ${PLAN.map(x => x.join(' ')).join(' และ ')} แบบฟรีไม่พอสำหรับทำงานในคอร์สนี้</p></details>
      <details><summary>ภาพจะเหมือน Codera ไหม</summary><p>ไม่เหมือน คุณใช้สี สินค้า และคำพูดของร้านตัวเอง</p></details>
      <details><summary>มีสอนทำวิดีโอไหม</summary><p>ไม่มี คอร์สนี้สอนเฉพาะภาพ</p></details>
      <details><summary>เรียนแล้วขายดีขึ้นแน่ไหม</summary><p>เรารับประกันยอดขายไม่ได้ แต่คุณจะทำภาพและแผนโพสต์เองได้</p></details></div></div></section>
    ${st ? '' : `<div id="bar"><p>${free ? `<b>เรียนฟรี</b>${o.free_until ? 'ถึง ' + thDate(o.free_until) : 'จนกว่าจะเต็ม'}` : `<b>${price}</b>จ่ายครั้งเดียว`}</p><a class="btn green" href="#join">${free ? 'สมัคร' : 'สมัครเรียน'}</a></div>`}`;
  }

  /* ---------- ฟอร์มสมัคร ไม่ต้องล็อกอิน ทีมยืนยันก่อนจึงเข้าเรียนได้ ---------- */
  /* แพ็กที่ผู้เรียนต้องมีเอง ราคาจาก claude.com/pricing และ gemini.google/th/subscriptions เช็ก 25 ธ.ค. 2569 */
  const PLAN = [['Claude Pro', '20 ดอลลาร์ต่อเดือน'], ['Google AI Pro', '750 บาทต่อเดือน']];
  const planNote = () => `<div class="pnote"><b>ต้องมี 2 แพ็กนี้เอง ไม่รวมในคอร์ส</b><ul>${PLAN.map(([n, p]) => `<li>${n}<span>${p}</span></li>`).join('')}</ul><small>หรือแพ็กที่สูงกว่า จ่ายกับเจ้าของโปรแกรมโดยตรง ราคา ณ 25 ธ.ค. 2569</small></div>`;
  function form(o, free, st) {
    if (st) return statusBox(st);
    const s = sent.get();
    if (s) return `<div class="mid"><img class="bun2" src="bunny-fly.webp" alt=""><h2>ได้รับแล้ว ${esc(s.name)}</h2><p class="sub">ทีมจะติดต่อทาง ${esc(s.contact)} ยืนยันแล้วเข้าเรียนด้วย ${esc(s.email)}</p><a class="btn green wide" href="${LINE}" target="_blank" rel="noopener">ทัก LINE ให้ทีมเห็นเร็วขึ้น</a><button class="link" data-act="again">สมัครให้อีกคน</button></div>`;
    if (o.open === false) return `<div class="mid"><h2>พักรับสมัครชั่วคราว</h2><p class="sub">ทักไว้ก่อนได้ ทีมจะแจ้งเมื่อเปิดอีกครั้ง</p><a class="btn ink" href="${LINE}" target="_blank" rel="noopener">ทัก LINE</a></div>`;
    return `<h2>${free ? 'สมัครเรียนฟรี' : 'สมัครเรียน'}</h2><form data-form="join">
        ${field('name', 'ชื่อที่อยากให้เรียก', { ac: 'nickname', max: 60 })}
        ${field('contact', 'LINE ID หรือเบอร์โทร', { max: 80 })}
        ${field('email', 'อีเมล Google', { type: 'email', ac: 'email', max: 200, hint: 'ใช้อีเมลนี้เข้าเรียน เช่น name@gmail.com' })}
        ${field('sells', 'ขายอะไรอยู่ หรืออยากขายอะไร', { max: 200 })}
        ${field('hope', 'อยากทำอะไรได้หลังเรียนจบ', { opt: 1, area: 2, max: 500 })}
        <div class="hp" aria-hidden="true"><label for="website">เว้นว่างไว้</label><input id="website" name="website" tabindex="-1" autocomplete="off"></div>
        ${planNote()}
        <button class="btn green lg wide">${free ? 'ส่งใบสมัคร' : 'ส่งใบสมัคร แล้วรอทีมแจ้งวิธีชำระ'}</button><p class="msg" id="msg" role="status"></p>
        <details class="pv"><summary>เราใช้ข้อมูลนี้ทำอะไร</summary><p>ใช้ติดต่อ ยืนยันสิทธิ์ และดูแลการเรียน เห็นเฉพาะทีม Codera ขอดู แก้ หรือลบได้ทาง LINE @codera.th ผู้ดูแลข้อมูลคือ บริษัท โคเดรา โซลูชันส์ จำกัด</p></details></form>`;
  }
  const loginBox = why => `<div class="card narrow mid"><h1>เข้าเรียน</h1><p class="sub">${why}</p><button class="btn ink wide" data-act="google">เข้าด้วย Google</button><p class="hint">ยังไม่ได้สมัคร <a href="#join">กรอกฟอร์มสมัคร</a></p><p class="msg" id="msg" role="status"></p></div>`;
  const statusBox = st => st.status === 'confirmed' ? `<div class="mid"><img class="bun2" src="bunny-fly.webp" alt=""><h2>เข้าเรียนได้แล้ว ${esc(st.name)}</h2><a class="btn green lg" href="#learn">เข้าห้องเรียน</a></div>`
    : st.status === 'cancelled' ? `<div class="mid"><h2>ใบสมัครนี้ถูกยกเลิกแล้ว</h2><p class="sub">ถ้าเข้าใจผิด ทัก LINE @codera.th ได้เลย</p><a class="btn ink" href="${LINE}" target="_blank" rel="noopener">ทัก LINE</a></div>`
    : `<div class="mid"><img class="bun2" src="bunny-fly.webp" alt=""><h2>รอทีมยืนยัน</h2><p class="sub">ทีมจะทักไปหาคุณ พอยืนยันแล้ว เปิดหน้านี้ใหม่เข้าเรียนได้เลย</p><p class="hint">ช่องทางที่ให้ไว้ ${esc(st.contact)}</p>${S.demo ? '<button class="btn green lg" data-act="peek">ดูหน้าเรียนตัวอย่าง</button>' : `<a class="btn green lg" href="${LINE}" target="_blank" rel="noopener">ทัก LINE</a>`}</div>`;
  const status = st => `<section class="page"><div class="wrap"><div class="card narrow">${statusBox(st)}</div></div></section>`;

  /* ---------- ห้องเรียน ---------- */
  const guard = () => {
    if (!data.me) return `<section class="page"><div class="wrap">${loginBox('สำหรับคนที่สมัครแล้ว ใช้อีเมล Google ที่กรอกไว้ตอนสมัคร')}</div></section>`;
    const st = data.room && data.room.student;
    if (!st) return `<section class="page"><div class="wrap"><div class="card narrow mid"><h1>ไม่พบการสมัครของอีเมลนี้</h1><p class="sub">${esc(data.me.email)}<br>ถ้าสมัครด้วยอีเมลอื่น ให้เข้าใหม่ด้วยอีเมลนั้น</p><div class="row c"><button class="btn ghost" data-act="google">ใช้บัญชีอื่น</button><a class="btn green" href="#join">สมัครเรียน</a></div></div></div></section>`;
    return st.status === 'confirmed' ? '' : status(st);
  };
  const video = id => /^[\w-]{11}$/.test(id || '') ? `<div class="vid"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="คลิปสอน" allow="fullscreen; encrypted-media" allowfullscreen loading="lazy"></iframe></div>` : '';
  function learn() {
    const g = guard(); if (g) return g;
    const r = data.room, P = r.progress || {}, done = LESSONS.filter(l => P[l.id] && P[l.id].follow).length;
    if (open === null) open = (LESSONS.find(l => !(P[l.id] && P[l.id].follow)) || LESSONS[6]).id;
    const l = LESSONS.find(x => x.id === open), p = P[l.id] || {}, vid = video(r.videos && r.videos[l.id]);
    const files = (a, lock) => a.map(f => `<li>${f in TOOL ? icon(f) : ''}<div><b>${fileName(f)}</b><small>${f}</small></div>${lock ? '<span class="lock">รอคำตอบ</span>' : `<button class="btn ghost sm" data-file="${f}">ดาวน์โหลด</button>`}</li>`).join('');
    return `<section class="page"><div class="wrap room">
      <nav class="side" aria-label="บทเรียน"><p class="hi">${esc(r.student.name)} <span>ทำแล้ว ${done} จาก 7</span></p><div class="bar"><i style="width:${done / 7 * 100}%"></i></div>
        <div class="lst">${LESSONS.map(x => `<button data-les="${x.id}" class="${x.id === l.id ? 'now' : ''} ${P[x.id] && P[x.id].follow ? 'ok' : ''}" ${x.id === l.id ? 'aria-current="true"' : ''}><i></i><span><small>${no(x)}</small>${x.t}</span></button>`).join('')}</div>
        ${wrapCard(r)}<a class="btn ${done === 7 ? 'green' : 'ghost'} wide" href="#feedback">${r.feedback ? 'ดูความเห็นที่ส่งแล้ว' : 'ให้ความเห็นหลังเรียน'}</a></nav>
      <div class="les"><p class="kick">${no(l)}</p><h1>${l.t}</h1><p class="sub">จบบทนี้ได้ ${l.get}</p>
        ${vid || `<div class="vid soon"><img src="l${l.id}.jpg" alt=""><div><b>คลิปบทนี้กำลังถ่าย</b><ul>${l.clip.map(c => `<li>${c}</li>`).join('')}</ul></div></div>`}
        <h2>ลองทำกับร้านคุณ</h2><ol class="todo">${l.todo.map(t => `<li>${t}</li>`).join('')}</ol>
        ${l.files.length ? `<h2>ไฟล์ที่ใช้ในบทนี้</h2><ul class="files">${files(l.files)}</ul>` : ''}
        <h2>เล่าสั้น ๆ แล้วรับไฟล์ผู้ช่วย</h2>
        <form data-form="ans-${l.id}" data-kind="ans">${field('answer', l.ask, { area: 3, val: p.answer, hint: 'ไม่มีคำตอบผิด เขียนตามที่คิดได้เลย' })}<button class="btn ${p.answer ? 'ghost' : 'ink'}">${p.answer ? 'แก้คำตอบ' : 'ส่งคำตอบ'}</button></form>
        <ul class="files">${files(l.unlock, !p.answer)}</ul>
        ${p.answer ? `<h2>บทนี้ทำตามได้ไหม</h2><form data-form="fol-${l.id}" data-kind="fol">${radios('follow', 'เลือกตามจริง', Object.entries(FOLLOW), p.follow)}${field('stuck', 'ติดตรงไหน', { opt: 1, area: 2, val: p.stuck, max: 500 })}<button class="btn green">${p.follow ? 'บันทึกใหม่' : l.id === '6' ? 'จบบทเรียน' : 'บันทึก แล้วไปบทต่อไป'}</button></form>` : ''}
        <p class="fine">ติดนานเกินไป ทัก <a href="${LINE}" target="_blank" rel="noopener">LINE @codera.th</a> บอกชื่อบทที่ติดได้เลย</p></div></div></section>`;
  }

  /* ---------- หลังเรียน ---------- */
  const showName = (d, st) => d.show === 'shop' ? (st.shop || st.name) : d.show === 'name' ? st.name : 'ผู้เรียน';
  const cardHtml = (t, n, free) => `<blockquote class="quote"><p>${esc(t) || 'รีวิวของคุณจะขึ้นตรงนี้'}</p><footer>${esc(n)}${free === false ? '' : '<small>ได้เรียนฟรี</small>'}</footer></blockquote>`;
  const SHARE = 'ภาพนี้เราทำเองกับคอร์สของ Codera Academy\nเริ่มจากสินค้าจริงของร้าน แล้วปรับทีละขั้น';
  const PAY = { yes: 'จ่าย', maybe: 'ยังไม่แน่ใจ', no: 'ไม่จ่าย' };
  // ถามเฉพาะคนที่เรียนฟรี เพื่อดูว่าราคาเต็มเหมาะไหม คำตอบเห็นเฉพาะทีม
  const priceAsk = o => `<div class="ask"><h2>สุดท้าย ขอถามเรื่องราคา</h2><p class="hint">คุณได้เรียนฟรี คำตอบนี้ไม่มีผลกับสิทธิ์ของคุณ และเห็นเฉพาะทีม Codera</p>
          ${radios('pay_full', `ถ้าคอร์สนี้ราคา${o ? ' ' + baht(o.full_price) : 'เต็ม'} คุณจะจ่ายไหม`, Object.entries(PAY), '')}
          ${field('fair_price', 'คุณอยากจ่ายกี่บาท ที่คิดว่าเหมาะกับสิ่งที่ได้จากคอร์ส', { type: 'number', attr: 'min="0" max="100000" step="1" inputmode="numeric"' })}
          ${field('price_why', 'เพราะอะไรถึงคิดว่าราคานี้เหมาะ', { opt: 1, area: 2, max: 500 })}</div>`;
  function feedback() {
    const g = guard(); if (g) return g;
    const r = data.room, st = r.student, f = r.feedback;
    const opt = LESSONS.map(l => [l.id, `${l.id === '0' ? 'เริ่ม' : l.id}. ${l.t}`]);
    if (!f) return `<section class="page"><div class="wrap"><div class="card mid2"><h1>เรียนแล้วเป็นยังไงบ้าง</h1><p class="sub">ตอบตามจริงได้เลย ส่วนแรกเห็นเฉพาะทีม Codera</p>
      <form data-form="fb">
        ${radios('like', 'ชอบคอร์สนี้แค่ไหน', [[1, 'ไม่ชอบ'], [2, 'เฉย ๆ'], [3, 'พอใช้'], [4, 'ชอบ'], [5, 'ชอบมาก']], '', 'five')}
        ${radios('follow', 'ทำตามได้แค่ไหน', [[1, 'ตามไม่ทัน'], [2, 'ได้นิดหน่อย'], [3, 'ได้ครึ่งหนึ่ง'], [4, 'ได้เกือบหมด'], [5, 'ได้ทั้งหมด']], '', 'five')}
        ${radios('best', 'บทไหนช่วยร้านคุณมากที่สุด', opt, '', 'lessons')}
        ${radios('fix', 'บทไหนควรแก้ก่อน', opt, '', 'lessons')}
        ${field('change', 'ถ้าแก้ได้เรื่องเดียว อยากให้แก้อะไร', { area: 3 })}
        ${field('made', 'ได้อะไรกลับไปใช้กับร้านแล้วบ้าง', { opt: 1, area: 2 })}
        <div class="terms"><h2>เล่าให้คนที่กำลังลังเลฟัง</h2>
          ${field('review', 'เขียนด้วยคำของคุณเอง', { area: 3, max: 600, hint: 'ก่อนเรียนติดเรื่องอะไร ตอนนี้ทำอะไรได้ และใครน่าจะเหมาะกับคอร์สนี้' })}
          ${radios('show', 'ให้แสดงชื่อแบบไหน', [['shop', 'ชื่อร้าน'], ['name', 'ชื่อที่เรียก'], ['anon', 'ไม่แสดงชื่อ']], '')}
          ${checkbox('review_ok', 'ให้ Codera นำข้อความนี้ไปลงเพจได้ <small>ไม่บังคับ</small>', false)}<p class="lbl">ถ้าลงเพจ คนจะเห็นแบบนี้</p><div id="pre">${cardHtml('', 'ผู้เรียน', st.plan === 'free')}</div>
          ${field('link', 'ลิงก์โพสต์หรือภาพที่ทำ', { opt: 1, type: 'url', max: 500 })}
          ${checkbox('photo_ok', 'ให้ Codera ใช้ภาพผลงานจากลิงก์นี้ลงเพจด้วย <small>ไม่บังคับ</small>', false)}</div>
        ${st.plan === 'free' ? priceAsk(data.offer) : ''}
        <button class="btn green lg wide">ส่งความเห็น</button><p class="msg" id="msg" role="status"></p></form></div></div></section>`;
    return `<section class="page"><div class="wrap after"><div class="thx"><img class="bun2" src="trio-fly.webp" alt=""><h1>ขอบคุณ ${esc(st.name)}</h1><p class="sub">เราจะอ่านทุกคำ แล้วเอาไปแก้คอร์สรอบถัดไป</p>${wrapCard(r)}</div>
      <div class="grid2"><div class="card"><h2>นัดปรึกษากับทีม Codera</h2>${r.consult ? `<p>ได้รับคำขอแล้ว ทีมจะติดต่อทาง ${esc(st.contact)}</p><p class="hint">เรื่องที่อยากคุย: ${esc(r.consult.topic)}</p>` : `<p class="hint">คุยเรื่องร้านของคุณโดยตรง ไม่มีค่าใช้จ่าย</p><form data-form="con">${field('topic', 'อยากคุยเรื่องอะไร', { area: 3 })}${field('when', 'วันและเวลาที่สะดวก', { hint: 'เช่น วันธรรมดา หลังหกโมงเย็น' })}<button class="btn ink wide">ขอนัดปรึกษา</button></form>`}</div>
        <div class="card"><h2>อวดงานที่ทำเอง</h2><p class="hint">ลงในเพจหรือหน้าของคุณได้เลย ถ้าอยากให้เราเห็น แปะลิงก์ส่งมาทาง LINE</p><pre class="cap">${SHARE}</pre><button class="btn ghost wide" data-act="copyshare">คัดลอกข้อความ</button><p class="hint">ภาพที่ทำหรือแก้ด้วย AI ต้องเปิด "เพิ่มป้าย AI" ก่อนโพสต์บน Facebook และ Instagram</p></div></div>
      <div class="card"><h2>รีวิวของคุณ</h2>${cardHtml(f.review, showName(f, st), st.plan === 'free')}${!st.review_ok ? '<p>เห็นเฉพาะทีม Codera ไม่นำไปลงเพจ</p>' : '<button class="link" data-act="withdraw">ถอนสิทธิ์ใช้รีวิวนี้</button>'}</div></div></section>`;
  }

  /* ---------- ทีม ---------- */
  const median = a => { const x = [...a].sort((p, q) => p - q), m = x.length >> 1; return x.length % 2 ? x[m] : Math.round((x[m - 1] + x[m]) / 2); };
  const priceCard = a => {
    if (!a.length) return '<div class="card"><h2>คนเรียนฟรีคิดว่าราคาเท่าไหร่เหมาะ</h2><p>ยังไม่มีคนตอบ</p></div>';
    const fair = a.map(f => +f.fair_price), n = k => a.filter(f => f.pay_full === k).length, asked = [...new Set(a.map(f => +f.asked_price))];
    return `<div class="card"><h2>คนเรียนฟรีคิดว่าราคาเท่าไหร่เหมาะ</h2>
        <dl class="nums pr"><div><dt>ราคากลางที่คิดว่าเหมาะ</dt><dd>${baht(median(fair))}</dd><p class="wl">ต่ำสุด ${baht(Math.min(...fair))} สูงสุด ${baht(Math.max(...fair))}</p></div>
          <div><dt>${asked.length === 1 ? `จ่ายที่ ${baht(asked[0])}` : 'จ่ายที่ราคาเต็ม'}</dt><dd>${n('yes')}<small> จาก ${a.length} คน</small></dd><p class="wl">ยังไม่แน่ใจ ${n('maybe')} ไม่จ่าย ${n('no')}</p></div></dl>
        <ul class="says">${a.map(f => `<li>${baht(f.fair_price)}${f.price_why ? ` ${esc(f.price_why)}` : ''}<small>${esc(f.name)} ถ้า ${baht(f.asked_price)} ${PAY[f.pay_full]}</small></li>`).join('')}</ul></div>`;
  };
  function team() {
    const T = data.team;
    if (S.mode !== 'demo' && !data.me) return `<section class="page"><div class="wrap">${loginBox('หน้านี้สำหรับทีม Codera')}</div></section>`;
    if (!T) return `<section class="page"><div class="wrap"><div class="card narrow mid"><h1>หน้านี้สำหรับทีม Codera</h1><a class="btn ghost" href="#home">กลับหน้าแรก</a></div></div></section>`;
    const conf = T.students.filter(s => s.status === 'confirmed'), avg = k => T.feedback.length ? (T.feedback.reduce((a, f) => a + +f[k], 0) / T.feedback.length).toFixed(1) : '–';
    const per = LESSONS.map(l => { const x = T.lessons.filter(v => v.lesson === l.id); return { l, n: x.length, c: { self: 0, stuck: 0, cannot: 0, ...x.reduce((a, v) => (a[v.follow] = (a[v.follow] || 0) + 1, a), {}) }, notes: x.filter(v => v.stuck) }; });
    const hard = per.filter(p => p.n > 1).sort((a, b) => (b.c.stuck + 2 * b.c.cannot) / b.n - (a.c.stuck + 2 * a.c.cannot) / a.n)[0];
    const hardN = hard ? hard.c.stuck + hard.c.cannot : 0;
    const ST = { pending: 'รอยืนยัน', free: 'เรียนฟรี', paid: 'ชำระแล้ว', cancelled: 'ยกเลิก' }, wait = T.students.filter(s => s.status === 'pending'), c = data.offer || {};
    return `<section class="page"><div class="wrap"><h1>${wait.length ? `มีคนสมัครรอยืนยัน ${wait.length} คน` : hardN ? `<span>แก้${no(hard.l)} ก่อน</span> <span>มีคนติด ${hardN} จาก ${hard.n} คน</span>` : 'ยังไม่มีคนติด'}</h1>${S.mode === 'demo' ? '<p class="sub">ข้อมูลจำลองทั้งหมด ยกเว้นสิ่งที่คุณเพิ่งกรอกในเครื่องนี้</p>' : ''}
      <div class="card"><h2>รอยืนยัน</h2><p class="hint">คุยกับผู้สมัครก่อน แล้วกดปุ่มที่ตรงกับเขา หลังกดเขาจะเข้าเรียนด้วย Google ได้ทันที</p><div class="studs">${wait.map(s => `<div class="st w"><div><b>${esc(s.name)}</b><small>${esc(s.sells || s.shop)}</small></div><div><small>ติดต่อ</small>${esc(s.contact)}</div><div class="em"><small>อีเมล Google</small>${esc(s.email)} <button class="link" data-mail="${esc(s.id)}">แก้</button></div><div class="acts"><button class="btn green sm" data-ok="${esc(s.id)}" data-plan="free">ให้เรียนฟรี</button><button class="btn ghost sm" data-ok="${esc(s.id)}" data-plan="paid">ชำระแล้ว</button></div></div>`).join('') || '<p>ไม่มีคนรอ</p>'}</div></div>
      <dl class="nums"><div><dt>เรียนฟรี</dt><dd>${conf.filter(s => s.plan === 'free').length}<small> / ${c.total || 10}</small></dd></div><div><dt>ชำระแล้ว</dt><dd>${conf.filter(s => s.plan === 'paid').length}<small> คน</small></dd></div><div><dt>เรียนครบ</dt><dd>${conf.filter(s => +s.done === 7).length}<small> คน</small></dd><p class="wl">เปิด Wrap แล้ว ${conf.filter(s => +s.done === 7 && s.wrap_at).length} คน</p></div><div><dt>ชอบ</dt><dd>${avg('like')}<small> / 5</small></dd></div></dl>
      <div class="card"><h2>แต่ละบททำตามได้ไหม</h2><p class="key"><span class="self">ทำได้เอง</span><span class="stuck">มีจุดติด</span><span class="cannot">ทำไม่ได้</span></p>
        <div class="bars">${per.map(p => `<div class="br"><b>${no(p.l)}<small>${p.l.t}</small></b><div class="sb" role="img" aria-label="ทำได้เอง ${p.c.self} มีจุดติด ${p.c.stuck} ทำไม่ได้ ${p.c.cannot}">${['self', 'stuck', 'cannot'].filter(k => p.c[k]).map(k => `<i class="${k}" style="flex:${p.c[k]}">${p.c[k]}</i>`).join('') || '<em>ยังไม่มีคนตอบ</em>'}</div>${p.notes.length ? `<ul>${p.notes.map(n => `<li>${esc(n.stuck)} <small>${esc(n.name)}</small></li>`).join('')}</ul>` : ''}</div>`).join('')}</div></div>
      <div class="grid2"><div class="card"><h2>อยากให้แก้</h2><ul class="says">${T.feedback.map(f => `<li>${esc(f.change)}<small>${esc(f.name)} อยากให้แก้${no(LESSONS[+f.fix] || LESSONS[0])}</small></li>`).join('') || '<li>ยังไม่มีความเห็น</li>'}</ul></div>
        <div class="card"><h2>ขอนัดปรึกษา</h2><ul class="says">${T.consults.map(c => `<li>${esc(c.topic)}<small>${esc(c.name)} สะดวก ${esc(c.when)} ติดต่อ ${esc(c.contact)}</small></li>`).join('') || '<li>ยังไม่มีคนขอ</li>'}</ul></div></div>
      ${priceCard(T.feedback.filter(f => f.pay_full))}
      <div class="card"><h2>รีวิวที่ลงเพจได้</h2><div class="revs">${T.feedback.filter(f => f.review_ok).map((f, i) => `<div>${cardHtml(f.review, showName(f, f), f.plan === 'free')}<p class="hint">${f.photo_ok ? 'ใช้ภาพผลงานได้' : 'ห้ามใช้ภาพผลงาน'}</p><button class="btn ghost sm" data-copyrev="${i}">คัดลอกไปทำโพสต์</button></div>`).join('') || '<p>ยังไม่มีรีวิว</p>'}</div></div>
      <div class="card"><h2>รายชื่อผู้เรียน</h2><div class="studs">${T.students.map(s => `<div class="st"><div><b>${esc(s.name)}</b><small>${esc(s.sells || s.shop)}</small></div><div><small>ติดต่อ</small>${esc(s.contact)}</div><div><small>เรียนแล้ว</small>${+s.done || 0} จาก 7${s.status !== 'confirmed' || +s.done < 7 ? '' : s.wrap_at ? `<small class="wy">เปิด Wrap แล้ว ${thDate(new Date(+new Date(s.wrap_at) + 7 * 36e5).toISOString().slice(0, 10))}</small>` : '<small class="wn">ยังไม่เปิด Wrap</small>'}</div><div><label for="st-${esc(s.id)}"><small>สถานะ</small></label><select id="st-${esc(s.id)}" data-st="${esc(s.id)}">${Object.entries(ST).map(([k, t]) => `<option value="${k}" ${k === (s.status === 'confirmed' ? s.plan : s.status) ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>`).join('')}</div></div>
      <div class="card"><h2>ราคาและวันปิดรับบนหน้าเว็บ</h2><form data-form="cfg" class="cfg">${field('full_price', 'ราคาเต็ม (บาท)', { type: 'number', val: c.full_price })}${field('promo_price', 'ราคาช่วงเปิดตัว (บาท)', { type: 'number', val: c.promo_price, opt: 1 })}${field('promo_until', 'ราคาเปิดตัวถึงวันที่', { type: 'date', val: c.promo_until, opt: 1 })}${field('total', 'จำนวนที่เรียนฟรี', { type: 'number', val: c.total })}${field('free_until', 'เรียนฟรีถึงวันที่', { type: 'date', val: c.free_until, opt: 1 })}<button class="btn ink">บันทึก</button></form></div></div></section>`;
  }

  /* ---------- วาดหน้า ---------- */
  const VIEWS = { home, learn, feedback, team }, SPOT = ['compare', 'fit', 'lessons', 'get', 'price', 'join'];
  let seq = 0;
  async function render(keep) {
    const h = location.hash.slice(1), v = VIEWS[h] ? h : 'home', n = ++seq, changed = v !== view;
    try {
      const [me, offer] = await Promise.all([S.me(), S.offer().catch(() => null)]);
      const room = me ? await S.room() : null, t = v === 'team' ? await S.team().catch(() => null) : null;
      if (n !== seq) return;
      data = { me, offer, room, team: t };
    } catch (e) { if (n !== seq) return; data = { me: null, offer: null, room: null }; toast('โหลดข้อมูลไม่สำเร็จ ลองเปิดหน้านี้ใหม่'); }
    view = v; main.innerHTML = VIEWS[v](); watch();
    main.querySelectorAll('form[data-form]').forEach(fill); preview();
    document.querySelectorAll('[data-nav]').forEach(a => a.toggleAttribute('aria-current', a.dataset.nav === v));
    const ac = $('#acct'); const joined = data.room && data.room.student; ac.textContent = joined ? 'ห้องเรียน' : 'เข้าเรียน'; $('#nj').hidden = !!joined; $('#out').hidden = !data.me;
    if (SPOT.includes(h)) $('#' + h).scrollIntoView(); else if (changed || !keep) window.scrollTo(0, 0);
    if (S.demo) $('#full').textContent = S.demo.isFull() ? 'กลับเป็นช่วงฟรี' : 'ดูตอนปิดรับฟรี';
  }
  function preview() { const f = $('form[data-form=fb]'); if (!f) return; const d = vals(f); $('#pre').innerHTML = cardHtml(d.review, showName(d, data.room.student), data.room.student.plan === 'free'); }
  const copy = async t => { try { await navigator.clipboard.writeText(t); toast('คัดลอกแล้ว'); } catch (e) { toast('คัดลอกไม่ได้ ลองเลือกข้อความเอง'); } };
  const busy = async (b, fn) => { if (b) b.disabled = true; try { await fn(); } catch (e) { const m = $('#msg'), t = /full/.test(e.message || '') ? 'ที่เรียนฟรีเต็มแล้ว เพิ่มจำนวนที่ด้านล่างก่อน' : /busy/.test(e.message || '') ? 'มีคนสมัครพร้อมกันเยอะ รอสักครู่แล้วลองใหม่' : 'ยังบันทึกไม่ได้ ลองอีกครั้ง หรือทัก LINE @codera.th'; if (m) m.textContent = t; toast(t); } finally { if (b) b.disabled = false; } };

  document.addEventListener('input', e => { const z = e.target.closest('.slide'); if (z) { cut = +e.target.value; z.style.setProperty('--x', cut + '%'); } });
  let sx = null;
  document.addEventListener('touchstart', e => { sx = e.target.closest('.deck') ? e.touches[0].clientX : null; }, { passive: true });
  document.addEventListener('touchend', e => { if (sx === null) return; const d = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(d) > 30) { held = Date.now() + 6000; deal(d < 0 ? 1 : -1); } }, { passive: true });
  document.addEventListener('input', e => { const f = e.target.closest('form[data-form]'); if (f) { draft.set(f.dataset.form, vals(f)); if (f.dataset.form === 'fb') preview(); } });
  document.addEventListener('submit', e => {
    const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
    const d = vals(f), k = f.dataset.form, b = f.querySelector('button:not([type])');
    const blank = [...f.elements].find(x => x.required && x.type !== 'checkbox' && x.type !== 'radio' && !x.value.trim());
    if (blank) { blank.focus(); toast('ช่องนี้ยังว่างอยู่'); return; }
    busy(b, async () => {
      if (k === 'join') { await S.join(d); sent.set({ name: d.name, contact: d.contact, email: d.email }); draft.del(k); await render(true); $('#join').scrollIntoView(); return; }
      if (k === 'cfg') { await S.saveOffer({ full_price: +d.full_price, total: +d.total, free_until: d.free_until || null, promo_price: +d.promo_price || null, promo_until: d.promo_until || null }); draft.del(k); await render(true); toast('หน้าเว็บเปลี่ยนตามแล้ว'); return; }
      if (k === 'fb') await S.sendFeedback(d);
      else if (k === 'con') await S.askConsult(d);
      else if (f.dataset.kind === 'ans') { await S.saveLesson(open, { answer: d.answer }); draft.del(k); await render(true); toast('เปิดไฟล์ผู้ช่วยให้แล้ว'); return; }
      else if (f.dataset.kind === 'fol') { const first = !(data.room.progress[open] || {}).follow; await S.saveLesson(open, { follow: d.follow, stuck: d.stuck }); draft.del(k); if (first && open === '6') return go('feedback'); if (first) open = String(+open + 1); return render(!first); }
      draft.del(k); render();
    });
  });
  document.addEventListener('change', e => { const i = e.target.dataset.st; if (i) busy(null, async () => { await S.setStatus(i, e.target.value); await render(true); toast('เปลี่ยนสถานะแล้ว'); }).then(() => 0); });
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const a = b.dataset.act;
    if (b.dataset.brand) { brand = +b.dataset.brand; $('#cmp').innerHTML = compare(); $('#s-a').src = `a-${BRANDS[brand].k}.jpg`; $('#s-b').src = `b-${BRANDS[brand].k}.jpg`; document.querySelectorAll('[data-brand]').forEach((x, i) => x.setAttribute('aria-pressed', i === brand)); }
    else if (b.dataset.hop) { const w = $('.path'), k = w.children; w.scrollTo({ left: k[+b.dataset.hop].offsetLeft - k[0].offsetLeft, behavior: 'smooth' }); }
    else if (b.dataset.tool) { const d = $('#gal'); d.innerHTML = sysOne(b.dataset.tool); d.querySelector('.bk').focus({ preventScroll: true }); }
    else if (b.dataset.gal) gal(b.dataset.gal, +b.dataset.n || 0);
    else if (a === 'wrap') wrap();
    else if (a === 'gclose') $('#gal').close();
    else if (b.dataset.gstep) { const w = $('#gal .gt'); w.scrollBy({ left: b.dataset.gstep * w.clientWidth, behavior: 'smooth' }); }
    else if (a === 'deal') { held = Date.now() + 6000; deal(1); }
    else if (b.dataset.les) { open = b.dataset.les; render(); }
    else if (b.dataset.file) busy(b, async () => { try { await S.file(b.dataset.file); toast('เริ่มดาวน์โหลดแล้ว'); } catch (x) { toast('ยังโหลดไฟล์ไม่ได้ ลองกดอีกครั้ง'); } });
    else if (b.dataset.ok) busy(b, async () => { await S.setStatus(b.dataset.ok, b.dataset.plan); await render(true); toast('ยืนยันแล้ว เขาเข้าเรียนได้เลย'); });
    else if (b.dataset.mail) { const x = data.team.students.find(v => v.id === b.dataset.mail); b.parentNode.innerHTML = `<label for="em-${esc(x.id)}"><small>อีเมล Google</small></label><input id="em-${esc(x.id)}" type="email" value="${esc(x.email)}"><button class="link" data-mailok="${esc(x.id)}">บันทึก</button>`; }
    else if (b.dataset.mailok) busy(b, async () => { await S.setEmail(b.dataset.mailok, b.parentNode.querySelector('input').value.trim()); await render(true); toast('แก้อีเมลแล้ว'); });
    else if (a === 'again') { sent.set(null); render(true).then(() => $('#join').scrollIntoView()); }
    else if (a === 'google') busy(b, async () => { if (await S.login('google') === 'in') await render(); });
    else if (a === 'logout') busy(b, async () => { await S.logout(); go('home'); });
    else if (a === 'copyshare') copy(SHARE);
    else if (a === 'withdraw') { if (b.dataset.sure) busy(b, async () => { await S.withdrawReview(); await render(true); }); else { b.dataset.sure = 1; b.textContent = 'กดอีกครั้งเพื่อยืนยันการถอนสิทธิ์'; } }
    else if (b.dataset.copyrev) { const f = data.team.feedback.filter(x => x.review_ok)[+b.dataset.copyrev]; copy(`ทำภาพโพสต์รีวิวจากข้อความนี้ ห้ามแก้คำรีวิว\n"${f.review}"\nชื่อที่แสดง: ${showName(f, f)}\n${f.plan === 'free' ? 'กำกับว่า: ได้เรียนฟรี' : 'ผู้เรียนที่จ่ายเงินเอง'}\nภาพผลงาน: ${f.photo_ok ? 'ใช้ได้ ' + (f.link || '') : 'ห้ามใช้'}`); }
    else if (a === 'peek') busy(b, async () => { S.demo.peek(); if (location.hash === '#learn') await render(); else go('learn'); });
    else if (a === 'full') { S.demo.toggleFull(); render(true); }
    else if (a === 'reset') { S.demo.reset(); sent.set(null); open = null; try { Object.keys(sessionStorage).filter(k => k.startsWith(DK)).forEach(k => sessionStorage.removeItem(k)); } catch (x) { /* ไม่เป็นไร */ } go('home'); toast('ล้างข้อมูลตัวอย่างแล้ว'); }
  });
  $('#gal').addEventListener('close', () => { document.documentElement.style.overflow = ''; });
  $('#gal').addEventListener('click', e => { if (e.target.id === 'gal') e.target.close(); });
  window.addEventListener('hashchange', () => { if ($('#gal').open) $('#gal').close(); render(); });
  if (S.demo) $('#demo').hidden = false;
  if (S.mode === 'supabase') { let n; try { n = sessionStorage.getItem('academy-next'); sessionStorage.removeItem('academy-next'); } catch (e) { /* ไม่เป็นไร */ } if (n && !location.hash) history.replaceState(null, '', location.pathname + n); }
  render();
})();
