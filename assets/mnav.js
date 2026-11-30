/* เมนูมือถือร่วมทุกหน้า: ปุ่ม ☰ โผล่เมื่อเมนูหลัก (.nav .links) ถูกซ่อน · ใส่ลิงก์ มีเดียแพลน + เข้าสู่ระบบ ให้ด้วย */
(function () {
  var wrap = document.querySelector('.nav .wrap'), links = document.querySelector('.nav .links');
  if (!wrap || !links) return;
  var css = '' +
    '.mnav-btn{display:none;margin-left:8px;width:44px;height:44px;border-radius:12px;border:1px solid var(--line-2,#c9c9c3);background:#fff;color:var(--ink,#141414);cursor:pointer;place-items:center;flex:none;padding:0}' +
    '.mnav-btn svg{width:22px;height:22px}' +
    '@media (max-width:600px){.mnav-on .nav .wrap>.btn-ink{display:none!important}}' +
    '.mnav-on .mnav-btn{display:grid}.mnav-on .nav .brand{margin-right:auto}' +
    '.mnav{position:fixed;left:0;right:0;z-index:45;background:#fff;border-bottom:1px solid var(--line,#e6e6e1);box-shadow:0 24px 40px -24px rgba(20,20,20,.25);padding:8px max(20px,env(safe-area-inset-left,0px)) 20px;display:grid;gap:2px;max-height:calc(100dvh - 72px);overflow:auto}' +
    '.mnav[hidden]{display:none}' +
    '.mnav a.mi,.mnav button.mi{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:10px;font-size:17px;color:var(--ink,#141414);padding:13px 6px;border-bottom:1px solid var(--line,#e6e6e1);cursor:pointer}' +
    '.mnav .mi[aria-current]{color:var(--hl,#D12A72)}' +
    '.mnav .mi svg{width:20px;height:20px;flex:none}' +
    '.mnav .acts{display:grid;gap:10px;margin-top:16px}' +
    '.mnav .acts .btn{width:100%;display:flex!important;margin:0}' +
    '.mnav .who-line{font-size:13px;color:var(--muted,#6b6b64);padding:12px 6px 0}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var ICON_MENU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';
  var ICON_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  var ICON_USER = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>';

  var btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'mnav-btn'; btn.setAttribute('aria-label', 'เปิดเมนู');
  btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'mnav');
  btn.innerHTML = ICON_MENU; wrap.appendChild(btn);

  var panel = document.createElement('nav');
  panel.id = 'mnav'; panel.className = 'mnav'; panel.hidden = true; panel.setAttribute('aria-label', 'เมนู');
  document.body.appendChild(panel);

  function vis(el) { return el && !el.hidden && el.offsetParent !== null; }
  function build() {
    var h = '', hasPlan = false;
    links.querySelectorAll('a').forEach(function (a) {
      if (a.hidden) return;
      if (/\/plan\/|^\?all/.test(a.getAttribute('href') || '')) hasPlan = true;
      h += '<a class="mi" href="' + a.getAttribute('href') + '"' + (a.hasAttribute('aria-current') ? ' aria-current="page"' : '') + '>' + a.textContent + '</a>';
    });
    if (!hasPlan) h += '<a class="mi" href="/plan/">มีเดียแพลน</a>';
    var acts = '';
    var hLogin = document.getElementById('h-login'), who = document.getElementById('who'), out = document.getElementById('signout');
    if (who && !who.hidden && out) {
      var mail = document.getElementById('who-mail');
      acts += '<div class="who-line">เข้าสู่ระบบเป็น ' + (mail ? mail.textContent.replace(/[<>&]/g, '') : '') + '</div>';
      acts += '<button class="mi" type="button" data-act="out">' + ICON_USER + 'ออกจากระบบ</button>';
    } else if (hLogin) {
      acts += '<button class="mi" type="button" data-act="login">' + ICON_USER + 'เข้าสู่ระบบ</button>';
    } else {
      acts += '<a class="mi" href="/plan/">' + ICON_USER + 'เข้าสู่ระบบ (ลูกค้า)</a>';
    }
    var cta = document.querySelector('.nav .btn-ink');
    panel.innerHTML = h + acts + (cta ? '<div class="acts">' + cta.outerHTML + '</div>' : '');
    var c = panel.querySelector('.acts .btn'); if (c) c.removeAttribute('style');
  }
  function place() { var r = document.querySelector('.nav').getBoundingClientRect(); panel.style.top = Math.max(0, r.bottom) + 'px'; }
  function setOpen(o) {
    if (o) { build(); place(); }
    panel.hidden = !o; btn.setAttribute('aria-expanded', String(o));
    btn.setAttribute('aria-label', o ? 'ปิดเมนู' : 'เปิดเมนู'); btn.innerHTML = o ? ICON_X : ICON_MENU;
  }
  btn.addEventListener('click', function (e) { e.stopPropagation(); setOpen(panel.hidden); });
  panel.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act],a');
    if (!t) return;
    if (t.dataset.act === 'login') { var l = document.getElementById('h-login'); if (l) l.click(); }
    if (t.dataset.act === 'out') { var o = document.getElementById('signout'); if (o) o.click(); }
    setOpen(false);
  });
  document.addEventListener('click', function (e) { if (!panel.hidden && !panel.contains(e.target)) setOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) { setOpen(false); btn.focus(); } });

  function check() {
    var on = getComputedStyle(links).display === 'none';
    document.documentElement.classList.toggle('mnav-on', on);
    if (!on && !panel.hidden) setOpen(false);
  }
  window.addEventListener('resize', check); check();
})();
