/* การแทร็กร่วมทุกหน้า (GA4 G-48CHBV9678)
   - generate_lead: กดลิงก์ LINE พร้อมบอกว่าเป็นปุ่มไหน (cta_location) และข้อความบนปุ่ม (cta_text)
   - view_packages: เลื่อนมาถึงส่วนแพ็กเกจ (#pilot) ครั้งแรก
   - search: ค้นร้านในหน้าคิว
   - โหมดทีม: เปิด ?team=on ครั้งเดียวต่อเครื่อง เครื่องนั้นจะถูกติดป้าย internal (GA กรองออก) และไม่นับในตัวนับท้ายเว็บ · ปิดด้วย ?team=off
   ตัว gtag config + ป้าย traffic_type อยู่ใน <head> ของแต่ละหน้า ไฟล์นี้ไม่ส่งอีเมลหรือข้อมูลส่วนตัวใดๆ */
(function () {
  function ev(name, p) { try { if (window.gtag) gtag('event', name, p || {}); } catch (_) {} }
  window.coderaTrack = ev;

  /* ปุ่มนี้อยู่ตรงไหนของหน้า */
  function where(a) {
    if (a.closest('.nav')) return 'header';
    if (a.closest('.mbar')) return 'mobile_bar';
    if (a.closest('.mnav')) return 'mobile_menu';
    if (a.closest('footer')) return 'footer';
    if (a.closest('.banner,.hero')) return 'hero';
    var s = a.closest('section[id],div[id]');
    return s ? s.id : 'body';
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href*="line.me"]');
    if (!a) return;
    ev('generate_lead', {
      method: 'LINE',
      cta_location: where(a),
      cta_text: (a.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60),
      link_url: a.href,
      page_path: location.pathname
    });
    try { if (window.fbq) fbq('track', 'Contact'); } catch (_) {}
  }, true);

  /* เลื่อนถึงแพ็กเกจ */
  var pilot = document.getElementById('pilot');
  if (pilot && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      if (es.some(function (x) { return x.isIntersecting; })) { ev('view_packages', { page_path: location.pathname }); io.disconnect(); }
    }, { threshold: 0, rootMargin: '0px 0px -40% 0px' });
    io.observe(pilot);
  }

  /* ค้นร้านในหน้าคิว */
  var sf = document.getElementById('search'), q = document.getElementById('q');
  if (sf && q) sf.addEventListener('submit', function () {
    var t = (q.value || '').trim(); if (t) ev('search', { search_term: t.slice(0, 40) });
  });

  /* ป้ายโหมดทีม แสดงครู่เดียวตอนเพิ่งเปิด/ปิด */
  var m = location.search.match(/[?&]team=(on|off)/);
  if (m) {
    var b = document.createElement('div');
    b.textContent = m[1] === 'on' ? 'โหมดทีมเปิดแล้ว · เครื่องนี้จะไม่ถูกนับในสถิติ' : 'ปิดโหมดทีมแล้ว · เครื่องนี้กลับมานับตามปกติ';
    b.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:99;background:#141414;color:#fff;font:15px/1.4 system-ui,sans-serif;padding:12px 18px;border-radius:999px;box-shadow:0 10px 30px rgba(0,0,0,.25)';
    (document.body || document.documentElement).appendChild(b);
    setTimeout(function () { b.remove(); }, 4000);
    try { history.replaceState(null, '', location.pathname + location.search.replace(/[?&]team=(on|off)/, '').replace(/^&/, '?') + location.hash); } catch (_) {}
  }
})();
