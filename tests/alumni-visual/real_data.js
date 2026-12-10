/* ---------- ระบบจริง: เข้าสู่ระบบ Google (Supabase Auth โปรเจกต์ dera-ai) + ข้อมูลจาก Edge Function "alumni" ---------- */
const AUTH_URL='https://hegvgpqqtbzzgoiquryz.supabase.co',AUTH_KEY='sb_publishable_ifwCZHnnt79VZxE1T6YuiA_T0ucgwRt';
const API=window.ALUMNI_API||'https://bbiccottugbroixfcldv.supabase.co/functions/v1/alumni';
const IND0=['อาหารและเครื่องดื่ม','เทคโนโลยี','การแพทย์','อสังหาริมทรัพย์','การเงิน','การศึกษา','ค้าปลีก','กฎหมาย','ท่องเที่ยว','การผลิต'];
const EXP0=['การเงินการลงทุน','วิศวกรรม','การตลาดดิจิทัล','กฎหมายธุรกิจ','ข้อมูลและ AI','บัญชีภาษี','การแพทย์','ซัพพลายเชน','ออกแบบ UX','อสังหาฯ','ส่งออกนำเข้า','บริหารคน'];
const VIS={pub:'ทุกคนที่เป็นสมาชิก',cls:'เฉพาะรุ่นเดียวกัน',hide:'ซ่อน'};
const V2API={pub:'PUBLIC_MEMBERS',cls:'SAME_UNIT',hide:'HIDDEN'};
const q0=new URLSearchParams(location.search);
const lsg=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);if(v===null)localStorage.removeItem(k);else localStorage.setItem(k,v)}catch(_){return null}};
let sb=null,user=null,token='',SNAP=null,LOADING=true,ERR='';
let ORGC=(q0.get('org')||lsg('alumni.org')||'').toUpperCase().trim();
let INV=[],M=[],BIZ=[],CO=[],IND=IND0,EXP=EXP0,GENS=[],ROOMS=[],ORG={short:'Alumni Community',yearLabel:'เข้าปี',yearOffset:0,rooms:0},ME={id:-1,name:'',cls:0,room:0,co:'',pos:'',exp:[],biz:-1,vis:{},ct:{},jobs:[],edu:[]},ADMIN=false,OWNER=false;
let CP=[],PAY=[],SPON=[],BCS=[],NEWS=[],STATS={};
const yl=c=>`${ORG.yearLabel} ${ORG.yearOffset+c}`;
const rm=(m,sp)=>ROOMS.length&&m.room?(sp?' ห้อง ':' · ห้อง ')+m.room:'';
const bimg=(i,k)=>{const u=BIZ[i]&&BIZ[i].imgs[k];return u?`<img src="${esc(u)}" alt="" loading="lazy">`:`<img src="/alumni/app/img/cover-${i%3+1}.jpg" alt="" loading="lazy">`};
function adopt(r){
  SNAP=r;ORG=r.org;ME=null;
  M=r.members.map(m=>Object.assign(m,{exp:m.exp||[],vis:m.vis||{},ct:m.ct||{},jobs:m.jobs||[],edu:m.edu||[]}));
  BIZ=r.biz.map(b=>Object.assign([b.name,b.cat,b.detail],b,{imgs:b.imgs||[],team:b.team||[]}));INV=(r.invites||[]).filter(x=>BIZ[x.b]);M.forEach(m=>{m.bizRoles=m.bizRoles||[]});
  ME=M[r.me]||{id:-1,name:'',cls:0,room:0,co:'',pos:'',exp:[],biz:-1,vis:{},ct:{},jobs:[],edu:[]};
  ADMIN=!!ORG.admin;OWNER=!!ORG.owner;
  const mg=[...new Set(M.map(m=>m.cls).filter(Boolean))];GENS=(mg.length?mg:(ORG.gens||[])).slice().sort((a,b)=>a-b);
  ROOMS=ORG.rooms?[...Array(ORG.rooms)].map((_,i)=>i+1):[];
  const co=new Map();M.forEach(m=>{if(m.co&&!co.has(m.co))co.set(m.co,[m.co,m.pos])});CO=[...co.values()];
  IND=[...new Set([...IND0,...M.map(m=>m.ind).filter(Boolean),...BIZ.map(b=>b[1])])];
  EXP=[...new Set([...EXP0,...M.flatMap(m=>m.exp)])];
  CP=r.campaigns||[];NEWS=r.news||[];PAY=r.payments||[];SPON=r.sponsors||[];BCS=r.broadcasts||[];STATS=r.stats||{};window.MYC=r.my||{};window.LINEREADY=!!r.lineReady;
  const b=document.getElementById('brand');if(b)b.textContent=ORG.short||'Alumni Community';
  if(!S.cl||!GENS.includes(S.cl))S.cl=ME.cls||GENS[GENS.length-1]||0;
  if(S.room&&!ROOMS.includes(S.room))S.room=0;
  if(S.prof<0||!M[S.prof])S.prof=ME.id;
  if(S.cp>=CP.length)S.cp=0;
}
function api(action,extra){
  return fetch(API,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(Object.assign({org:ORGC,action},extra||{}))})
    .then(r=>r.json().catch(()=>({})).then(j=>{if(!r.ok){const e=new Error(j.error||'ระบบขัดข้อง ลองใหม่');e.status=r.status;throw e}return j}));
}
function load(){
  if(!user||!ORGC){LOADING=false;render();return Promise.resolve()}
  return api('snapshot').then(r=>{adopt(r);lsg('alumni.org',ORGC);LOADING=false;ERR='';
    if(ME.id<0||ORG.status==='REJECTED'){S.reg=Math.max(1,S.reg===2?2:1)}else if(ORG.status!=='ACTIVE')S.reg=3;else S.reg=0;
    render()})
  .catch(e=>{LOADING=false;if(e.status===401){signOut();return}if(e.status===404){SNAP=null;lsg('alumni.org',null);ERR='ไม่พบองค์กร '+ORGC;S.reg=0;render();return}ERR=e.message;render()});
}
// บันทึกแล้วโหลดข้อมูลใหม่ทั้งชุด หน้าที่เห็นจะตรงกับฐานข้อมูลเสมอ
const act=(action,extra,msg)=>api(action,extra).then(r=>{if(msg)toast(typeof msg==='function'?msg(r):msg);return load().then(()=>r)}).catch(e=>{toast(e.message);throw e});
function initAuth(){
  if(window.ALUMNI_TEST){token='test';user={id:'test',email:'test@example.com',user_metadata:{full_name:''}};load();return}
  if(!window.supabase){LOADING=false;ERR='โหลดระบบ Google ไม่ได้ ลองรีเฟรชหน้า';render();return}
  sb=supabase.createClient(AUTH_URL,AUTH_KEY,{auth:{storage:window.localStorage,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,flowType:'pkce',storageKey:'alumni-auth'}});
  sb.auth.getSession().then(r=>setSession(r.data.session));
  sb.auth.onAuthStateChange((_e,s)=>setSession(s));
}
function setSession(s){const u=s&&s.user||null;token=s&&s.access_token||'';
  if((u&&u.id)===(user&&user.id)&&SNAP)return;
  user=u;SNAP=null;
  if(!user){LOADING=false;render();return}
  if(location.search.indexOf('code=')>-1)history.replaceState(null,'',location.pathname+(ORGC?'?org='+encodeURIComponent(ORGC):'')+location.hash);
  const n=(user.user_metadata&&(user.user_metadata.full_name||user.user_metadata.name)||'').split(' ');R.fn=R.fn||n[0]||'';R.ln=R.ln||n.slice(1).join(' ');
  LOADING=true;render();load();
}
function signIn(){if(!sb){toast('เชื่อมระบบ Google ไม่ได้');return}

  sb.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname+(ORGC?'?org='+encodeURIComponent(ORGC):''),queryParams:{prompt:'select_account'}}})}
