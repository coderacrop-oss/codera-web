/* ที่เก็บข้อมูลของ Codera Academy
   <html data-source="demo">     เก็บในเบราว์เซอร์นี้เท่านั้น ใช้ดูตัวอย่าง
   <html data-source="supabase"> ใช้จริงบนเว็บ ทุกอย่างผ่านฟังก์ชัน academy_* ใน supabase/academy.sql */
(function () {
  const SEATS = 10;

  function demoStore() {
    const KEY = 'codera-academy-demo';
    let mem = {};
    const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || mem; } catch (e) { return mem; } };
    const write = s => { mem = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* โหมดส่วนตัว */ } return s; };
    const patch = p => write({ ...read(), ...p });

    const sampleStudents = [
      ['ตัวอย่าง ก', 'ร้านขนมปัง', 7], ['ตัวอย่าง ข', 'ร้านกาแฟ', 7], ['ตัวอย่าง ค', 'เสื้อผ้ามือสอง', 6],
      ['ตัวอย่าง ง', 'สบู่ทำเอง', 4], ['ตัวอย่าง จ', 'ร้านก๋วยเตี๋ยว', 2]
    ].map(([name, shop, done], i) => ({ id: 's' + i, email: `sample${i + 1}@example.com`, name, shop, sells: shop, contact: 'LINE ตัวอย่าง', status: 'confirmed', done, review_ok: true }));
    const L = ['0', '1', '2', '3', '4', '5', '6'];
    const how = { 0: 'aabaa', 1: 'aaaba', 2: 'aabb', 3: 'bcab', 4: 'aab', 5: 'bab', 6: 'ab' };
    const sampleLessons = L.flatMap(l => [...how[l]].map((c, i) => ({
      lesson: l, name: sampleStudents[i].name, follow: { a: 'self', b: 'stuck', c: 'cannot' }[c],
      stuck: { '3b0': 'ภาพที่ได้ สินค้าไม่เหมือนของจริง', '3c1': 'ไม่รู้ว่าต้องแนบรูปตรงไหน', '6b1': 'หาปุ่มป้าย AI ไม่เจอ', '2b2': 'เลือกสีไม่ถูก' }[l + c + i] || ''
    })));
    const sampleFeedback = [
      { name: 'ตัวอย่าง ก', shop: 'ร้านขนมปัง', like: 5, follow: 4, best: '2', fix: '3', change: 'อยากให้คลิปบท 3 ช้าลงอีกนิด', review: 'ข้อความรีวิวจำลอง 1', show: 'shop', photo_ok: true, link: '' },
      { name: 'ตัวอย่าง ข', shop: 'ร้านกาแฟ', like: 4, follow: 3, best: '5', fix: '3', change: 'อยากเห็นตัวอย่างร้านเครื่องดื่ม', review: 'ข้อความรีวิวจำลอง 2', show: 'anon', photo_ok: false, link: '' }
    ];

    return {
      mode: 'demo',
      async me() { const s = read(); return s.email ? { email: s.email } : null; },
      async login() { patch({ email: 'student@example.com' }); return 'in'; },
      async logout() { patch({ email: null }); },
      async seats() {
        const s = read(), used = s.full ? SEATS : (s.student && s.student.status === 'confirmed' ? 1 : 0);
        return { total: SEATS, left: SEATS - used, open: true };
      },
      async join(f) {
        const s = read();
        if (s.student) return s.student.status;
        const status = s.full ? 'waitlist' : 'confirmed';
        patch({ student: { ...f, email: s.email, status, review_ok: true } });
        return status;
      },
      async room() {
        const s = read();
        return { student: s.student || null, progress: s.progress || {}, feedback: s.feedback || null, consult: s.consult || null, videos: {} };
      },
      async saveLesson(id, d) { const s = read(), p = s.progress || {}; patch({ progress: { ...p, [id]: { ...p[id], ...d } } }); },
      async sendFeedback(d) { patch({ feedback: d }); },
      async askConsult(d) { patch({ consult: d }); },
      async withdrawReview() { const s = read(); patch({ student: { ...s.student, review_ok: false } }); },
      async file(name) {
        const r = await fetch('f/' + name); if (!r.ok) throw new Error('no file');
        const data = await r.text();
        const dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null;
        if (dl) { await dl.save({ filename: name, data }); return; }
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'text/markdown' })); a.download = name; a.click();
      },
      async team() {
        const s = read(), me = s.student, out = { students: [...sampleStudents], lessons: [...sampleLessons], feedback: [...sampleFeedback], consults: [] };
        if (me) {
          const pr = Object.entries(s.progress || {});
          out.students.unshift({ ...me, id: 'me', done: pr.filter(([, v]) => v.follow).length });
          pr.filter(([, v]) => v.follow).forEach(([l, v]) => out.lessons.push({ lesson: l, name: me.name, follow: v.follow, stuck: v.stuck || '' }));
          if (s.feedback) out.feedback.unshift({ ...s.feedback, name: me.name, shop: me.shop, review_ok: me.review_ok });
          if (s.consult) out.consults.unshift({ ...s.consult, name: me.name, contact: me.contact });
        }
        return out;
      },
      async setStatus(id, status) { const s = read(); if (id === 'me') patch({ student: { ...s.student, status } }); else { const x = sampleStudents.find(v => v.id === id); if (x) x.status = status; } },
      demo: { isFull: () => !!read().full, toggleFull() { patch({ full: !read().full }); }, reset() { write({}); } }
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
      async login(kind, email) {
        try { sessionStorage.setItem('academy-next', location.hash); } catch (e) { /* ไม่เป็นไร */ }
        if (kind === 'google') { const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back() } }); if (error) throw error; return 'redirect'; }
        const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: back() } }); if (error) throw error; return 'sent';
      },
      async logout() { await sb.auth.signOut(); },
      seats: () => rpc('academy_seats'),
      join: f => rpc('academy_join', { p: f }),
      room: () => rpc('academy_room'),
      saveLesson: (id, d) => rpc('academy_save_lesson', { p_lesson: id, p: d }),
      sendFeedback: d => rpc('academy_send_feedback', { p: d }),
      askConsult: d => rpc('academy_ask_consult', { p: d }),
      withdrawReview: () => rpc('academy_withdraw_review'),
      async file(name) {
        const { data, error } = await sb.storage.from('academy').createSignedUrl(name, 60, { download: true }); if (error) throw error;
        location.assign(data.signedUrl);
      },
      team: () => rpc('academy_team'),
      setStatus: (id, status) => rpc('academy_set_status', { p_id: id, p_status: status })
    };
  }

  window.academyStore = document.documentElement.dataset.source === 'supabase' ? supabaseStore() : demoStore();
})();
