const GL='<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>';
const sidList=(id,g)=>{const any=String(id||'').length>0;return `<ul class="chk" id="sidchk">${sidChecks(id,g).map(c=>`<li class="${!any?'':c[1]?'ok':'no'}">${any&&c[1]?'✓':'•'} ${esc(c[0])}</li>`).join('')}</ul>`};
const needOtp=()=>ORG.otp&&R.how==='sid'&&entryY(R.gen)>=ORG.recentFrom;
V.login=()=>{
  const step=!user?0:S.reg||1,err=ERR||R.err?`<p class="pill p-bad" role="alert" style="justify-self:start">${esc(ERR||R.err)}</p>`:'';
  const steps=n=>`<div class="steps"><div ${n===1?'class="on"':''}><b>ข้อมูลพื้นฐาน</b></div><div ${n===2?'class="on"':''}><b>ยืนยันตัวตน</b></div><div ${n===3?'class="on"':''}><b>รอผู้ดูแลตรวจ</b></div></div>`;
  const gens=[...Array(Math.max(1,new Date().getFullYear()+543-(ORG.base||2535)))].map((_,i)=>i+1).reverse();
  if(step===1&&!R.gen)R.gen=gens[3]||gens[0]||1;
  const right=step===0?`
    <div><h1>เข้าสู่ระบบ</h1><p class="muted" style="margin-top:6px">ใช้บัญชี Google แล้วยืนยันว่าเป็นศิษย์เก่าครั้งเดียว</p></div>
    <form class="stackv" id="lf"><label class="f">รหัสองค์กร<input class="t" id="orgc" required autocomplete="organization" placeholder="เช่น CSCU" value="${esc(ORGC)}" style="text-transform:uppercase"></label>
    <div class="row between"><label class="row sm"><input type="checkbox" id="orgkeep" checked> จำองค์กรนี้ไว้</label><button type="button" class="lnk sm" data-orghelp>ไม่รู้รหัสองค์กร</button></div>
    ${err}<button class="btn gbtn" type="submit">${GL}เข้าสู่ระบบด้วย Google</button><p class="gnote">ระบบจะพาไปเลือกบัญชี Google แล้วกลับมาที่หน้านี้</p></form>
    <div class="sep"></div><p class="sm">ยังไม่มีบัญชี <button class="lnk" data-signup>สมัครสมาชิกศิษย์เก่า</button></p>`
  :step===1?`${steps(1)}
    <h1>สมัครสมาชิก</h1><p class="sm muted">${esc(ORG.name||ORGC)} · ${esc(user.email||'')} · <button type="button" class="lnk" data-out>ใช้บัญชีอื่น</button></p>
    <form class="stackv" id="rf"><div class="fg"><label class="f">ชื่อ<input class="t" id="rfn" required value="${esc(R.fn)}"></label><label class="f">นามสกุล<input class="t" id="rln" required value="${esc(R.ln)}"></label></div>
    <div class="row chips" role="tablist">${[['sid',(ORG.idLabel||'รหัสสมาชิก')],['code','รหัสจากผู้นำรุ่น']].map(([k,l])=>`<button type="button" class="chip" aria-pressed="${R.how===k}" data-how="${k}">${esc(l)}</button>`).join('')}</div>
    ${R.how==='code'?`<label class="f">รหัสจากผู้นำรุ่น<span class="h">ขอจากประธานรุ่นของคุณ ใช้ได้ครั้งเดียว อายุ 7 วัน เข้าใช้ได้ทันที</span><input class="t" id="rcode" required autocomplete="off" placeholder="เช่น CS29-7KQ4" value="${esc(R.code)}" style="text-transform:uppercase"></label>`
    :`<div class="fg"><label class="f">รุ่น<select class="t" id="rgen">${gens.map(g=>`<option value="${g}" ${g===R.gen?'selected':''}>รุ่น ${g} · ${esc(ORG.yearLabel||'เข้าปี')} ${(ORG.yearOffset??ORG.base)+g}</option>`).join('')}</select></label>${ORG.rooms?`<label class="f">ห้อง<select class="t" id="rroom">${[...Array(ORG.rooms)].map((_,i)=>`<option value="${i+1}" ${R.room===i+1?'selected':''}>ห้อง ${i+1}</option>`).join('')}</select></label>`:''}</div>
    <label class="f">${esc(ORG.idLabel||'รหัสสมาชิก')}<span class="h">ใช้เทียบกับรายชื่อศิษย์เก่าที่สมาคมนำเข้า ตรงกันเข้าใช้ได้ทันที ไม่ตรงผู้ดูแลตรวจให้</span><input class="t" id="rsid" inputmode="numeric" required value="${esc(R.sid)}"></label>${sidList(R.sid,R.gen)}`}
    <label class="row sm" style="align-items:flex-start;flex-wrap:nowrap"><input type="checkbox" id="ragree" required style="margin-top:4px" ${R.agree?'checked':''}> <span>ฉันอ่านและยอมรับ <a href="terms.html?org=${encodeURIComponent(ORGC)}" target="_blank" rel="noopener">เงื่อนไขการใช้งาน</a> และ <a href="privacy.html?org=${encodeURIComponent(ORGC)}" target="_blank" rel="noopener">นโยบายความเป็นส่วนตัว</a> ยินยอมให้สมาคมใช้ข้อมูลเพื่อยืนยันตัวตนและแสดงในทำเนียบ</span></label>${err}
    <div class="row"><button type="button" class="btn" data-out>ย้อนกลับ</button><button class="btn pri" type="submit" ${R.busy?'disabled':''}>${R.busy?'กำลังส่ง…':'ถัดไป'}</button></div></form>`
  :step===2?`${steps(2)}
    <h1>ใส่รหัสยืนยัน</h1><p class="muted">ส่งรหัส 6 หลักไปที่อีเมล ${esc(R.sid+'@'+(ORG.otpDomain||''))} แล้ว รหัสมีอายุ 10 นาที</p>
    <form class="stackv" id="of"><div class="otp">${[...Array(6)].map(()=>'<input class="t" maxlength="1" inputmode="numeric" aria-label="ตัวเลขรหัส">').join('')}</div>${err}
    <p class="sm muted">ไม่ได้รับรหัส <button type="button" class="lnk" data-otp>ส่งอีกครั้ง</button></p>
    <div class="row"><button type="button" class="btn" data-reg="1">ย้อนกลับ</button><button class="btn pri" type="submit" ${R.busy?'disabled':''}>ยืนยัน</button></div></form>`
  :`${steps(3)}
    <h1>ส่งคำขอแล้ว</h1><p class="muted">ประธานรุ่นหรือผู้ดูแลจะตรวจว่าตรงกับรายชื่อศิษย์เก่า เมื่ออนุมัติแล้วเข้าใช้ได้ทันที ${ORG.status==='SUSPENDED'?'· บัญชีนี้ถูกระงับ ติดต่อผู้ดูแล':''}</p>
    <div class="row"><button class="btn" data-out>ออกจากระบบ</button><button class="btn pri" data-reload>ตรวจสถานะอีกครั้ง</button></div>`;
  return `<div class="auth"><section class="art"><div class="logo alog"><span class="m">${$('.logo .m').innerHTML}</span><span class="lt"><b>${esc(SNAP?ORG.short:(ORGC||'Alumni Community'))}</b><small>${SNAP&&ORG.name?esc(ORG.name):'ทำเนียบศิษย์เก่า'}</small></span></div>
    <div class="stackv"><h1>หาเพื่อนร่วมรุ่น<br>เจอได้ใน <em>ไม่กี่คลิก</em></h1><p style="color:#3a3a36;max-width:44ch;font-size:18px">ทำเนียบศิษย์เก่าที่ค้นได้ตามรุ่น ห้อง บริษัท และธุรกิจ คุณเลือกเองว่าจะเปิดข้อมูลไหนให้ใคร</p></div>
    <figure class="hph"><img src="/alumni/app/img/cover-2.jpg" alt="เพื่อนร่วมรุ่นมาเจอกัน"></figure><div class="yb" aria-hidden="true">${[1,2,3,4,5,6].map(k=>`<i><img src="/alumni/app/img/avatar-0${k}.jpg" alt=""></i>`).join('')}<span class="sm muted">ศิษย์เก่าที่ยืนยันตัวตนแล้ว</span></div></section>
    <section class="frm">${right}</section></div>`;
};