function signOut(){if(sb)sb.auth.signOut();user=null;SNAP=null;token='';S.reg=0;LOADING=false;location.hash='login';render()}
// รหัสสมาชิกตามกติกาองค์กร (เช่น จุฬาฯ YY 3 NNNNN 23)
const entryY=g=>ORG.base+g;
function sidChecks(id,g){const d=String(id||'');if(!ORG.rule)return[['3 ถึง 30 ตัวอักษร',d.length>=3&&d.length<=30]];const y=String(entryY(g)).slice(-2);return[
  ['เป็นตัวเลข 10 หลัก',/^\d{10}$/.test(d)],['ขึ้นต้นด้วย '+y+' ตรงกับปีที่เข้า '+entryY(g),d.slice(0,2)===y],
  ...(ORG.rule.level?[['หลักที่ 3 เป็น '+ORG.rule.level,d.charAt(2)===ORG.rule.level]]:[]),...(ORG.rule.faculty?[['ลงท้ายด้วย '+ORG.rule.faculty+' (รหัสคณะ)',d.slice(-2)===ORG.rule.faculty]]:[])]}
const sidOk=(id,g)=>sidChecks(id,g).every(c=>c[1]);
const R={fn:'',ln:'',how:q0.get('code')?'code':'sid',code:(q0.get('code')||'').toUpperCase(),gen:0,room:1,sid:'',otp:'',busy:false,err:''};
