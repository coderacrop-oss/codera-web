/* ---------- router ---------- */
function render(){
  let h=(location.hash||'#home').slice(1);if(!V[h])h='home';
  const inApp=user&&SNAP&&S.reg===0&&ME.id>=0;
  if(LOADING&&user){$('#top').hidden=true;$('#tabbar').hidden=true;$('#view').className='';$('#view').innerHTML='<div class="loadv"><p>กำลังโหลด…</p></div>';return}
  if(!inApp)h='login';else if(SNAP.terms&&SNAP.terms.accepted===false)h='terms';else if(h==='login'||h==='terms')h='home';
  if(h==='admin'&&!ADMIN)h='home';
  const auth=h==='login'||h==='terms';$('#top').hidden=auth;$('#tabbar').hidden=auth;
  $('#view').className=auth?'':'page';
  const cur=h==='edit'||h==='privacy'?'profile':h==='profile'&&S.prof!==ME.id?'directory':h;
  $('#nav').innerHTML=navHtml(cur);$('#tabbar').innerHTML=navHtml(cur,1);
  $('#view').innerHTML=V[h]();
  const oc=document.getElementById('ocsel');if(oc){const b=$('#oc');const r=oc.getBoundingClientRect(),q=b.getBoundingClientRect();b.scrollLeft+=r.left-q.left-q.width/2+r.width/2}
  const sa=document.querySelector('.side [aria-current=true]');if(sa){const sd=sa.parentElement;sd.scrollLeft=sa.offsetLeft-sd.clientWidth/2+sa.offsetWidth/2}
  $('#view').style.animation='none';void $('#view').offsetWidth;$('#view').style.animation='';
}
const go=h=>{if(location.hash==='#'+h)render();else location.hash=h;window.scrollTo(0,0)};
addEventListener('hashchange',()=>{render();window.scrollTo(0,0)});

