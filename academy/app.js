(function () {
  const S = window.academyStore, $ = (s, r = document) => r.querySelector(s), main = $('#main');
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LINE = 'https://line.me/R/ti/p/@codera.th';

  /* บทเรียน ชื่อ ผลที่ได้ และคำถามก่อนรับไฟล์ */
  const LESSONS = [
    { id: '0', t: 'เตรียมข้อมูลร้าน', get: 'ข้อมูลร้านครบ 10 ช่อง และรูปสินค้า 3 มุม',
      clip: ['ตอบข้อมูลร้านทีละช่อง', 'ให้ Claude แนะนำสินค้าสองรอบ แล้วเทียบกัน'],
      todo: ['ให้ Claude เขียนแนะนำสินค้า โดยบอกแค่ชื่อ', 'ตอบข้อมูลร้าน 10 ช่อง แล้วสั่งเรื่องเดิมอีกครั้ง', 'วางสองคำตอบข้างกัน'],
      ask: 'ข้อมูลข้อไหนทำให้คำตอบรอบสองเป็นร้านคุณมากขึ้น เพราะอะไร', files: ['setup-session.md'], unlock: ['unlock-0.md'] },
    { id: '1', t: 'ดูให้ออกว่าภาพสวยเพราะอะไร', get: 'สไตล์ภาพของร้าน 1 แบบ',
      clip: ['ดูแสง สี และของในภาพทีละจุด', 'คัดภาพที่ชอบ แล้วเลือกสไตล์พร้อมเหตุผล'],
      todo: ['คัดภาพที่ชอบให้เหลือ 15 ภาพ', 'เขียนเหตุผลภาพละไม่เกิน 2 ข้อ', 'ให้ Claude สรุป แล้วบอกข้อที่ไม่ใช่'],
      ask: 'สไตล์ที่เลือกมาจากภาพไหน และอะไรที่ชอบดูแต่ไม่เอามาใช้กับร้าน', files: ['look-and-fix.md'], unlock: ['unlock-1.md'] },
    { id: '2', t: 'ทำแบรนด์บุ๊ค', get: 'สี ฟอนต์ น้ำเสียง และจุดเด่นของร้าน',
      clip: ['เปลี่ยนสีทีละหน้าที่ แล้วดูผลบนโพสต์', 'ปรับภาพเดิมทีละเรื่องจนใช้ได้'],
      todo: ['บอกสีหลัก และสีนั้นมาจากอะไรในร้าน', 'ลอง 2 ชุดสี กับ 2 ฟอนต์', 'เลือกจุดเด่น 1 อย่างที่จะเห็นทุกโพสต์'],
      ask: 'ถ้าปิดโลโก้ อะไร 2 อย่างที่ยังบอกว่าเป็นร้านคุณ', files: ['improve-step-by-step.md'], unlock: ['unlock-2.md', 'brand-book.md'] },
    { id: '3', t: 'คิดภาพ แล้วสั่ง AI ทำ', get: 'ภาพสินค้า 3 ภาพ',
      clip: ['คิดภาพทีละช่องจนครบ 10 ช่อง', 'แก้ภาพที่ยังไม่ผ่าน โดยแก้ครั้งละช่อง'],
      todo: ['เขียนลูกค้า 1 คนเป็นเหตุการณ์จริง', 'เติม 10 ช่อง แล้วทำภาพใน Gemini พร้อมแนบรูปสินค้า', 'แก้รอบละ 1 ช่อง และเก็บทุกฉบับ'],
      ask: 'ภาพแรกกับภาพสุดท้ายต่างกันที่ช่องไหน', files: [], unlock: ['unlock-3.md'] },
    { id: '4', t: 'วางตัวหนังสือให้อ่านออก', get: 'โพสต์พร้อมลง 3 ภาพ',
      clip: ['พาดหัวเดียวกัน วาง 3 แบบ', 'แก้แบบที่อ่านยากด้วยขนาด ตำแหน่ง และสี'],
      todo: ['ร่างในกระดาษ 2 แบบ', 'ย่อภาพให้เท่าในมือถือ แล้วเทียบกัน', 'ทำให้ครบ 3 ภาพ'],
      ask: 'ตาไปที่ไหนก่อน ที่สอง และที่สาม แล้วคำไหนบอกว่าคุยกับใคร', files: [], unlock: ['unlock-4.md'] },
    { id: '5', t: 'วางแผนโพสต์ทั้งเดือน', get: 'แผน 30 วัน พร้อมแคปชันและคำชวน',
      clip: ['วางแผนทั้งเดือนจากสินค้าตัวเดียว', 'แก้คำชวนที่ Meta อาจลดการมองเห็น'],
      todo: ['คิดเอง 3 โพสต์ก่อนใช้ AI', 'ให้ Claude หาโพสต์ที่ซ้ำกัน', 'ตรวจพาดหัว คำชวน และช่องทางติดต่อทุกโพสต์'],
      ask: 'หยิบโพสต์ที่ชอบ 1 อัน เปลี่ยนคำตอบข้อไหนจะได้โพสต์ใหม่ที่ยังเป็นร้านคุณ', files: [], unlock: ['unlock-5.md', 'product-plan.md'] },
    { id: '6', t: 'ให้ Claude เตรียมโพสต์', get: 'โพสต์สัปดาห์แรกที่ตั้งเวลาแล้ว',
      clip: ['ให้ Claude กรอกโพสต์ แล้วเราตรวจก่อนอนุมัติ', 'เปิดป้าย AI ก่อนตั้งเวลา'],
      todo: ['ตรวจเพจ IG และ LINE ว่าพร้อมไหม', 'ลองกรอก 1 โพสต์ แล้วตรวจก่อนอนุมัติ', 'ทักร้านจากอีกเครื่อง ดูว่ามีคนตอบ'],
      ask: 'Claude ต้องหยุดรอคุณตรงไหน และก่อนอนุมัติต้องตรวจอะไร', files: ['page-check.md'], unlock: ['unlock-6.md', 'finish-course.md'] }
  ];
  const FILE = {
    'setup-session.md': 'เตรียมเครื่องก่อนเรียน', 'look-and-fix.md': 'ภาพนี้ไม่ชอบเพราะอะไร', 'improve-step-by-step.md': 'ปรับภาพทีละขั้น',
    'brand-book.md': 'ทำสไลด์แบรนด์บุ๊ค', 'product-plan.md': 'แผนโพสต์ทั้งเดือน', 'page-check.md': 'ตรวจหน้าร้านออนไลน์', 'finish-course.md': 'รวมงานและใบประกาศ'
  };
  const fileName = f => FILE[f] || 'ผู้ช่วยของ' + (f === 'unlock-0.md' ? 'ช่วงเตรียมร้าน' : 'บทที่ ' + f[7]);
  const no = l => l.id === '0' ? 'ก่อนเริ่ม' : 'บทที่ ' + l.id;
  const FOLLOW = { self: 'ทำได้เอง', stuck: 'ทำได้ แต่มีจุดที่ติด', cannot: 'ยังทำไม่ได้' };
  const TERMS = [
    ['เรียนฟรี และขอความเห็นตรง ๆ', 'เรียนจบแล้วช่วยตอบแบบสอบถาม ไม่ชอบก็บอกได้ ไม่มีผลกับการเรียนหรือการปรึกษา'],
    ['Codera นำรีวิวไปลงเพจได้', 'ใช้ข้อความที่คุณเขียนในช่องรีวิวเท่านั้น ไม่แก้ความหมาย และบอกคนอ่านว่าคุณได้เรียนฟรี'],
    ['คุณเลือกได้ว่าจะแสดงชื่อแบบไหน', 'แสดงชื่อร้าน ชื่อเล่น หรือไม่แสดงชื่อ ส่วนภาพผลงานจะใช้เมื่อคุณอนุญาตเพิ่มเท่านั้น'],
    ['เปลี่ยนใจได้', 'กดถอนสิทธิ์ใช้รีวิวในห้องเรียน หรือทัก LINE @codera.th เราจะลบโพสต์ที่ใช้รีวิวของคุณ'],
    ['ไฟล์ใช้กับร้านของคุณ', 'ใช้ทำงานให้ร้านตัวเองได้เต็มที่ ขอไม่นำไฟล์และคลิปไปขายหรือแจกต่อ']
  ];

  let view = '', data = {}, open = null;
  const go = h => { if (location.hash === '#' + h) render(); else location.hash = h; };
  const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), 2800); };
  const field = (id, label, o = {}) => `<div class="fld"><label for="${id}">${label}${o.opt ? ' <small>ไม่บังคับ</small>' : ''}</label>${o.hint ? `<p class="hint" id="${id}-h">${o.hint}</p>` : ''}${o.area
    ? `<textarea id="${id}" name="${id}" rows="${o.area}" maxlength="${o.max || 1000}" ${o.opt ? '' : 'required'} ${o.hint ? `aria-describedby="${id}-h"` : ''}>${esc(o.val)}</textarea>`
    : `<input id="${id}" name="${id}" type="${o.type || 'text'}" maxlength="${o.max || 200}" ${o.opt ? '' : 'required'} value="${esc(o.val)}" ${o.ac ? `autocomplete="${o.ac}"` : ''} ${o.hint ? `aria-describedby="${id}-h"` : ''}>`}</div>`;
  const radios = (name, label, opts, val, cls = '') => `<fieldset class="fld"><legend>${label}</legend><div class="opts ${cls}">${opts.map(([v, t], i) =>
    `<label class="opt" for="${name}-${i}"><input type="radio" id="${name}-${i}" name="${name}" value="${esc(v)}" ${String(val) === String(v) ? 'checked' : ''} required><span>${t}</span></label>`).join('')}</div></fieldset>`;
  const checkbox = (id, t, req, on) => `<label class="ck" for="${id}"><input type="checkbox" id="${id}" name="${id}" ${req ? 'required' : ''} ${on ? 'checked' : ''}><span>${t}</span></label>`;

  /* ร่างที่พิมพ์ค้าง เก็บในเครื่องนี้จนกว่าจะส่ง */
  const DK = 'academy-draft-';
  const draft = { get(k) { try { return JSON.parse(sessionStorage.getItem(DK + k)) || {}; } catch (e) { return {}; } }, set(k, v) { try { sessionStorage.setItem(DK + k, JSON.stringify(v)); } catch (e) { /* ไม่เป็นไร */ } }, del(k) { try { sessionStorage.removeItem(DK + k); } catch (e) { /* ไม่เป็นไร */ } } };
  const vals = f => { const o = {}; [...f.elements].forEach(e => { if (!e.name) return; if (e.type === 'checkbox') o[e.name] = e.checked; else if (e.type === 'radio') { if (e.checked) o[e.name] = e.value; } else o[e.name] = e.value.trim(); }); return o; };
  const fill = f => { const d = draft.get(f.dataset.form); Object.entries(d).forEach(([k, v]) => { [...f.elements].filter(e => e.name === k).forEach(e => { if (e.type === 'checkbox') e.checked = v; else if (e.type === 'radio') e.checked = e.value === v; else e.value = v; }); }); };

  /* ---------- หน้าเปิดรับ ---------- */
  const seatLine = s => !s ? 'รับรอบแรก 10 คน' : s.left > 0 ? `เหลือ ${s.left} จาก ${s.total} ที่` : 'เต็มแล้ว ลงชื่อรอได้';
  const seatDots = s => `<span class="dots" aria-hidden="true">${Array.from({ length: s ? s.total : 10 }, (_, i) => `<i class="${s && i < s.total - s.left ? 'x' : ''}"></i>`).join('')}</span>`;
  function home() {
    const s = data.seats, mine = data.room && data.room.student, cta = mine ? ['learn', 'เข้าห้องเรียน'] : ['join', s && s.left < 1 ? 'ลงชื่อรอ' : 'ลงทะเบียนเรียนฟรี'];
    return `<section class="hero"><div class="wrap">
      <div class="copy"><p class="kick">Codera Academy รอบแรก เรียนฟรี</p>
        <h1><span>ทำภาพโพสต์เอง</span> <span>ให้คนจำ<em>ร้านคุณ</em>ได้</span></h1>
        <p class="lead">เรียนทำแบรนด์และภาพโพสต์ด้วย AI <span>ทำตามทีละขั้น</span>กับสินค้าของคุณเอง <span>ไม่ต้องเคย</span>ทำกราฟิกมาก่อน</p>
        <div class="row"><a class="btn green lg" href="#${cta[0]}">${cta[1]}</a><a class="btn ghost lg" href="#lessons">ดูบทเรียน</a></div>
        <p class="seat">${seatDots(s)}<b>${seatLine(s)}</b></p></div>
      <div class="fan" role="img" aria-label="ภาพโพสต์สามภาพของแบรนด์ตัวอย่าง กล้วยนอนแดด"><img src="p5.jpg" alt=""><img src="p3.jpg" alt=""><img src="p1.jpg" alt=""><img class="bun" src="bunny-fly.webp" alt=""></div>
    </div></section>
    <section class="soft"><div class="wrap"><h2><span>ภาพแรกยังไม่ดีก็ได้</span> <span>เราสอนวิธี<em>แก้</em></span></h2>
      <p class="sub">ทั้งหมดนี้เป็นแบรนด์เดียวกัน แก้ทีละเรื่องจนเห็นสินค้าและรู้ราคา</p>
      <div class="steps">${[['s1', 'ภาพแรก', 'สีสวย แต่กล้วยยังไม่เหมือนของที่ขาย'], ['s4', 'ใส่คนและเวลา', 'คนทำงานเห็นแล้วรู้ว่าพูดกับเขา'], ['s8', 'ใส่สินค้าจริง', 'เห็นซอง เห็นกล้วย เห็นราคา']].map(([i, t, d]) => `<figure><img src="${i}.jpg" alt="${t}" loading="lazy"><figcaption><b>${t}</b>${d}</figcaption></figure>`).join('')}</div>
      <p class="fine">กล้วยนอนแดดเป็นแบรนด์สมมติที่ใช้สอน ภาพทำด้วย AI</p></div></section>
    <section id="lessons"><div class="wrap two"><div class="stick"><h2>7 ช่วง จบแล้วมี<em>แผนโพสต์ทั้งเดือน</em></h2><p class="sub">ดูคลิป ลองทำกับร้านตัวเอง แล้วรับไฟล์ผู้ช่วยของบทนั้น</p></div>
      <ol class="path">${LESSONS.map(l => `<li><span class="n">${l.id === '0' ? 'เริ่ม' : l.id}</span><div><h3>${l.t}</h3><p>ได้ ${l.get}</p></div></li>`).join('')}</ol></div></section>
    <section class="soft"><div class="wrap two"><div><h2>รอบแรกนี้ เราดูแล<em>ทีละคน</em></h2><p class="sub">รับ 10 คน เพราะอยากรู้ว่าแต่ละคนติดตรงไหน แล้วเอาไปแก้คอร์สให้ดีขึ้น</p>
        <img class="trio" src="trio-fly.webp" alt="" loading="lazy"></div>
      <div class="give"><div><h3>คุณได้</h3><ul><li>คลิปสอนและไฟล์ครบทุกบท ไม่มีค่าใช้จ่าย</li><li>ปรึกษาเรื่องร้านของคุณกับทีม Codera เป็นการส่วนตัว</li><li>ใบประกาศเมื่อเรียนจบ</li></ul></div>
        <div><h3>เราขอ</h3><ul><li>ลองทำจริงกับร้านหรือสินค้าของคุณ</li><li>บอกตรง ๆ ว่าชอบไหม ทำตามได้ไหม</li><li>ให้ Codera นำรีวิวไปลงเพจได้</li></ul></div></div></div></section>
    <section><div class="wrap two"><div><h2>ก่อนเรียน เตรียมแค่นี้</h2></div><ul class="need">
      <li><b>คอมพิวเตอร์ที่มี Google Chrome</b>ดูคลิปบนมือถือได้ แต่ตอนทำต้องใช้คอม</li>
      <li><b>บัญชี Google และบัญชี Claude</b>แบบฟรีเรียนได้ครบทุกบท ถ้าอยากให้ Claude ช่วยกดใน Chrome ต้องใช้แพ็กเสียเงินของ Claude</li>
      <li><b>รูปสินค้าจริง 3 มุม</b>ถ่ายด้วยมือถือได้ ยังไม่มีสินค้าก็เริ่มจากไอเดียได้</li></ul></div></section>
    <section class="soft"><div class="wrap two"><div><h2>คำถามที่น่าจะสงสัย</h2></div><div class="faq">
      <details><summary>ฟรีจริงไหม มีค่าอะไรเพิ่มไหม</summary><p>ค่าเรียน ไฟล์ และการปรึกษารอบนี้ฟรี ไม่ต้องใส่บัตร ถ้าเลือกใช้ Claude แบบเสียเงินหรือยิงโฆษณา คุณจ่ายกับผู้ให้บริการนั้นเอง</p></details>
      <details><summary>ถ้าไม่ชอบ ต้องรีวิวว่าดีไหม</summary><p>ไม่ต้องครับ เขียนตามจริงได้เลย จุดที่ไม่ชอบช่วยเรามากที่สุด</p></details>
      <details><summary>ถ้าคนเต็มแล้ว</summary><p>ลงชื่อรอไว้ได้ ถ้ามีที่ว่างทีมจะติดต่อตามช่องทางที่คุณให้ไว้</p></details>
      <details><summary>เรียนจบแล้วร้านจะขายดีขึ้นแน่ไหม</summary><p>เรารับประกันยอดขายไม่ได้ แต่คุณจะมีภาพ แผนโพสต์ และวิธีทำต่อเองทุกเดือน</p></details></div></div></section>
    <section><div class="wrap"><div class="end"><h2>${s && s.left < 1 ? 'รอบนี้เต็มแล้ว ลงชื่อรอไว้ได้' : '<span>เอาสินค้าของคุณมา</span> <span>แล้วเริ่มทำด้วยกัน</span>'}</h2><a class="btn green lg" href="#${cta[0]}">${cta[1]}</a></div></div></section>`;
  }

  /* ---------- ลงทะเบียน ---------- */
  const loginBox = why => `<div class="card narrow"><h1>เข้าสู่ระบบ</h1><p class="sub">${why}</p>
    <button class="btn ink wide" data-act="google">เข้าด้วย Google</button>
    <form data-form="mail" class="or"><p>หรือรับลิงก์ทางอีเมล</p>${field('mail-to', 'อีเมล', { type: 'email', ac: 'email' })}<button class="btn ghost wide">ส่งลิงก์เข้าเรียน</button></form><p class="msg" id="msg" role="status"></p></div>`;
  function join() {
    const st = data.room && data.room.student;
    if (st) return status(st);
    const steps = i => `<ol class="prog">${['เข้าสู่ระบบ', 'เล่าเรื่องร้าน', 'ยืนยันเงื่อนไข'].map((t, k) => `<li class="${k < i ? 'ok' : k === i ? 'now' : ''}">${t}</li>`).join('')}</ol>`;
    if (!data.me) return `<section class="page"><div class="wrap">${steps(0)}${loginBox('ใช้เก็บที่นั่งและความคืบหน้าของคุณ เราไม่โพสต์อะไรแทนคุณ')}</div></section>`;
    return `<section class="page"><div class="wrap">${steps(1)}<div class="card narrow"><h1>${data.seats && data.seats.left < 1 ? 'ลงชื่อรอ' : 'ลงทะเบียนเรียน'}</h1><p class="sub">${esc(data.me.email)} <button class="link" data-act="logout">เปลี่ยนบัญชี</button></p>
      <form data-form="join">
        ${field('name', 'ชื่อที่อยากให้เรียก', { ac: 'nickname', max: 60 })}
        ${field('shop', 'ชื่อร้านหรือแบรนด์', { opt: 1, max: 80, hint: 'ยังไม่มีชื่อ เว้นไว้ได้' })}
        ${field('sells', 'ขายอะไร', { max: 200, hint: 'เช่น กล้วยตากแยกซอง ขายในตลาดนัด' })}
        ${field('contact', 'LINE ID หรือเบอร์โทร', { max: 80, hint: 'ใช้นัดปรึกษาและแจ้งเรื่องคอร์สนี้' })}
        ${field('hope', 'เรียนจบแล้วอยากทำอะไรได้', { area: 2, max: 500 })}
        ${radios('skill', 'เคยใช้ AI ทำภาพไหม', [['never', 'ยังไม่เคย'], ['some', 'เคยลอง'], ['often', 'ใช้อยู่แล้ว']], '')}
        <div class="terms"><h2>เงื่อนไขก่อนเรียน</h2><ol>${TERMS.map(([a, b]) => `<li><b>${a}</b>${b}</li>`).join('')}</ol>
          ${checkbox('ok_review', '<b>ฉันอนุญาตให้ Codera นำรีวิวที่ฉันเขียนไปลงเพจและสื่อของ Codera</b> ตามเงื่อนไขข้างบน', true)}
          ${checkbox('ok_terms', 'ฉันอ่านเงื่อนไขครบแล้ว และจะลองทำพร้อมตอบแบบสอบถามหลังเรียน', true)}
          <details><summary>เราเก็บข้อมูลอะไร</summary><p>เก็บอีเมล ชื่อ ช่องทางติดต่อ ข้อมูลร้าน ความคืบหน้า และความเห็นของคุณ เพื่อจัดการเรียน นัดปรึกษา และปรับปรุงคอร์ส ผู้เห็นข้อมูลคือทีม Codera เท่านั้น ยกเว้นรีวิวที่คุณอนุญาตให้ลงเพจ ขอดู แก้ หรือลบข้อมูลได้ทาง LINE @codera.th ผู้ดูแลข้อมูลคือ บริษัท โคเดรา โซลูชันส์ จำกัด</p></details></div>
        <button class="btn green lg wide">${data.seats && data.seats.left < 1 ? 'ลงชื่อรอ' : 'ยืนยันและจองที่'}</button><p class="msg" id="msg" role="status"></p>
      </form></div></div></section>`;
  }
  function status(st) {
    if (st.status === 'waitlist') return `<section class="page"><div class="wrap"><div class="card narrow mid"><h1>ลงชื่อรอแล้ว</h1><p class="sub">ถ้ามีที่ว่าง ทีมจะติดต่อทาง ${esc(st.contact)}</p><a class="btn ghost" href="#home">กลับหน้าแรก</a></div></div></section>`;
    if (st.status === 'cancelled') return `<section class="page"><div class="wrap"><div class="card narrow mid"><h1>ที่นั่งนี้ถูกยกเลิกแล้ว</h1><p class="sub">ถ้าเข้าใจผิด ทัก LINE @codera.th ได้เลย</p><a class="btn ink" href="${LINE}" target="_blank" rel="noopener">ทัก LINE</a></div></div></section>`;
    return `<section class="page"><div class="wrap"><div class="card narrow mid"><img class="bun2" src="bunny-fly.webp" alt=""><h1>จองที่แล้ว ${esc(st.name)}</h1><p class="sub">เริ่มจากเตรียมข้อมูลร้านได้เลย ทำไม่จบในวันเดียวก็กลับมาต่อได้</p><a class="btn green lg" href="#learn">เข้าห้องเรียน</a></div></div></section>`;
  }

  /* ---------- ห้องเรียน ---------- */
  const guard = () => {
    if (!data.me) return `<section class="page"><div class="wrap">${loginBox('ใช้บัญชีเดียวกับตอนลงทะเบียน')}</div></section>`;
    const st = data.room && data.room.student;
    if (!st) return `<section class="page"><div class="wrap"><div class="card narrow mid"><h1>บัญชีนี้ยังไม่ได้ลงทะเบียน</h1><p class="sub">${esc(data.me.email)}</p><a class="btn green" href="#join">ลงทะเบียน</a></div></div></section>`;
    return st.status === 'confirmed' ? '' : status(st);
  };
  const video = id => /^[\w-]{11}$/.test(id || '') ? `<div class="vid"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="คลิปสอน" allow="fullscreen; encrypted-media" allowfullscreen loading="lazy"></iframe></div>` : '';
  function learn() {
    const g = guard(); if (g) return g;
    const r = data.room, P = r.progress || {}, done = LESSONS.filter(l => P[l.id] && P[l.id].follow).length;
    if (open === null) open = (LESSONS.find(l => !(P[l.id] && P[l.id].follow)) || LESSONS[6]).id;
    const l = LESSONS.find(x => x.id === open), p = P[l.id] || {}, vid = video(r.videos && r.videos[l.id]);
    const files = (a, lock) => a.map(f => `<li><div><b>${fileName(f)}</b><small>${f}</small></div>${lock ? '<span class="lock">รอคำตอบ</span>' : `<button class="btn ghost sm" data-file="${f}">ดาวน์โหลด</button>`}</li>`).join('');
    return `<section class="page"><div class="wrap room">
      <nav class="side" aria-label="บทเรียน"><p class="hi">${esc(r.student.name)} <span>ทำแล้ว ${done} จาก 7</span></p><div class="bar"><i style="width:${done / 7 * 100}%"></i></div>
        <div class="lst">${LESSONS.map(x => `<button data-les="${x.id}" class="${x.id === l.id ? 'now' : ''} ${P[x.id] && P[x.id].follow ? 'ok' : ''}" ${x.id === l.id ? 'aria-current="true"' : ''}><i></i><span><small>${no(x)}</small>${x.t}</span></button>`).join('')}</div>
        <a class="btn ${done === 7 ? 'green' : 'ghost'} wide" href="#feedback">${r.feedback ? 'ดูความเห็นที่ส่งแล้ว' : 'ให้ความเห็นหลังเรียน'}</a></nav>
      <div class="les"><p class="kick">${no(l)}</p><h1>${l.t}</h1><p class="sub">จบบทนี้ได้ ${l.get}</p>
        ${vid || `<div class="vid soon"><img src="p${+l.id + 1}.jpg" alt=""><div><b>คลิปบทนี้กำลังถ่าย</b><ul>${l.clip.map(c => `<li>${c}</li>`).join('')}</ul></div></div>`}
        <h2>ลองทำกับร้านคุณ</h2><ol class="todo">${l.todo.map(t => `<li>${t}</li>`).join('')}</ol>
        ${l.files.length ? `<h2>ไฟล์ที่ใช้ในบทนี้</h2><ul class="files">${files(l.files)}</ul>` : ''}
        <h2>เล่าสั้น ๆ แล้วรับไฟล์ผู้ช่วย</h2>
        <form data-form="ans-${l.id}" data-kind="ans">${field('answer', l.ask, { area: 3, val: p.answer, hint: 'ไม่มีคำตอบผิด เขียนตามที่คิดได้เลย' })}<button class="btn ${p.answer ? 'ghost' : 'ink'}">${p.answer ? 'แก้คำตอบ' : 'ส่งคำตอบ'}</button></form>
        <ul class="files">${files(l.unlock, !p.answer)}</ul>
        ${p.answer ? `<h2>บทนี้ทำตามได้ไหม</h2><form data-form="fol-${l.id}" data-kind="fol">${radios('follow', 'เลือกตามจริง', Object.entries(FOLLOW), p.follow)}${field('stuck', 'ติดตรงไหน', { opt: 1, area: 2, val: p.stuck, max: 500 })}<button class="btn green">${p.follow ? 'บันทึกใหม่' : l.id === '6' ? 'จบบทเรียน' : 'บันทึก แล้วไปบทต่อไป'}</button></form>` : ''}
        <p class="fine">ติดนานเกินไป ทัก <a href="${LINE}" target="_blank" rel="noopener">LINE @codera.th</a> บอกชื่อบทที่ติดได้เลย</p></div></div></section>`;
  }

  /* ---------- หลังเรียน ---------- */
  const showName = (d, st) => d.show === 'shop' ? (st.shop || st.name) : d.show === 'name' ? st.name : 'ผู้เรียนรอบแรก';
  const cardHtml = (t, n) => `<blockquote class="quote"><p>${esc(t) || 'รีวิวของคุณจะขึ้นตรงนี้'}</p><footer>${esc(n)}<small>ได้เรียนฟรีในรอบทดลอง</small></footer></blockquote>`;
  const SHARE = 'ภาพนี้เราทำเองกับคอร์สรอบแรกของ Codera Academy\nเริ่มจากสินค้าจริงของร้าน แล้วปรับทีละขั้น';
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
        <div class="terms"><h2>รีวิวที่ให้ Codera ลงเพจ</h2><p class="hint">เราใช้เฉพาะข้อความในช่องนี้</p>
          ${field('review', 'เขียนด้วยคำของคุณเอง', { area: 3, max: 600, hint: 'ก่อนเรียนติดเรื่องอะไร ตอนนี้ทำอะไรได้ และใครน่าจะเหมาะกับคอร์สนี้' })}
          ${radios('show', 'ให้แสดงชื่อแบบไหน', [['shop', 'ชื่อร้าน'], ['name', 'ชื่อที่เรียก'], ['anon', 'ไม่แสดงชื่อ']], '')}
          <p class="lbl">คนบนเพจจะเห็นแบบนี้</p><div id="pre">${cardHtml('', 'ผู้เรียนรอบแรก')}</div>
          ${field('link', 'ลิงก์โพสต์หรือภาพที่ทำ', { opt: 1, type: 'url', max: 500 })}
          ${checkbox('photo_ok', 'ให้ Codera ใช้ภาพผลงานจากลิงก์นี้ลงเพจด้วย <small>ไม่บังคับ</small>', false)}</div>
        <button class="btn green lg wide">ส่งความเห็น</button><p class="msg" id="msg" role="status"></p></form></div></div></section>`;
    return `<section class="page"><div class="wrap after"><div class="thx"><img class="bun2" src="trio-fly.webp" alt=""><h1>ขอบคุณ ${esc(st.name)}</h1><p class="sub">เราจะอ่านทุกคำ แล้วเอาไปแก้คอร์สรอบถัดไป</p></div>
      <div class="grid2"><div class="card"><h2>นัดปรึกษากับทีม Codera</h2>${r.consult ? `<p>ได้รับคำขอแล้ว ทีมจะติดต่อทาง ${esc(st.contact)}</p><p class="hint">เรื่องที่อยากคุย: ${esc(r.consult.topic)}</p>` : `<p class="hint">สำหรับนักเรียนรอบแรก คุยเรื่องร้านของคุณโดยตรง ไม่มีค่าใช้จ่าย</p><form data-form="con">${field('topic', 'อยากคุยเรื่องอะไร', { area: 3 })}${field('when', 'วันและเวลาที่สะดวก', { hint: 'เช่น วันธรรมดา หลังหกโมงเย็น' })}<button class="btn ink wide">ขอนัดปรึกษา</button></form>`}</div>
        <div class="card"><h2>อวดงานที่ทำเอง</h2><p class="hint">ลงในเพจหรือหน้าของคุณได้เลย ถ้าอยากให้เราเห็น แปะลิงก์ส่งมาทาง LINE</p><pre class="cap">${SHARE}</pre><button class="btn ghost wide" data-act="copyshare">คัดลอกข้อความ</button><p class="hint">ภาพที่ทำหรือแก้ด้วย AI ต้องเปิด "เพิ่มป้าย AI" ก่อนโพสต์บน Facebook และ Instagram</p></div></div>
      <div class="card"><h2>รีวิวของคุณ</h2>${cardHtml(f.review, showName(f, st))}${st.review_ok === false ? '<p>ถอนสิทธิ์ใช้รีวิวแล้ว ทีมจะไม่นำไปลงเพจ</p>' : '<button class="link" data-act="withdraw">ถอนสิทธิ์ใช้รีวิวนี้</button>'}</div></div></section>`;
  }

  /* ---------- ทีม ---------- */
  function team() {
    const T = data.team;
    if (S.mode !== 'demo' && !data.me) return `<section class="page"><div class="wrap">${loginBox('หน้านี้สำหรับทีม Codera')}</div></section>`;
    if (!T) return `<section class="page"><div class="wrap"><div class="card narrow mid"><h1>หน้านี้สำหรับทีม Codera</h1><a class="btn ghost" href="#home">กลับหน้าแรก</a></div></div></section>`;
    const conf = T.students.filter(s => s.status === 'confirmed'), avg = k => T.feedback.length ? (T.feedback.reduce((a, f) => a + +f[k], 0) / T.feedback.length).toFixed(1) : '–';
    const per = LESSONS.map(l => { const x = T.lessons.filter(v => v.lesson === l.id); return { l, n: x.length, c: { self: 0, stuck: 0, cannot: 0, ...x.reduce((a, v) => (a[v.follow] = (a[v.follow] || 0) + 1, a), {}) }, notes: x.filter(v => v.stuck) }; });
    const hard = per.filter(p => p.n > 1).sort((a, b) => (b.c.stuck + 2 * b.c.cannot) / b.n - (a.c.stuck + 2 * a.c.cannot) / a.n)[0];
    const hardN = hard ? hard.c.stuck + hard.c.cannot : 0;
    const ST = { confirmed: 'ได้ที่แล้ว', waitlist: 'รอที่ว่าง', cancelled: 'ยกเลิก' };
    return `<section class="page"><div class="wrap"><h1>${hardN ? `<span>แก้${no(hard.l)} ก่อน</span> <span>มีคนติด ${hardN} จาก ${hard.n} คน</span>` : 'ยังไม่มีคนติด'}</h1>${S.mode === 'demo' ? '<p class="sub">ข้อมูลจำลองทั้งหมด ยกเว้นสิ่งที่คุณเพิ่งกรอกในเครื่องนี้</p>' : ''}
      <dl class="nums"><div><dt>ได้ที่แล้ว</dt><dd>${conf.length}<small> / 10</small></dd></div><div><dt>เรียนครบ</dt><dd>${conf.filter(s => +s.done === 7).length}<small> คน</small></dd></div><div><dt>ชอบ</dt><dd>${avg('like')}<small> / 5</small></dd></div><div><dt>ทำตามได้</dt><dd>${avg('follow')}<small> / 5</small></dd></div></dl>
      <div class="card"><h2>แต่ละบททำตามได้ไหม</h2><p class="key"><span class="self">ทำได้เอง</span><span class="stuck">มีจุดติด</span><span class="cannot">ทำไม่ได้</span></p>
        <div class="bars">${per.map(p => `<div class="br"><b>${no(p.l)}<small>${p.l.t}</small></b><div class="sb" role="img" aria-label="ทำได้เอง ${p.c.self} มีจุดติด ${p.c.stuck} ทำไม่ได้ ${p.c.cannot}">${['self', 'stuck', 'cannot'].filter(k => p.c[k]).map(k => `<i class="${k}" style="flex:${p.c[k]}">${p.c[k]}</i>`).join('') || '<em>ยังไม่มีคนตอบ</em>'}</div>${p.notes.length ? `<ul>${p.notes.map(n => `<li>${esc(n.stuck)} <small>${esc(n.name)}</small></li>`).join('')}</ul>` : ''}</div>`).join('')}</div></div>
      <div class="grid2"><div class="card"><h2>อยากให้แก้</h2><ul class="says">${T.feedback.map(f => `<li>${esc(f.change)}<small>${esc(f.name)} อยากให้แก้${no(LESSONS[+f.fix] || LESSONS[0])}</small></li>`).join('') || '<li>ยังไม่มีความเห็น</li>'}</ul></div>
        <div class="card"><h2>ขอนัดปรึกษา</h2><ul class="says">${T.consults.map(c => `<li>${esc(c.topic)}<small>${esc(c.name)} สะดวก ${esc(c.when)} ติดต่อ ${esc(c.contact)}</small></li>`).join('') || '<li>ยังไม่มีคนขอ</li>'}</ul></div></div>
      <div class="card"><h2>รีวิวที่ลงเพจได้</h2><div class="revs">${T.feedback.filter(f => f.review_ok !== false).map((f, i) => `<div>${cardHtml(f.review, showName(f, f))}<p class="hint">${f.photo_ok ? 'ใช้ภาพผลงานได้' : 'ห้ามใช้ภาพผลงาน'}</p><button class="btn ghost sm" data-copyrev="${i}">คัดลอกไปทำโพสต์</button></div>`).join('') || '<p>ยังไม่มีรีวิว</p>'}</div></div>
      <div class="card"><h2>รายชื่อผู้เรียน</h2><div class="studs">${T.students.map(s => `<div class="st"><div><b>${esc(s.name)}</b><small>${esc(s.sells || s.shop)}</small></div><div><small>ติดต่อ</small>${esc(s.contact)}</div><div><small>เรียนแล้ว</small>${+s.done || 0} จาก 7</div><div><label for="st-${esc(s.id)}"><small>สถานะ</small></label><select id="st-${esc(s.id)}" data-st="${esc(s.id)}">${Object.entries(ST).map(([k, t]) => `<option value="${k}" ${k === s.status ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>`).join('')}</div></div></div></section>`;
  }

  /* ---------- วาดหน้า ---------- */
  const VIEWS = { home, join, learn, feedback, team };
  let seq = 0;
  async function render(keep) {
    const h = location.hash.slice(1), v = VIEWS[h] ? h : 'home', n = ++seq, changed = v !== view;
    try {
      const [me, seats] = await Promise.all([S.me(), S.seats().catch(() => null)]);
      const room = me ? await S.room() : null, t = v === 'team' ? await S.team().catch(() => null) : null;
      if (n !== seq) return;
      data = { me, seats, room, team: t };
    } catch (e) { if (n !== seq) return; data = { me: null, seats: null, room: null }; toast('โหลดข้อมูลไม่สำเร็จ ลองเปิดหน้านี้ใหม่'); }
    view = v; main.innerHTML = VIEWS[v]();
    main.querySelectorAll('form[data-form]').forEach(fill); preview();
    document.querySelectorAll('[data-nav]').forEach(a => a.toggleAttribute('aria-current', a.dataset.nav === v));
    const ac = $('#acct'); const joined = data.room && data.room.student; ac.textContent = joined ? 'ห้องเรียน' : 'เข้าสู่ระบบ'; $('#out').hidden = !data.me;
    if (h === 'lessons') { const s = $('#lessons'); if (s) s.scrollIntoView(); } else if (changed || !keep) window.scrollTo(0, 0);
    if (S.demo) $('#full').textContent = S.demo.isFull() ? 'กลับเป็นยังไม่เต็ม' : 'ลองตอนคนเต็ม';
  }
  function preview() { const f = $('form[data-form=fb]'); if (!f) return; const d = vals(f); $('#pre').innerHTML = cardHtml(d.review, showName(d, data.room.student)); }
  const copy = async t => { try { await navigator.clipboard.writeText(t); toast('คัดลอกแล้ว'); } catch (e) { toast('คัดลอกไม่ได้ ลองเลือกข้อความเอง'); } };
  const busy = async (b, fn) => { if (b) b.disabled = true; try { await fn(); } catch (e) { const m = $('#msg'), t = /limit|rate/i.test(e.message || '') ? 'ขอลิงก์ถี่เกินไป รอสักครู่แล้วลองใหม่' : 'ยังบันทึกไม่ได้ ลองอีกครั้ง หรือทัก LINE @codera.th'; if (m) m.textContent = t; toast(t); } finally { if (b) b.disabled = false; } };

  document.addEventListener('input', e => { const f = e.target.closest('form[data-form]'); if (f) { draft.set(f.dataset.form, vals(f)); if (f.dataset.form === 'fb') preview(); } });
  document.addEventListener('submit', e => {
    const f = e.target.closest('form[data-form]'); if (!f) return; e.preventDefault();
    const d = vals(f), k = f.dataset.form, b = f.querySelector('button:not([type])');
    const blank = [...f.elements].find(x => x.required && x.type !== 'checkbox' && x.type !== 'radio' && !x.value.trim());
    if (blank) { blank.focus(); toast('ช่องนี้ยังว่างอยู่'); return; }
    busy(b, async () => {
      if (k === 'mail') { const r = await S.login('mail', d['mail-to']); if (r === 'sent') $('#msg').textContent = 'ส่งลิงก์ไปที่อีเมลแล้ว เปิดลิงก์ในเบราว์เซอร์นี้'; else render(); return; }
      if (k === 'join') await S.join(d);
      else if (k === 'fb') await S.sendFeedback(d);
      else if (k === 'con') await S.askConsult(d);
      else if (f.dataset.kind === 'ans') { await S.saveLesson(open, { answer: d.answer }); draft.del(k); await render(true); toast('เปิดไฟล์ผู้ช่วยให้แล้ว'); return; }
      else if (f.dataset.kind === 'fol') { const first = !(data.room.progress[open] || {}).follow; await S.saveLesson(open, { follow: d.follow, stuck: d.stuck }); draft.del(k); if (first && open === '6') return go('feedback'); if (first) open = String(+open + 1); return render(!first); }
      draft.del(k); render();
    });
  });
  document.addEventListener('change', e => { const i = e.target.dataset.st; if (i) busy(null, async () => { await S.setStatus(i, e.target.value); await render(true); toast('เปลี่ยนสถานะแล้ว'); }).then(() => 0); });
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const a = b.dataset.act;
    if (b.dataset.les) { open = b.dataset.les; render(); }
    else if (b.dataset.file) busy(b, async () => { try { await S.file(b.dataset.file); toast('เริ่มดาวน์โหลดแล้ว'); } catch (x) { toast('ยังโหลดไฟล์ไม่ได้ ลองกดอีกครั้ง'); } });
    else if (a === 'google') busy(b, async () => { if (await S.login('google') === 'in') await render(); });
    else if (a === 'logout') busy(b, async () => { await S.logout(); go('home'); });
    else if (a === 'copyshare') copy(SHARE);
    else if (a === 'withdraw') { if (b.dataset.sure) busy(b, async () => { await S.withdrawReview(); await render(true); }); else { b.dataset.sure = 1; b.textContent = 'กดอีกครั้งเพื่อยืนยันการถอนสิทธิ์'; } }
    else if (b.dataset.copyrev) { const f = data.team.feedback.filter(x => x.review_ok !== false)[+b.dataset.copyrev]; copy(`ทำภาพโพสต์รีวิวจากข้อความนี้ ห้ามแก้คำรีวิว\n"${f.review}"\nชื่อที่แสดง: ${showName(f, f)}\nกำกับว่า: ได้เรียนฟรีในรอบทดลอง\nภาพผลงาน: ${f.photo_ok ? 'ใช้ได้ ' + (f.link || '') : 'ห้ามใช้'}`); }
    else if (a === 'full') { S.demo.toggleFull(); render(true); }
    else if (a === 'reset') { S.demo.reset(); open = null; try { Object.keys(sessionStorage).filter(k => k.startsWith(DK)).forEach(k => sessionStorage.removeItem(k)); } catch (x) { /* ไม่เป็นไร */ } go('home'); toast('ล้างข้อมูลตัวอย่างแล้ว'); }
  });
  window.addEventListener('hashchange', () => render());
  if (S.demo) $('#demo').hidden = false;
  if (S.mode === 'supabase') { let n; try { n = sessionStorage.getItem('academy-next'); sessionStorage.removeItem('academy-next'); } catch (e) { /* ไม่เป็นไร */ } if (n && !location.hash) history.replaceState(null, '', location.pathname + n); }
  render();
})();