// เงื่อนไขฉบับใหม่: สมาชิกเดิมต้องกดยอมรับก่อนใช้งานต่อ
V.terms=()=>`<div class="auth"><div class="card stackv" style="max-width:560px">
  <div><span class="eyebrow">ก่อนใช้งานต่อ</span><h1>เงื่อนไขการใช้งานและ<em>ความเป็นส่วนตัว</em></h1></div>
  <p>${esc(ORG.name||ORGC)} ใช้ระบบนี้เก็บข้อมูลศิษย์เก่าเพื่อทำทำเนียบ ติดต่อกันในหมู่สมาชิก และส่งข่าวสาร กรุณาอ่านและกดยอมรับก่อนใช้งาน</p>
  <ul class="sm" style="margin:0;padding-left:20px;display:grid;gap:4px"><li>สมาชิกที่ยืนยันตัวตนแล้วเท่านั้นที่เห็นข้อมูลในทำเนียบ และคุณเลือกเองได้ว่าข้อมูลไหนใครเห็น</li><li>คุณดาวน์โหลดข้อมูลของตัวเองหรือลบบัญชีได้ทุกเมื่อที่หน้า ความเป็นส่วนตัว</li><li>ห้ามนำข้อมูลสมาชิกไปใช้ขายของ ส่งสแปม หรือเปิดเผยต่อบุคคลภายนอก</li></ul>
  <p class="sm"><a href="terms.html?org=${encodeURIComponent(ORGC)}" target="_blank" rel="noopener">อ่านเงื่อนไขการใช้งานฉบับเต็ม</a> · <a href="privacy.html?org=${encodeURIComponent(ORGC)}" target="_blank" rel="noopener">อ่านนโยบายความเป็นส่วนตัวฉบับเต็ม</a></p>
  <label class="row sm" style="align-items:flex-start;flex-wrap:nowrap"><input type="checkbox" id="tagree" style="margin-top:4px"> ฉันอ่านและยอมรับเงื่อนไขการใช้งานและนโยบายความเป็นส่วนตัว ฉบับวันที่ ${esc(((SNAP||{}).terms||{}).version||'')}</label>
  <div class="row"><button class="btn" data-out>ออกจากระบบ</button><button class="btn pri" data-terms>ยอมรับและใช้งานต่อ</button></div></div></div>`;
