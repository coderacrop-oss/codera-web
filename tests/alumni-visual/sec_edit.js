const visSel=(f,l,cur)=>`<label class="f">${l}<select class="t" data-vis="${f}">${Object.entries(VIS).map(([k,v])=>`<option value="${k}" ${(cur||ME.vis[f]||'cls')===k?'selected':''}>${v}</option>`).join('')}</select></label>`;
const ETABS=[['me','ข้อมูลส่วนตัว'],['edu','การศึกษา รุ่น ห้อง'],['work','การทำงาน'],['biz','ธุรกิจ'],['ct','ช่องทางติดต่อ'],['pv','ความเป็นส่วนตัว']];
const drop=(lab,u,attrs,round)=>`<label class="drop" ${round?'style="aspect-ratio:1;border-radius:50%"':''}>${u?`<img src="${esc(u)}" alt="รูปปัจจุบัน" class="th" style="inset:auto 8px 8px auto;width:40px;height:40px;border-radius:8px">`:''}${ic('up')}<span>${lab}</span><input type="file" accept="image/jpeg,image/png,image/webp" ${attrs}></label>`;
V.edit=()=>{
  const t=S.editTab;let body='';const j=ME.jobs[0]||{},b=ME.biz>=0?BIZ[ME.biz]:null,c=ME.ct,ed=ME.edu.length?ME.edu:[{inst:'',deg:'',end:''}];
  const fn=ME.fn??ME.name.split(' ')[0],ln=ME.ln??ME.name.split(' ').slice(1).join(' ');
  if(t==='me')body=`<div class="fg avr"><div><p class="b sm" style="margin-bottom:6px">รูปโปรไฟล์ 1 รูป</p>${drop('เลือกรูป',ME.avatar&&!/googleusercontent/.test(ME.avatar)?'':'','data-up="avatar"',1)}</div>
    <div class="stackv"><div class="fg"><label class="f">ชื่อ<input class="t" name="fn" required value="${esc(fn)}"></label><label class="f">นามสกุล<input class="t" name="ln" required value="${esc(ln)}"></label></div><label class="f">ชื่อเล่น<input class="t" name="nick" value="${esc(ME.nick)}"></label><label class="f">พาดหัว<span class="h">แสดงใต้ชื่อในทำเนียบ</span><input class="t" name="headline" value="${esc(ME.headline||head(ME))}"></label></div></div>
    <label class="f">เกี่ยวกับ<textarea class="t" name="about">${esc(ME.about)}</textarea></label>
    <p class="note">ไฟล์ JPG PNG หรือ WebP ไม่เกิน 5 MB ระบบย่อและบีบอัดก่อนเก็บ</p>`;
  if(t==='edu')body=`<div class="fg"><label class="f">รุ่น<select class="t" disabled>${GENS.map(g=>`<option ${g===ME.cls?'selected':''}>รุ่น ${g}</option>`).join('')}</select></label>${ROOMS.length?`<label class="f">ห้อง<select class="t" disabled>${ROOMS.map(r=>`<option ${r===ME.room?'selected':''}>ห้อง ${r}</option>`).join('')}</select></label>`:''}</div>
    <p class="note">เปลี่ยนรุ่นหรือห้องแล้วต้องให้ผู้ดูแลยืนยันอีกครั้ง แจ้งประธานรุ่นหรือผู้ดูแลให้แก้ให้</p><div class="sep"></div><h3>การศึกษาต่อ</h3>
    ${ed.map((e,i)=>`<div class="fg" data-edu="${i}"><label class="f">สถาบัน<input class="t" name="inst" value="${esc(e.inst)}"></label><label class="f">วุฒิ<input class="t" name="deg" value="${esc(e.deg)}"></label></div>`).join('')}<button class="btn sm" type="button" style="justify-self:start" data-addedu>+ เพิ่มการศึกษา</button>`;
  if(t==='work')body=`<div class="fg"><label class="f">บริษัท<input class="t" name="co" value="${esc(j.co||ME.co)}"></label><label class="f">ตำแหน่ง<input class="t" name="pos" value="${esc(j.pos||ME.pos)}"></label><label class="f">เริ่มงาน<input class="t" type="month" name="from" value="${esc(j.from||'')}"></label><label class="f">ถึง<span class="h">ว่างไว้ถ้ายังทำอยู่</span><input class="t" type="month" name="to" value="${esc(j.to||'')}"></label></div>
    <label class="f">ความเชี่ยวชาญ<span class="h">เลือกได้สูงสุด 5 ข้อ ใช้ในการค้นหา</span></label><div class="row">${EXP.map(e=>`<button type="button" class="chip" aria-pressed="${ME.exp.includes(e)}" data-tog>${esc(e)}</button>`).join('')}</div>
    <button class="btn sm" type="button" style="justify-self:start" data-addjob>+ เพิ่มประวัติการทำงาน</button>`;
  if(t==='biz')body=`<div class="fg"><label class="f">ชื่อธุรกิจ<input class="t" name="name" value="${esc(b?b[0]:'')}"></label><label class="f">ประเภทธุรกิจ<select class="t" name="cat">${IND.map(i=>`<option ${b&&i===b[1]||!b&&i===ME.ind?'selected':''}>${esc(i)}</option>`).join('')}</select></label></div>
    <label class="f">รายละเอียด<textarea class="t" name="detail">${esc(b?b[2]:'')}</textarea></label>
    <div class="fg"><label class="f">โทรศัพท์ธุรกิจ<input class="t" name="phone" value="${esc(b?b.phone:'')}"></label><label class="f">เว็บไซต์หรือ LINE OA<input class="t" name="web" value="${esc(b?(b.line||b.web):'')}"></label></div>
    <div><p class="b sm" style="margin-bottom:6px">รูปธุรกิจ สูงสุด 3 รูป</p><div class="imgs" style="margin:0">${[0,1,2].map(k=>drop('รูปที่ '+(k+1),b&&b.imgs[k],`data-up="biz${k}"`)).join('')}</div><p class="note" style="margin-top:6px">ไม่เกิน 5 MB ต่อรูป ระบบตรวจชนิดไฟล์และย่อขนาดให้อัตโนมัติ${b?'':' · บันทึกข้อมูลธุรกิจก่อนแล้วจึงเพิ่มรูป'}</p></div>`;
  if(t==='ct')body=`<div class="fg"><label class="f">LINE ID<input class="t" name="line" value="${esc(c.line||'')}"></label><label class="f">เบอร์โทร<input class="t" type="tel" name="phone" value="${esc(c.phone||'')}"></label><label class="f">อีเมลติดต่อ<input class="t" type="email" name="email" value="${esc(c.email||'')}"></label><label class="f">Facebook<input class="t" name="facebook" placeholder="ลิงก์โปรไฟล์" value="${esc(c.facebook||'')}"></label><label class="f">LinkedIn<input class="t" name="linkedin" placeholder="ลิงก์โปรไฟล์" value="${esc(c.linkedin||'')}"></label><label class="f">Instagram<input class="t" name="instagram" placeholder="@ชื่อบัญชี" value="${esc(c.instagram||'')}"></label></div>`;
  if(t==='pv')body=privacyBody();
  return `<div class="g2"><section class="card flush"><div style="padding:18px 20px 0"><span class="eyebrow">EDIT PROFILE</span><h1>แก้ไขโปรไฟล์</h1><p class="muted" style="margin:4px 0 8px">แก้ได้เองทุกส่วน ข้อมูลรุ่นและห้องต้องผ่านผู้ดูแล</p></div>
    <div class="tabs" role="tablist" style="padding:0 12px">${ETABS.map(([k,l])=>`<button role="tab" aria-selected="${t===k}" data-etab="${k}">${l}</button>`).join('')}</div>
    <form class="stackv" id="ef" style="padding:20px">${body}<div class="row savebar"><a class="btn" href="#profile" data-prof="${ME.id}">ยกเลิก</a><button class="btn pri" ${S.saving?'disabled':''}>${S.saving?'กำลังบันทึก…':'บันทึก'}</button></div></form></section>
  <aside class="stackv sticky"><div class="card"><h3>ตัวอย่างที่คนอื่นเห็น</h3><div style="margin-top:12px">${pcard(ME)}</div></div></aside></div>`;
};
const privacyBody=()=>`<p class="muted">เลือกว่าข้อมูลแต่ละอย่างให้ใครเห็นได้ ชื่อ รุ่น และห้องแสดงให้สมาชิกที่ยืนยันตัวตนแล้วเห็นเสมอ</p>
  <div class="fg">${visSel('phone','เบอร์โทร')}${visSel('email','อีเมล')}${visSel('line','LINE')}<label class="f">ประวัติการทำงาน<select class="t" data-vis="jobs"><option value="pub">ทุกคนที่เป็นสมาชิก</option><option value="cls" ${ME.vis.jobs==='cls'?'selected':''}>เฉพาะรุ่นเดียวกัน</option></select></label><label class="f">ข้อมูลธุรกิจ<select class="t" data-vis="biz"><option value="pub">ทุกคนที่เป็นสมาชิก</option><option value="cls" ${ME.vis.biz==='cls'?'selected':''}>เฉพาะรุ่นเดียวกัน</option></select></label><label class="f">แสดงในผลค้นหา<select class="t" data-vis="listed"><option value="1">แสดง</option><option value="0" ${ME.vis.listed===false?'selected':''}>ไม่แสดง</option></select></label></div>
  <div class="lock">${ic('shield')}คนที่ไม่ได้เข้าสู่ระบบจะไม่เห็นข้อมูลสมาชิกใด ๆ</div>`;
