/* ที่เก็บข้อมูลของ Codera Academy
   <html data-source="demo">     เก็บในเบราว์เซอร์นี้เท่านั้น ใช้ดูตัวอย่าง
   <html data-source="supabase"> ใช้จริงบนเว็บ ทุกอย่างผ่านฟังก์ชัน academy_* ใน supabase/academy.sql */
(function () {

  function demoStore() {
    const KEY = 'codera-academy-demo';
    let mem = {};
    const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || mem; } catch (e) { return mem; } };
    const write = s => { mem = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* โหมดส่วนตัว */ } return s; };
    const patch = p => write({ ...read(), ...p });

    const sampleStudents = [
      ['ตัวอย่าง ก', 'ร้านขนมปัง', 7], ['ตัวอย่าง ข', 'ร้านกาแฟ', 7], ['ตัวอย่าง ค', 'เสื้อผ้ามือสอง', 6],
      ['ตัวอย่าง ง', 'สบู่ทำเอง', 4], ['ตัวอย่าง จ', 'ร้านก๋วยเตี๋ยว', 2]
    ].map(([name, shop, done], i) => ({ id: 's' + i, email: `sample${i + 1}@example.com`, name, shop, sells: shop, contact: 'LINE ตัวอย่าง', status: 'confirmed', plan: 'free', done, review_ok: true, wrap_at: i === 0 ? '2026-12-23T05:00:00Z' : null }));
    const waiting = { id: 'w1', email: 'sample6@example.com', name: 'ตัวอย่าง ฉ', shop: '', sells: 'น้ำพริก', contact: 'LINE ตัวอย่าง', status: 'pending', plan: 'free', done: 0, review_ok: false };
    const OFFER = { total: 10, free_until: '2027-01-15', promo_price: 899, promo_until: '2027-02-28', full_price: 2990 };
    const today = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
    const L = ['0', '1', '2', '3', '4', '5', '6'];
    const how = { 0: 'aabaa', 1: 'aaaba', 2: 'aabb', 3: 'bcab', 4: 'aab', 5: 'bab', 6: 'ab' };
    const sampleLessons = L.flatMap(l => [...how[l]].map((c, i) => ({
      lesson: l, name: sampleStudents[i].name, follow: { a: 'self', b: 'stuck', c: 'cannot' }[c],
      stuck: { '3b0': 'ภาพที่ได้ สินค้าไม่เหมือนของจริง', '3c1': 'ไม่รู้ว่าต้องแนบรูปตรงไหน', '6b1': 'หาปุ่มป้าย AI ไม่เจอ', '2b2': 'เลือกสีไม่ถูก' }[l + c + i] || ''
    })));
    const sampleFeedback = [
      { name: 'ตัวอย่าง ก', shop: 'ร้านขนมปัง', like: 5, follow: 4, best: '2', fix: '3', change: 'อยากให้คลิปบท 3 ช้าลงอีกนิด', review: 'ข้อความรีวิวจำลอง 1', show: 'shop', photo_ok: true, link: '', pay_full: 'maybe', fair_price: 1900, price_why: 'เหตุผลจำลอง 1', asked_price: 2990 },
      { name: 'ตัวอย่าง ข', shop: 'ร้านกาแฟ', like: 4, follow: 3, best: '5', fix: '3', change: 'อยากเห็นตัวอย่างร้านเครื่องดื่ม', review: 'ข้อความรีวิวจำลอง 2', show: 'anon', photo_ok: false, link: '', pay_full: 'no', fair_price: 1200, price_why: '', asked_price: 2990 }
    ];

    return {
      mode: 'demo',
      async me() { const s = read(); return s.in ? { email: s.in } : null; },
      async login() { const s = read(); patch({ in: s.student ? s.student.email : 'visitor@example.com' }); return 'in'; },
      async logout() { patch({ in: null }); },
      async offer() {
        const s = read(), o = { ...OFFER, ...s.offer }, used = s.full ? o.total : (s.student && s.student.status === 'confirmed' && s.student.plan === 'free' ? 1 : 0);
        const left = Math.max(0, o.total - used);
        return { ...o, left, open: true, plan: left > 0 && (!o.free_until || today() <= o.free_until) ? 'free' : o.promo_price && (!o.promo_until || today() <= o.promo_until) ? 'promo' : 'paid' };
      },
      async saveOffer(o) { patch({ offer: o }); },
      async join(f) { const plan = (await this.offer()).plan === 'free' ? 'free' : 'paid'; patch({ student: { ...f, email: f.email.toLowerCase(), plan, status: 'pending', review_ok: false }, in: null }); },
      async room() {
        const s = read();
        return { student: s.student && s.student.email === s.in ? s.student : null, progress: s.progress || {}, feedback: s.feedback || null, consult: s.consult || null, videos: {} };
      },
      async saveLesson(id, d) { const s = read(), p = s.progress || {}; patch({ progress: { ...p, [id]: { ...p[id], ...d } } }); },
      async sendFeedback(d) { const s = read(), o = await this.offer(); patch({ feedback: s.student.plan === 'free' ? { ...d, asked_price: o.full_price } : d, student: { ...s.student, review_ok: !!d.review_ok } }); },
      async askConsult(d) { patch({ consult: d }); },
      async openWrap() { const s = read(); if (!s.student.wrap_at) patch({ student: { ...s.student, wrap_at: new Date().toISOString() } }); },
      async withdrawReview() { const s = read(); patch({ student: { ...s.student, review_ok: false } }); },
      async file(name) {
        const r = await fetch('f/' + name); if (!r.ok) throw new Error('no file');
        const data = await r.blob();
        const dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null;
        if (dl) { await dl.save({ filename: name, data }); return; }
        const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = name; a.click();
      },
      async team() {
        const s = read(), me = s.student, out = { students: [waiting, ...sampleStudents], lessons: [...sampleLessons], feedback: sampleFeedback.map(f => ({ ...f, plan: 'free', review_ok: true })), consults: [] };
        if (me) {
          const pr = Object.entries(s.progress || {});
          out.students.unshift({ ...me, id: 'me', done: pr.filter(([, v]) => v.follow).length });
          pr.filter(([, v]) => v.follow).forEach(([l, v]) => out.lessons.push({ lesson: l, name: me.name, follow: v.follow, stuck: v.stuck || '' }));
          if (s.feedback) out.feedback.unshift({ ...s.feedback, name: me.name, shop: me.shop, plan: me.plan, review_ok: me.review_ok });
          if (s.consult) out.consults.unshift({ ...s.consult, name: me.name, contact: me.contact });
        }
        return out;
      },
      async setStatus(id, v) {
        const d = v === 'free' || v === 'paid' ? { status: 'confirmed', plan: v } : { status: v };
        if (id === 'me') patch({ student: { ...read().student, ...d } }); else { const x = [waiting, ...sampleStudents].find(q => q.id === id); if (x) Object.assign(x, d); }
      },
      async setEmail(id, email) { if (id === 'me') patch({ student: { ...read().student, email: email.toLowerCase() } }); else waiting.email = email; },
      demo: { peek() { const s = read(), t = s.student || { name: 'ตัวอย่าง', email: 'me@example.com', contact: 'LINE ตัวอย่าง', sells: 'กล้วยตาก', shop: '', plan: 'free', review_ok: false }; patch({ student: { ...t, status: 'confirmed' }, in: t.email }); }, isFull: () => !!read().full, toggleFull() { patch({ full: !read().full }); }, reset() { write({}); } }
    };
  }

  function supabaseStore() {
    const cfg = window.ACADEMY_CONFIG;
    const sb = window.supabase.createClient(cfg.url, cfg.key, { auth: { storage: window.sessionStorage, persistSession: true, detectSessionInUrl: true, flowType: 'pkce' } });
    const rpc = async (fn, args) => { const { data, error } = await sb.rpc(fn, args); if (error) throw error; return data; };
    const back = () => location.origin + location.pathname;
    return {
      mode: 'supabase',
      async me() { const { data } = await sb.auth.getSession(); return data.session ? { email: data.session.user.email } : null; },
      async login() {
        try { sessionStorage.setItem('academy-next', location.hash); } catch (e) { /* ไม่เป็นไร */ }
        const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back(), queryParams: { prompt: 'select_account' } } }); if (error) throw error; return 'redirect';
      },
      async logout() { await sb.auth.signOut(); },
      offer: () => rpc('academy_offer'),
      saveOffer: o => rpc('academy_save_offer', { p: o }),
      join: f => rpc('academy_join', { p: f }),
      room: () => rpc('academy_room'),
      saveLesson: (id, d) => rpc('academy_save_lesson', { p_lesson: id, p: d }),
      sendFeedback: d => rpc('academy_send_feedback', { p: d }),
      askConsult: d => rpc('academy_ask_consult', { p: d }),
      openWrap: () => rpc('academy_open_wrap'),
      withdrawReview: () => rpc('academy_withdraw_review'),
      async file(name) {
        const { data, error } = await sb.storage.from('academy').createSignedUrl(name, 60, { download: true }); if (error) throw error;
        location.assign(data.signedUrl);
      },
      team: () => rpc('academy_team'),
      setStatus: (id, status) => rpc('academy_set_status', { p_id: id, p_status: status }),
      setEmail: (id, email) => rpc('academy_set_email', { p_id: id, p_email: email })
    };
  }

  window.academyStore = document.documentElement.dataset.source === 'supabase' ? supabaseStore() : demoStore();
})();
