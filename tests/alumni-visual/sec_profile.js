const CTL={line:['chat','LINE'],email:['mail','อีเมล'],phone:['phone','เบอร์โทร'],facebook:['globe','Facebook'],linkedin:['globe','LinkedIn'],instagram:['globe','Instagram']};
V.profile=()=>{
  const m=M.find(x=>x.id===S.prof)||ME,mine=m.id===ME.id;
  let peers=M.filter(x=>x.cls===m.cls&&x.room===m.room&&x.id!==m.id&&x.st==='ok');if(peers.length<3)peers=peers.concat(M.filter(x=>x.cls===m.cls&&x.room!==m.room&&x.st==='ok'&&x.id!==m.id));peers=peers.slice(0,5);
  const ctRow=(f,icn,label,val)=>val?`<div class="r">${ic(icn)}<div><p class="sm muted">${label}</p><p class="b">${esc(val)}</p></div>${mine?`<span class="vis">${ic(m.vis[f]==='hide'?'lock':'globe')}${VIS[m.vis[f]]||VIS.cls}</span>`:''}</div>`:mine?`<div class="lock">${ic('edit')}ยังไม่ได้ใส่${label} <a href="#edit" data-etab-go="ct" class="lnk">เพิ่ม</a></div>`:`<div class="lock">${ic('lock')}${label} ซ่อนตามการตั้งค่าของเจ้าของ</div>`;
  const b=m.biz>=0?BIZ[m.biz]:null;
  const lg=t=>esc(String(t||'').slice(0,2));
  const extra=['facebook','linkedin','instagram'].filter(k=>m.ct[k]);
  return `<div class="g2"><section class="stackv">
    <div class="card flush ph-card"><div class="cover xl ${'k'+(Math.abs(m.id)%3+1)}"></div><div class="in">${av(m)}
      <div class="row between" style="align-items:flex-start;margin-top:10px"><div><h1>${esc(m.name)}</h1>${m.co||m.pos?`<p style="font-size:17px;margin-top:4px">${esc(head(m))}</p>`:''}
      <p class="sm muted row" style="gap:6px;margin-top:6px">${m.city?`${ic('pin','style="width:16px;height:16px"')}${esc(m.city)} · `:''}<span class="pill p-ok">รุ่น ${m.cls}${rm(m)}</span>${m.st!=='ok'?` <span class="pill ${m.st==='off'?'p-bad':'p-wait'}">${m.st==='off'?'ระงับ':'รอตรวจ'}</span>`:''}</p></div>
      <div class="row acts">${mine?`<a class="btn pri" href="#edit">${ic('edit','style="width:16px;height:16px"')}แก้ไขโปรไฟล์</a><a class="btn" href="#privacy">ความเป็นส่วนตัว</a>${ADMIN?`<a class="btn ink m-only" href="#admin">${ic('shield')}หลังบ้านผู้ดูแล</a>`:''}`:`<button class="btn pri" data-contact="${m.id}">ติดต่อ</button><button class="btn" data-q="cls" data-v="${m.cls}">ดูเพื่อนรุ่นนี้</button>`}</div></div></div></div>
    <div class="card sec"><h2>เกี่ยวกับ</h2><p class="muted">${m.about?esc(m.about):mine?'ยังไม่ได้เขียน เล่าสั้น ๆ ว่าทำอะไรอยู่และยินดีช่วยเพื่อนเรื่องไหน':'ยังไม่ได้เขียนแนะนำตัว'}</p></div>
    ${m.jobs.length||m.bizRoles.length||mine?`<div class="card sec"><h2>ประสบการณ์ทำงาน</h2><div class="tl">${m.bizRoles.map(r=>`
      <button class="it bzr" data-biz="${r.b}"><span class="lg">${lg(BIZ[r.b][0])}</span><div><p class="b">${esc(r.role)}</p><p class="sm">${esc(BIZ[r.b][0])} <span class="pill p-n">${r.own?'ธุรกิจของตัวเอง':'ธุรกิจร่วม'}</span></p><p class="sm muted">${esc(BIZ[r.b][1])} · ปัจจุบัน</p></div></button>`).join('')}${m.jobs.map(j=>`
      <div class="it"><span class="lg">${lg(j.co)}</span><div><p class="b">${esc(j.pos)}</p><p class="sm">${esc(j.co)}</p>${j.when?`<p class="sm muted">${esc(j.when)}</p>`:''}</div></div>`).join('')||(m.bizRoles.length?'':'<p class="sm muted">ยังไม่ได้ใส่ประวัติการทำงาน</p>')}</div></div>`:''}
    <div class="card sec"><h2>การศึกษา</h2><div class="tl">
      <div class="it"><span class="lg" style="background:var(--leaf);color:#141414">${esc(String(ORG.school||'').slice(0,1))}</span><div><p class="b">${esc(ORG.school)}</p><p class="sm">${ORG.level?esc(ORG.level)+' · ':''}รุ่น ${m.cls}${rm(m,1)}</p><p class="sm muted">${yl(m.cls)}</p></div></div>${m.edu.map(e=>`
      <div class="it"><span class="lg">${lg(e.inst)}</span><div><p class="b">${esc(e.inst)}</p><p class="sm">${esc(e.deg)}</p>${e.end?`<p class="sm muted">จบปี ${esc(e.end)}</p>`:''}</div></div>`).join('')}</div></div>
    ${b?`<div class="card sec"><div class="row between"><h2>ธุรกิจ</h2><span class="pill p-n">${esc(b[1])}</span></div><p class="b" style="font-size:17px">${esc(b[0])}</p><p class="muted">${esc(b[2])}</p>
      ${b.imgs.length?`<div class="imgs">${BIZ[m.biz].imgs.map((u,k)=>`<img src="${esc(u)}" alt="ภาพธุรกิจ ${k+1}" loading="lazy">`).join('')}</div>`:''}</div>`:''}
    ${m.exp.length?`<div class="card sec"><h2>ความเชี่ยวชาญ</h2><div class="row">${m.exp.map(e=>`<span class="chip" style="cursor:default">${esc(e)}</span>`).join('')}</div></div>`:''}
  </section>
  <aside class="stackv sticky"><div class="card sec"><h2>ช่องทางติดต่อ</h2><div class="ct">
    ${ctRow('line','chat','LINE',m.ct.line)}${ctRow('email','mail','อีเมล',m.ct.email)}${ctRow('phone','phone','เบอร์โทร',m.ct.phone)}${extra.map(k=>ctRow(k,'globe',CTL[k][1],m.ct[k])).join('')}</div></div>
    <div class="card"><h3>เพื่อนรุ่น ${m.cls}</h3><div class="ct" style="margin-top:12px">${peers.map(p=>`<a href="#profile" data-prof="${p.id}" class="row" style="text-decoration:none;flex-wrap:nowrap">${av(p,40).replace('border:','')}<span><span class="b sm">${esc(p.name)}</span><br><span class="sm muted">${esc(p.pos)}</span></span></a>`).join('')||'<p class="sm muted">ยังไม่มีเพื่อนในห้องนี้ลงทะเบียน</p>'}</div></div>
    </aside></div>`;
};