// ย่อรูปเป็น JPEG ก่อนส่ง (รูปโปรไฟล์ 512px รูปธุรกิจ 1200px)
function shrink(file,max){return new Promise((ok,no)=>{const im=new Image();im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);let q=.86,d=c.toDataURL('image/jpeg',q);while(d.length>600000&&q>.4){q-=.12;d=c.toDataURL('image/jpeg',q)}ok(d)};im.onerror=()=>no(new Error('อ่านรูปไม่ได้'));im.src=URL.createObjectURL(file)})}
// โปรไฟล์ทั้งชุดในรูปแบบที่ API ต้องการ
function profBody(p){const v=ME.vis,c=ME.ct;
  return Object.assign({fn:ME.fn??ME.name.split(' ')[0],ln:ME.ln??ME.name.split(' ').slice(1).join(' '),nick:ME.nick||'',city:ME.city||'',about:ME.about||'',headline:ME.headline||'',listed:v.listed!==false,
    title:(ME.jobs[0]||{}).pos||ME.pos,company:(ME.jobs[0]||{}).co||ME.co,visibility:{jobs:V2API[v.jobs||'pub'],biz:V2API[v.biz||'pub']},
    contacts:Object.keys(CTL).filter(k=>c[k]).map(k=>({kind:k,value:c[k],visibility:V2API[v[k]||'cls']}))},p||{})}