/* ---------- events ---------- */
document.addEventListener('click',e=>{
  const t=e.target.closest('[data-prof],[data-q],[data-pg],[data-contact],[data-biz],[data-bt],[data-cl],[data-room],[data-adm],[data-st],[data-etab],[data-etab-go],[data-reg],[data-close],[data-tog],[data-gv],[data-exp],[data-go-groups],[data-how],[data-out],[data-reload],[data-otp],[data-apg],[data-invite],[data-newcode],[data-gedit],[data-lead],[data-addedu],[data-addjob],[data-signout],[data-orghelp],[data-signup],#clr');
  if(!t)return;
  const d=t.dataset;
  if(d.prof!==undefined){S.prof=+d.prof;if(t.closest('.modal'))closeModal();if(location.hash==='#profile'){e.preventDefault();render();scrollTo(0,0)}else if(t.tagName!=='A')location.hash='profile';return}
  if(d.etabGo){S.editTab=d.etabGo;return}
  if(d.q){S.flt={q:'',cls:'',room:'',co:'',ind:'',exp:''};S.flt[d.q]=d.q==='cls'||d.q==='room'?+d.v:d.v;if(d.q==='room')S.flt.cls=ME.cls;S.pg=1;go('directory');return}
  if(d.pg){S.pg=+d.pg;render();scrollTo(0,0);return}
  if(d.apg){S.apg=+d.apg;render();return}
  if(t.id==='clr'){S.flt={q:'',cls:'',room:'',co:'',ind:'',exp:''};S.pg=1;render();return}
  if(d.contact){const m=M[+d.contact],ks=Object.keys(CTL).filter(k=>m.ct[k]);openModal(`<div class="row between"><h2>ติดต่อ ${esc(m.name)}</h2><button class="btn ghost sm" data-close aria-label="ปิด">${ic('x')}</button></div><p class="muted sm">แสดงเฉพาะช่องทางที่เจ้าของเปิดให้คุณเห็น</p><div class="ct" style="margin-top:14px">${ks.map(f=>`<div class="r">${ic(CTL[f][0])}<b>${esc((f==='line'?'LINE ':'')+m.ct[f])}</b><button class="btn sm" data-copy>คัดลอก</button></div>`).join('')}${['line','email','phone'].filter(f=>!m.ct[f]).map(f=>`<div class="lock">${ic('lock')}${CTL[f][1]} ซ่อนไว้</div>`).join('')}</div><p class="note" style="margin-top:14px">ระบบไม่มีแชทในตัว ติดต่อผ่านช่องทางของสมาชิกโดยตรง</p>`);return}
  if(d.biz){bizModal(+d.biz);return}
  if(d.bt!==undefined){S.bizType=d.bt;render();return}
  if(d.cl){S.cl=S.cl===+d.cl?0:+d.cl;S.room=0;render();return}
  if(d.room){S.room=S.room===+d.room?0:+d.room;render();return}
  if(d.adm){S.adm=d.adm;S.bcNew=0;S.cpNew=0;render();return}
  if(d.st){const[id,s]=d.st.split(':'),m=M[+id];
    if(s==='ok'||s==='no')act('decide',{userId:m.user,approve:s==='ok'},s==='ok'?'อนุมัติแล้ว':'ปฏิเสธคำขอแล้ว');
    else act('memberAdmin',{memberId:m.uid,op:s==='off'?'suspend':'activate'},s==='off'?'ระงับบัญชีแล้ว':'เปิดใช้บัญชีแล้ว');return}
  if(d.etab){S.editTab=d.etab;if(location.hash==='#privacy')location.hash='edit';else render();return}
  if(d.reg){S.reg=+d.reg;R.err='';render();return}
  if(d.how){R.how=d.how;R.err='';render();return}
  if(d.out!==undefined||d.signout!==undefined){signOut();return}
  if(d.orghelp!==undefined){toast('ขอรหัสองค์กรจากประธานรุ่นหรือสมาคมศิษย์เก่าของคุณ');return}
  if(d.signup!==undefined){const f=$('#lf');if(f.reportValidity())f.requestSubmit();return}
  if(d.reload!==undefined){LOADING=true;render();load();return}
  if(d.otp!==undefined){api('otpSend',{gen:R.gen,sid:R.sid}).then(()=>toast('ส่งรหัสใหม่แล้ว'),e=>toast(e.message));return}
  if(d.close!==undefined){closeModal();return}
  if(d.tog!==undefined){const on=t.getAttribute('aria-pressed')!=='true';if(on&&t.parentElement.querySelectorAll('[aria-pressed=true]').length>=5){toast('เลือกได้สูงสุด 5 ข้อ');return}t.setAttribute('aria-pressed',on);return}
  if(d.gv){S.gv=d.gv;render();return}
  if(d.exp!==undefined){
    if(d.exp==='cp'){const c=CP[S.cp],L=(c.t==='สปอนเซอร์'?SPON.map(s=>({who:s.name,amt:s.amt,doc:s.doc,st:s.st})):PAY).filter(p=>p.cp===undefined||p.cp===S.cp);download(`campaign-${S.cp+1}.csv`,toCsv(L,[['who','ชื่อ'],['type','ประเภท'],['amt','ยอด (บาท)'],['method','ช่องทาง'],['st','สถานะ'],['doc','เลขเอกสาร'],['ed','e-Donation']]));return}
    api('export',{}).then(r=>{const g=$('#xg')?.value,s=$('#xs')?.value;const rows=r.rows.filter(x=>(!g||String(x.gen)===g)&&(!s||x.status===s));download(`members-${ORGC}.csv`,toCsv(rows,Object.keys(rows[0]||{fn:1}).map(k=>[k,k])));toast(`ส่งออก ${rows.length} แถว`)},e=>toast(e.message));return}
  if(d.goGroups!==undefined){S.cl=ME.cls;S.room=ME.room;go('groups');return}
  if(d.invite!==undefined){inviteModal();return}
  if(d.newcode!==undefined){const g=+$('#ivg').value;api('newCode',{gen:g}).then(r=>{$('#ivout').innerHTML=`<div class="r" style="display:flex;gap:8px;align-items:center"><b style="font-family:var(--mono);font-size:22px">${esc(r.code)}</b><button class="btn sm" data-copy>คัดลอก</button></div><p class="sm muted">ลิงก์สมัคร: ${esc(location.origin+location.pathname+'?org='+ORGC+'&code='+r.code)}</p>`},e=>toast(e.message));return}
  if(d.gedit){genModal(+d.gedit);return}
  if(d.lead){const[id,on]=d.lead.split(':');closeModal();act('setLeader',{memberId:M[+id].uid,on:on==='1'},on==='1'?'ตั้งประธานรุ่นแล้ว':'ถอดสิทธิ์แล้ว');return}
  if(d.addedu!==undefined){const f=t.previousElementSibling,n=f.cloneNode(true);n.dataset.edu=+f.dataset.edu+1;n.querySelectorAll('input').forEach(i=>i.value='');t.before(n);n.querySelector('input').focus();return}
  if(d.addjob!==undefined){toast('บันทึกงานปัจจุบันก่อน แล้วงานเดิมจะย้ายไปเป็นประวัติ');const f=$('#ef');['co','pos','from','to'].forEach(k=>{const i=f.querySelector(`[name=${k}]`);if(i)i.value=''});ME.jobs.unshift({});S.newJob=1;return}
});
document.addEventListener('click',e=>{const t=e.target.closest('[data-bcnew],[data-aud],[data-cp],[data-payid],[data-edon],[data-doc],[data-bcsend],[data-bctest],[data-bcok],[data-bcgo],[data-cpnew],[data-bcfrom],[data-donate],[data-news]');if(!t)return;const d=t.dataset;
  if(d.bcnew!==undefined){e.preventDefault();S.adm='bc';S.bcNew=+d.bcnew;if(S.bcNew)S.bc=newDraft(OWNER?{}:{a:[...(ORG.leads||[])]});render();scrollTo(0,0);return}
  if(d.bcfrom!==undefined){e.preventDefault();const c=CP[+d.bcfrom];S.adm='bc';S.bcNew=1;S.bc=newDraft({s:c.n,body:'สวัสดี {ชื่อ} รุ่น {รุ่น} สมาคมเปิดแคมเปญ "'+c.n+'" เป้าหมาย '+baht(c.goal)+' บาท ร่วมสนับสนุนได้ที่หน้าแรกของระบบ',btn:c.t==='สปอนเซอร์'?'ดูแพ็กเกจ':'ร่วมบริจาค',link:location.origin+location.pathname+'?org='+ORGC,img:c.img,campaignId:c.id});go('admin');return}
  if(d.aud!==undefined){const c=+d.aud,b=S.bc;b.grp='';b.a=c?(b.a.includes(c)?b.a.filter(x=>x!==c):[...b.a,c]):[];render();return}
  if(d.cp!==undefined){S.cp=+d.cp;render();return}
  if(d.cpnew!==undefined){S.cpNew=+d.cpnew;const e2=new Date(Date.now()+60*864e5);S.cpf={n:'',t:'บริจาค',goal:100000,end:e2.toISOString().slice(0,10),d:''};render();scrollTo(0,0);return}
  if(d.payid!==undefined){t.disabled=true;act('payConfirm',{id:d.payid},r=>`ยืนยันยอดแล้ว ออกเอกสาร ${r.number||''}`);return}
  if(d.edon!==undefined){act('eDonation',{id:d.edon},'บันทึก e-Donation แล้ว');return}
  if(d.doc!==undefined){const w=open('','_blank');api('receiptUrl',{id:d.doc}).then(r=>{if(w)w.location=r.url;else location.href=r.url}).catch(e=>{if(w)w.close();toast(e.message)});return}
  if(d.bctest!==undefined){const b=S.bc;if(!b.s.trim()){toast('ใส่หัวข้อก่อนส่งทดสอบ');return}api('bcTest',{s:b.s,body:b.body}).then(r=>toast(r.mail?'ส่งตัวอย่างไปที่อีเมลของคุณแล้ว':'ยังไม่ได้ตั้งค่าอีเมล ดูตัวอย่างในกล่องด้านบนแทน'),e=>toast(e.message));return}
  if(d.bcsend!==undefined){const b=S.bc,ch=Object.keys(b.ch);if(!b.s.trim()||!b.body.trim()){toast('ใส่หัวข้อและข้อความก่อนส่ง');document.querySelector(b.s.trim()?'[data-bcf=body]':'[data-bcf=s]').focus();return}if(!ch.length){toast('เลือกช่องทางอย่างน้อย 1 ช่องทาง');return}
    const {ok}=audCount(b),big=ok>500;
    openModal(`<div class="grab"></div><h2>ยืนยันการส่ง</h2><div class="rcpt"><p><b>${esc(b.s)}</b></p><p class="sm">ถึง ${esc(audLabel(b))} · <b>${baht(ok)} คน</b><br>ทาง ${ch.join(' · ')}<br>${b.when==='at'?'ตั้งเวลา '+b.at.replace('T',' '):'ส่งทันที'}</p></div>${big?'<p class="note" style="margin-top:10px">ผู้รับเกิน 500 คน ข้อความจะไปรอให้ผู้ดูแลอีกคนอนุมัติก่อนส่ง</p>':''}<div class="sheet-act"><button class="btn" data-close>กลับไปแก้</button><button class="btn pri" data-bcgo>${big?'ส่งขออนุมัติ':b.when==='at'?'ตั้งเวลาส่ง':'ส่งเลย'}</button></div>`);return}
  if(d.bcgo!==undefined){const b=S.bc;t.disabled=true;api('bcSave',{s:b.s,body:b.body,btn:b.btn,link:b.link,ch:Object.keys(b.ch),a:b.a,room:b.room,grp:b.grp,when:b.when,at:b.at,campaignId:b.campaignId}).then(r=>{S.bcNew=0;closeModal();toast(r.status==='approval'?'ส่งขออนุมัติแล้ว':r.status==='scheduled'?'ตั้งเวลาส่งแล้ว':`ส่งถึง ${baht(r.n)} คนแล้ว`);return load()}).catch(e=>{t.disabled=false;toast(e.message)});return}
  if(d.bcok!==undefined){act('bcApprove',{id:BCS[+d.bcok].id},r=>`อนุมัติและส่งถึง ${baht(r.n)} คนแล้ว`);return}
  if(d.donate!==undefined){openModal(donateSheet(+d.donate));return}
  if(d.news!==undefined){const n=NEWS[+d.news];if(n&&/^https:\/\//.test(n.link))open(n.link,'_blank','noopener');return}
});
document.addEventListener('click',e=>{const t=e.target.closest('[data-mydata],[data-delme],[data-delgo]');if(!t)return;const d=t.dataset;
  if(d.mydata!==undefined){t.disabled=true;api('myData').then(r=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(r,null,2)],{type:'application/json'}));a.download='my-alumni-data.json';document.body.appendChild(a);a.click();a.remove();toast('ดาวน์โหลดข้อมูลแล้ว')}).catch(e=>toast(e.message)).finally(()=>t.disabled=false);return}
  if(d.delme!==undefined){openModal(`<div class="grab"></div><h2>ลบบัญชีของคุณ</h2><p class="sm">ระบบจะลบชื่อ รูป ช่องทางติดต่อ งาน และธุรกิจของคุณออกจากทำเนียบทันที และนำออกจากรายชื่อรับข่าว ประวัติบริจาคและใบเสร็จจะเก็บต่อตามกฎหมายภาษี กู้คืนไม่ได้</p><label class="f">พิมพ์คำว่า “ลบบัญชี” เพื่อยืนยัน<input class="t" id="delc" autocomplete="off"></label><div class="sheet-act"><button class="btn" data-close>ยกเลิก</button><button class="btn danger" data-delgo>ลบบัญชีถาวร</button></div>`);return}
  if(d.delgo!==undefined){const c=($('#delc')||{}).value||'';if(c.trim()!=='ลบบัญชี'){toast('พิมพ์คำว่า ลบบัญชี ให้ตรงก่อน');return}t.disabled=true;api('deleteMe',{confirm:c.trim()}).then(()=>{closeModal();toast('ลบบัญชีแล้ว');signOut()}).catch(e=>{t.disabled=false;toast(e.message)});return}
});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset.newsch){act('consent',{granted:t.checked,ch:t.dataset.newsch},t.checked?'เปิดรับข่าวแล้ว':'ปิดรับข่าวแล้ว').catch(()=>{t.checked=!t.checked})}});
document.addEventListener('click',e=>{const t=e.target.closest('[data-terms]');if(!t)return;
  if(!$('#tagree').checked){toast('ติ๊กยอมรับก่อน');return}t.disabled=true;
  api('acceptTerms',{version:SNAP.terms.version}).then(()=>{toast('ขอบคุณครับ');location.hash='home';return load()}).catch(er=>{t.disabled=false;toast(er.message);if(er.status===409)load()});
});
document.addEventListener('click',e=>{const fc=e.target.closest('[data-fc]');if(fc){const[k,v]=fc.dataset.fc.split(':');S.flt[k]=S.flt[k]===+v?'':+v;S.pg=1;render();return}});
document.addEventListener('click',e=>{if(e.target.closest('[data-fsheet]')){openModal(fsheet());return}if(e.target.closest('#fclr')){S.flt={q:S.flt.q,cls:'',room:'',co:'',ind:'',exp:''};S.pg=1;render();openModal(fsheet())}});
document.addEventListener('click',e=>{const c=e.target.closest('[data-copy]');if(!c)return;const v=c.previousElementSibling.textContent.replace(/^LINE /,'');try{navigator.clipboard.writeText(v).then(()=>toast('คัดลอกแล้ว'),()=>toast(v))}catch{toast(v)}});
$('#modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal()});
addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
document.addEventListener('input',e=>{const t=e.target;
  if(t.dataset.f){S.flt[t.dataset.f]=t.dataset.f==='cls'||t.dataset.f==='room'?(t.value?+t.value:''):t.value;S.pg=1;const pos=t.selectionStart;render();const n=[...document.querySelectorAll(`[data-f="${t.dataset.f}"]`)].find(x=>x.offsetParent);if(n&&t.tagName==='INPUT'){n.focus();n.setSelectionRange(pos,pos)}}
  if(t.id==='aq'){S.aq=t.value;S.apg=1;render();const n=$('#aq');n.focus();n.setSelectionRange(t.value.length,t.value.length)}
  if(t.id==='orgc'){ORGC=t.value.toUpperCase().trim();ERR=''}
  if(t.id==='ragree')R.agree=t.checked;
  if(t.id==='rfn')R.fn=t.value;if(t.id==='rln')R.ln=t.value;if(t.id==='rcode')R.code=t.value.toUpperCase().trim();
  if(t.id==='rgen'){R.gen=+t.value;$('#sidchk').outerHTML=sidList(R.sid,R.gen)}
  if(t.id==='rroom')R.room=+t.value;
  if(t.id==='rsid'){R.sid=t.value.trim();$('#sidchk').outerHTML=sidList(R.sid,R.gen)}
  if(t.closest('.otp')&&t.value&&t.nextElementSibling)t.nextElementSibling.focus();
  if(t.dataset.bcf&&S.bc){S.bc[t.dataset.bcf]=t.value;if(t.dataset.bcf==='room'||t.dataset.bcf==='grp'){if(t.dataset.bcf==='grp'&&t.value)S.bc.a=[];render()}else{const pv=$('#bcprev');if(pv)pv.innerHTML=prevHtml(S.bc)}}
  if(t.dataset.bcch&&S.bc){if(t.checked)S.bc.ch[t.dataset.bcch]=1;else delete S.bc.ch[t.dataset.bcch]}
  if(t.dataset.bcw&&S.bc){S.bc.when=t.dataset.bcw;render()}
  if(t.dataset.fs){S.flt[t.dataset.fs]=t.dataset.fs==='cls'||t.dataset.fs==='room'?(t.value?+t.value:''):t.value;S.pg=1;render();$('#fcount').textContent=`แสดง ${dirRes().length} คน`}
});
document.addEventListener('change',e=>{const t=e.target;
  if(t.dataset.up!==undefined&&t.files[0]){const f=t.files[0];if(f.size>5*1024*1024){toast('ไฟล์ใหญ่เกิน 5 MB');t.value='';return}if(!/^image\/(jpeg|png|webp)$/.test(f.type)){toast('รองรับเฉพาะ JPG PNG WebP');t.value='';return}const d=t.closest('.drop');d.querySelector('img')?.remove();const im=new Image();im.src=URL.createObjectURL(f);im.alt='';d.prepend(im);
    const k=t.dataset.up;
    if(k==='avatar')shrink(f,512).then(data=>act('avatar',{data},'เปลี่ยนรูปโปรไฟล์แล้ว'),e=>toast(e.message));
    else{if(ME.biz<0){toast('บันทึกข้อมูลธุรกิจก่อน แล้วจึงเพิ่มรูป');return}shrink(f,1200).then(data=>act('bizImg',{bizId:BIZ[ME.biz].id,slot:+k.slice(3),data},'เพิ่มรูปธุรกิจแล้ว'),e=>toast(e.message))}}
  if(t.id==='xf'&&t.files[0]){const f=t.files[0];if(/\.xlsx$/i.test(f.name)){$('#xn').textContent='บันทึกไฟล์ Excel เป็น .csv ก่อน แล้วเลือกใหม่';return}
    $('#xn').textContent=`${f.name} · กำลังแปลงรหัสเป็นค่าแฮช…`;f.text().then(hashRoster).then(rows=>{if(!rows.length)throw new Error('ไม่พบคอลัมน์รหัสในไฟล์');return api('importRoster',{rows,source:f.name.slice(0,80)})}).then(r=>{S.io=`${f.name} · นำเข้า ${r.added??r.ok??''} รหัส (เก็บเป็นค่าแฮชเท่านั้น)`;toast('นำเข้ารายชื่อแล้ว');render()},e=>{$('#xn').textContent=e.message})}
});
document.addEventListener('submit',e=>{e.preventDefault();const id=e.target.id;
  if(id==='lf'){ORGC=($('#orgc').value||'').toUpperCase().trim();if(!ORGC)return;lsg('alumni.org',$('#orgkeep').checked?ORGC:null);if(user){LOADING=true;render();load()}else signIn();return}
  if(id==='rf'){if(R.busy)return;if(!$('#ragree')||!$('#ragree').checked){R.err='ต้องยอมรับเงื่อนไขการใช้งานและนโยบายความเป็นส่วนตัวก่อน';render();return}const b={fn:R.fn.trim(),ln:R.ln.trim(),method:R.how};
    if(R.how==='code'){if(!/^[A-Z]{2,6}\d{1,3}-[A-Z0-9]{4}$/.test(R.code)){R.err='รูปแบบรหัสไม่ถูกต้อง เช่น CS29-7KQ4';render();return}b.code=R.code}
    else{if(!sidOk(R.sid,R.gen)){R.err='รหัสไม่ตรงกับรุ่นหรือรูปแบบขององค์กร';render();return}Object.assign(b,{gen:R.gen,sid:R.sid,room:R.room});
      if(needOtp()){R.busy=true;render();api('otpSend',{gen:R.gen,sid:R.sid}).then(()=>{R.busy=false;R.err='';S.reg=2;render()},er=>{R.busy=false;R.err=er.message;render()});return}}
    Object.assign(b,{accept:true,version:((SNAP||{}).terms||{}).version});
    R.busy=true;R.err='';render();api('join',b).then(r=>{R.busy=false;toast(r.status==='ACTIVE'?'ยืนยันแล้ว ยินดีต้อนรับ':'ส่งคำขอแล้ว รอผู้ดูแลตรวจ');location.hash='home';return load()}).catch(er=>{R.busy=false;R.err=er.message;render()});return}
  if(id==='of'){const otp=[...e.target.querySelectorAll('.otp input')].map(i=>i.value).join('');if(otp.length!==6){R.err='ใส่รหัส 6 หลัก';render();return}R.busy=true;render();
    api('join',{fn:R.fn.trim(),ln:R.ln.trim(),method:'sid',gen:R.gen,sid:R.sid,room:R.room,otp,accept:true,version:((SNAP||{}).terms||{}).version}).then(()=>{R.busy=false;toast('ยืนยันแล้ว ยินดีต้อนรับ');location.hash='home';return load()}).catch(er=>{R.busy=false;R.err=er.message;render()});return}
  if(id==='hs'){S.flt={q:$('#hq').value,cls:'',room:'',co:'',ind:'',exp:''};S.pg=1;go('directory')}
  if(id==='ef')saveEdit(e.target);
  if(id==='cpform'){const f=new FormData(e.target);act('cpSave',{n:f.get('n'),t:f.get('t'),goal:+f.get('goal'),end:f.get('end'),d:f.get('d'),img:f.get('img')},'สร้างแคมเปญแล้ว').then(r=>{S.cpNew=0;S.cp=Math.max(0,CP.findIndex(c=>c.id===r.id));if(CP[S.cp])CP[S.cp].isNew=1;render();scrollTo(0,0)},()=>{})}
  if(id==='donf'){const f=new FormData(e.target),i=+e.target.dataset.cpi,c=CP[i],a=f.get('amt')==='other'?+f.get('amt2'):+f.get('amt'),slip=f.get('slip');
    if(!(a>=100)){toast('ใส่จำนวนเงินอย่างน้อย 100 บาท');return}if(f.get('tax')&&String(f.get('taxId')).replace(/\D/g,'').length!==13){toast('ใส่เลขผู้เสียภาษี 13 หลัก หรือเอาติ๊กลดหย่อนออก');return}
    const send=data=>act('pledge',{cp:c.id,amt:a,name:f.get('name'),wantsTax:!!f.get('tax'),taxId:f.get('taxId'),method:data?'slip':'promptpay',slip:data},`แจ้งโอน ${baht(a)} บาทแล้ว ใบเสร็จจะส่งเข้าอีเมลหลังผู้ดูแลยืนยันยอด`).then(closeModal,()=>{});
    if(slip&&slip.size)shrink(slip,1400).then(send);else send(null)}
});
$('#gq').addEventListener('keydown',e=>{if(e.key==='Enter'){S.flt={q:e.target.value,cls:'',room:'',co:'',ind:'',exp:''};S.pg=1;go('directory')}});
document.addEventListener('click',e=>{const t=e.target.closest('[data-tadd],[data-trm],[data-inv]');if(!t)return;const d=t.dataset;
  if(d.tadd!==undefined){const q=$('#tmq').value.trim(),o=[...document.querySelectorAll('#tmlist option')].find(x=>x.value===q),role=$('#tmr').value.trim();
    if(!o){toast('เลือกชื่อจากรายการ');return}if(!role){toast('ใส่ตำแหน่งในธุรกิจ');return}
    t.disabled=true;act('bizTeamAdd',{bizId:BIZ[ME.biz].id,uid:o.dataset.u,role},'ส่งคำเชิญแล้ว รอเพื่อนยืนยัน').then(render,()=>{t.disabled=false});return}
  if(d.trm){t.disabled=true;act('bizTeamRemove',{id:d.trm},'นำออกแล้ว').then(render,()=>{t.disabled=false});return}
  if(d.inv){const[id,ok]=d.inv.split(':');t.disabled=true;act('bizTeamAnswer',{id,ok:ok==='1'},ok==='1'?'ยืนยันแล้ว ธุรกิจขึ้นในโปรไฟล์ของคุณ':'ปฏิเสธคำเชิญแล้ว').then(render,()=>{t.disabled=false})}
});
render();initAuth();
}