function saveEdit(form){const f=new FormData(form),g=k=>(f.get(k)||'').toString().trim(),t=S.editTab;let p;
  if(t==='me')p=act('profile',profBody({fn:g('fn'),ln:g('ln'),nick:g('nick'),headline:g('headline'),about:g('about')}),'บันทึกแล้ว');
  if(t==='edu'){const rows=[...form.querySelectorAll('[data-edu]')].map(r=>({inst:r.querySelector('[name=inst]').value.trim(),deg:r.querySelector('[name=deg]').value.trim()})).filter(x=>x.inst);p=act('edu',{edu:rows},'บันทึกแล้ว')}
  if(t==='work'){const exp=[...form.querySelectorAll('[data-tog][aria-pressed=true]')].map(b=>b.textContent).slice(0,5),j0={company:g('co'),title:g('pos'),start:g('from'),end:g('to'),current:!g('to'),industry:(ME.jobs[0]||{}).ind||ME.ind||''};
    const rest=ME.jobs.slice(1).map(j=>({company:j.co,title:j.pos,industry:j.ind,start:j.from,end:j.to,current:j.cur}));
    p=act('profile',profBody({title:j0.title,company:j0.company,jobs:[j0,...(S.newJob?[]:[]),...rest],expertise:exp}),'บันทึกแล้ว')}
  if(t==='biz'){if(!g('name')){toast('ใส่ชื่อธุรกิจ');return}const w=g('web'),isWeb=/^https?:\/\/|\.\w{2,}(\/|$)/.test(w)&&!w.startsWith('@');
    p=act('bizSave',{id:ME.biz>=0?BIZ[ME.biz].id:undefined,name:g('name'),category:g('cat'),detail:g('detail'),phone:g('phone'),website:isWeb?w:'',lineOa:isWeb?'':w,visibility:V2API[ME.vis.biz||'pub']},'บันทึกธุรกิจแล้ว')}
  if(t==='ct'){const ct={};Object.keys(CTL).forEach(k=>{if(g(k))ct[k]=g(k)});const o=ME.ct;ME.ct=ct;const body=profBody();ME.ct=o;p=act('profile',body,'บันทึกแล้ว')}
  if(t==='pv'){const v={},ct={};form.querySelectorAll('[data-vis]').forEach(s=>{const k=s.dataset.vis;if(k==='listed')return;if(['jobs','biz'].includes(k))v[k]=V2API[s.value];else ct[k]=V2API[s.value]});
    p=act('vis',{v,ct,listed:form.querySelector('[data-vis=listed]').value==='1'},'บันทึกการตั้งค่าแล้ว')}
  if(p){S.saving=1;render();p.finally(()=>{S.saving=0;render()})}
}

