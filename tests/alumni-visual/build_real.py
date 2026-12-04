# สร้าง /alumni/index.html (ระบบจริง) จากโค้ดต้นแบบ /alumni/app/index.html
# หลักการ: ใช้ CSS markup และ view ของต้นแบบทั้งหมด เปลี่ยนเฉพาะแหล่งข้อมูล (API จริง) และการกระทำที่บันทึกจริง
import re, sys
SRC = '/home/user/codera-web/alumni/app/index.html'
DST = '/home/user/codera-web/alumni/index.html'
s = open(SRC, encoding='utf-8').read()
miss = []
def R(a, b, n=None):
    global s
    c = s.count(a)
    if c == 0:
        miss.append(a[:90]); return
    if n is not None and c != n:
        miss.append(f'[{c}x] ' + a[:80]); return
    s = s.replace(a, b)

# ---------- head ----------
R('<title>Alumni Community UI</title>', '<title>Alumni</title>\n<meta name="description" content="ทำเนียบศิษย์เก่า ค้นเพื่อนตามรุ่น บริษัท และธุรกิจ เฉพาะสมาชิกที่ยืนยันตัวตนแล้ว">')
R('url(img/', 'url(/alumni/app/img/')
# รูปตัวย่อเมื่อยังไม่มีรูปโปรไฟล์ + ปุ่ม Google + เช็กรหัส
R('.demo{', '.av .ini{font-size:.38em}.gbtn{display:flex;align-items:center;justify-content:center;gap:10px}.gbtn svg{width:20px;height:20px}.chk{list-style:none;display:grid;gap:4px;font-size:14px;color:var(--muted)}.chk li.ok{color:var(--green-ink)}.chk li.no{color:#B42318}.loadv{min-height:70vh;display:grid;place-items:center;color:var(--muted)}\n.demo{')

# ---------- script: supabase ก่อนสคริปต์หลัก ----------
R('<script>\n{\n', '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"></script>\n<script>\n{\n', 1)

# ---------- ข้อมูล: แทนตัวสร้างข้อมูลจำลองด้วยข้อมูลจาก API ----------
start = s.index("const FN=[")
end = s.index("const ADMIN=true;") + len("const ADMIN=true;")
s = s[:start] + open('/tmp/claude-0/-home-user/525c3337-dfac-5a33-9dfa-5d967dc955d0/scratchpad/real_data.js', encoding='utf-8').read() + s[end:]
# CP PAY SPON BCS ของต้นแบบ -> มาจาก snapshot
start = s.index("const CP=[{n:'ทุนการศึกษา")
end = s.index("const newDraft=")
s = s[:start] + s[end:]

# ---------- รูป ----------
R("const av=(m,size)=>`<span class=\"av\" ${size?`style=\"width:${size}px;height:${size}px\"`:''} aria-hidden=\"true\"><img src=\"img/avatar-${AVN(m)}.jpg\" alt=\"\" loading=\"lazy\"></span>`;",
  "const av=(m,size)=>`<span class=\"av ${m.avatar?'':avc(m)}\" ${size?`style=\"width:${size}px;height:${size}px\"`:''} aria-hidden=\"true\">${m.avatar?`<img src=\"${esc(m.avatar)}\" alt=\"\" loading=\"lazy\">`:`<span class=\"ini\">${esc(initials(m.name))}</span>`}</span>`;")
R('<img src="img/biz-${i}-1.jpg" alt="" loading="lazy">', '${bimg(i,0)}')
R('${[1,2,3].map(k=>`<img src="img/biz-${m.biz}-${k}.jpg" alt="ภาพธุรกิจ ${k}" loading="lazy">`).join(\'\')}', '${BIZ[m.biz].imgs.map((u,k)=>`<img src="${esc(u)}" alt="ภาพธุรกิจ ${k+1}" loading="lazy">`).join(\'\')}')
R('${[1,2,3].map(k=>`<img src="img/biz-${i}-${k}.jpg" alt="ภาพ ${k}">`).join(\'\')}', '${b.imgs.map((u,k)=>`<img src="${esc(u)}" alt="ภาพ ${k+1}">`).join(\'\')}')
R('<img src="img/${d.img||\'cover-2\'}.jpg" alt="">', '<img src="/alumni/app/img/${d.img||\'cover-2\'}.jpg" alt="">')
R('<img src="img/${c.img||\'cover-1\'}.jpg" alt="">', '<img src="/alumni/app/img/${c.img||\'cover-1\'}.jpg" alt="">')
R('<img src="img/${c}.jpg" alt="">', '<img src="/alumni/app/img/${c}.jpg" alt="">')

# ---------- รุ่น/ห้อง ตามโครงสร้างองค์กร ----------
R('รุ่น ${m.cls} · ห้อง ${m.room}', 'รุ่น ${m.cls}${rm(m)}')
R('รุ่น ${ME.cls} · ห้อง ${ME.room}', 'รุ่น ${ME.cls}${rm(ME)}')
R('รุ่น ${o.cls} ห้อง ${o.room}', 'รุ่น ${o.cls}${rm(o,1)}')
R('<td>${m.cls} / ${m.room}</td>', '<td>${m.cls}${ROOMS.length?\' / \'+m.room:\'\'}</td>')
R('[48,49,50,51,52,53,54,55]', 'GENS')
R('[...Array(8)].map((_,i)=>[48+i,\'รุ่น \'+(48+i)])', 'GENS.map(c=>[c,\'รุ่น \'+c])')
R('[1,2,3,4,5,6]', 'ROOMS')
R('จบปี ${2510+c}', '${yl(c)}')
R('<td>${2510+c}</td>', '<td>${ORG.yearOffset+c}</td>')
R('<th>ปีที่จบ</th>', '<th>${esc(ORG.yearLabel)}</th>')
R('<td>6</td>', '<td>${ROOMS.length||\'–\'}</td>')
R('${cl.length} รุ่น · 6 ห้องต่อรุ่น', '${cl.length} รุ่น${ROOMS.length?\' · \'+ROOMS.length+\' ห้องต่อรุ่น\':\'\'}')
R('<span class="sm">สมาคมศิษย์เก่า</span>', '<span class="sm">${esc(ORG.short)}</span>')
R('<span>Alumni Community</span></a>', '<span id="brand">Alumni Community</span></a>')
R('<span class="sm muted">${esc(p.pos)} · ห้อง ${p.room}</span>', '<span class="sm muted">${esc(p.pos)}${rm(p,1)}</span>')
R('<span class="sm muted">ห้อง ${p.room}</span></a>', '<span class="sm muted">${ROOMS.length?\'ห้อง \'+p.room:\'\'}</span></a>')


# ---------- แทนทั้งส่วน ----------
SP='/tmp/claude-0/-home-user/525c3337-dfac-5a33-9dfa-5d967dc955d0/scratchpad/'
def SEC(a, b, f):
    global s
    i = s.index(a); j = s.index(b, i)
    s = s[:i] + open(SP + f, encoding='utf-8').read() + s[j:]
SEC('V.login=()=>{', 'V.home=()=>{', 'sec_login.js')
SEC('V.profile=()=>{', 'const visSel=', 'sec_profile.js')
SEC('const visSel=', 'V.privacy=', 'sec_edit.js')
SEC('const newDraft=', 'const ADM=', 'sec_bccp.js')
SEC('const ADM=', '/* ---------- router', 'sec_admin.js')
i = s.index('/* ---------- router'); j = s.index('</script>', i)
s = s[:i] + open(SP + 'sec_events.js', encoding='utf-8').read() + s[j:]

# ---------- หน้าแรก ----------
R("const done=[['รูปโปรไฟล์',true],['ประวัติการศึกษา รุ่นและห้อง',true],['ประวัติการทำงาน',true],['ข้อมูลธุรกิจ',true],['ช่องทางติดต่อ LINE',false],['ตั้งค่าความเป็นส่วนตัว',false]];",
  "const done=[['รูปโปรไฟล์',!!ME.avatar,'me'],['ประวัติการศึกษา รุ่นและห้อง',ME.edu.length>0,'edu'],['ประวัติการทำงาน',ME.jobs.length>0,'work'],['ข้อมูลธุรกิจ',ME.biz>=0,'biz'],['ช่องทางติดต่อ LINE',!!ME.lineLinked,'ct'],['ตั้งค่าความเป็นส่วนตัว',!!ME.vis.set,'pv']];")
R('<a class="btn pri sm" href="#edit" style="margin-top:14px;width:100%">เติมข้อมูลที่ขาด</a>', '${pct<100?`<a class="btn pri sm" href="#edit" data-etab-go="${(done.find(d=>!d[1])||[])[2]||\'me\'}" style="margin-top:14px;width:100%">เติมข้อมูลที่ขาด</a>`:\'\'}')
R("[['cls',ME.cls,'รุ่นเดียวกัน'],['room',ME.room,'ห้องเดียวกัน'],['ind','เทคโนโลยี','สายเทคโนโลยี'],['exp','การเงินการลงทุน','ที่ปรึกษาการเงิน']].map(",
  "[['cls',ME.cls,'รุ่นเดียวกัน'],...(ROOMS.length?[['room',ME.room,'ห้องเดียวกัน']]:[]),['ind','เทคโนโลยี','สายเทคโนโลยี'],['exp','การเงินการลงทุน','ที่ปรึกษาการเงิน']].map(")
R('คนในระบบ แยกตามห้อง</p>', 'คนในระบบ${ROOMS.length?\' แยกตามห้อง\':\'\'}</p>')
R("const same=M.filter(m=>m.cls===ME.cls&&m.id!==ME.id&&m.st==='ok').slice(-8).reverse();", "const same=M.filter(m=>m.cls===ME.cls&&m.id!==ME.id&&m.st==='ok').slice(-8).reverse();const mx0=1;")
R("<div class=\"pgrid hs-m\">${same.slice(0,6).map(pcard).join('')}</div>", "<div class=\"pgrid hs-m\">${same.slice(0,6).map(pcard).join('')||'<p class=\"sm muted\">ยังไม่มีเพื่อนรุ่นนี้ในระบบ ส่งลิงก์ชวนเพื่อนได้ที่เมนูผู้ดูแลของประธานรุ่น</p>'}</div>")
R("<div class=\"hscroll\">${BIZ.slice(0,6).map((b,i)=>bcard(i)).join('')}</div>", "<div class=\"hscroll\">${BIZ.slice(0,6).map((b,i)=>bcard(i)).join('')||'<p class=\"sm muted\">ยังไม่มีธุรกิจ เพิ่มธุรกิจของคุณได้ที่แก้ไขโปรไฟล์</p>'}</div>")
# ---------- ธุรกิจ ----------
R("const o=M.find(m=>m.biz===i)||ME;return `<button class=\"biz\"", "const o=M[b.owner]||ME;return `<button class=\"biz\"")
R("const bizModal=i=>{const b=BIZ[i],o=M.find(m=>m.biz===i)||ME;", "const bizModal=i=>{const b=BIZ[i],o=M[b.owner]||ME;")
R("<div class=\"ct\" style=\"margin-top:14px\"><div class=\"r\">${ic('phone')}<span>02-xxx-${1200+i}</span><span></span></div><div class=\"r\">${ic('chat')}<span>LINE OA @${esc(b[0].replace(/\\s/g,'').toLowerCase().slice(0,10))}</span><span></span></div></div>`)};",
  "<div class=\"ct\" style=\"margin-top:14px\">${b.phone?`<div class=\"r\">${ic('phone')}<span>${esc(b.phone)}</span><span></span></div>`:''}${b.line?`<div class=\"r\">${ic('chat')}<span>LINE OA ${esc(b.line)}</span><span></span></div>`:''}${b.web?`<div class=\"r\">${ic('globe')}<span>${esc(b.web)}</span><span></span></div>`:''}</div>`)};")
R("<a class=\"btn pri\" href=\"#edit\" data-etab-go=\"biz\">+ เพิ่มธุรกิจของฉัน</a>", "<a class=\"btn pri\" href=\"#edit\" data-etab-go=\"biz\">${ME.biz>=0?'แก้ไขธุรกิจของฉัน':'+ เพิ่มธุรกิจของฉัน'}</a>")
# ---------- อื่น ๆ ----------
R("const lead=(c,r)=>M.find(m=>m.cls===c&&(!r||m.room===r)&&m.st==='ok');", "const lead=c=>M.find(m=>m.cls===c&&m.lead&&m.st==='ok');")
R("const canSee=(m,f)=>m.id===ME.id||m.vis[f]==='pub'||(m.vis[f]==='cls'&&m.cls===ME.cls);", "const canSee=(m,f)=>!!(m.ct&&m.ct[f]);")
R("function navHtml(cur,mob){return NAV.filter(([h])=>!mob||MLAB[h])", "function navHtml(cur,mob){return NAV.filter(([h])=>(!mob||MLAB[h])&&(h!=='admin'||ADMIN))")
R("const S={prof:ME.id,", "const S={saving:0,apg:1,io:'',prof:ME.id,")

# ---------- ธุรกิจร่วม ----------
R('  <section class="stackv">\n    <div class="card hero"><span class="eyebrow">HOME</span>',
  '  <section class="stackv">${INV.map(x=>{const b=BIZ[x.b],o=M[b.owner]||ME;return `<div class="card sec invc"><div class="row" style="flex-wrap:nowrap">${av(o,44)}<p><b>${esc(o.name)}</b> เพิ่มคุณเป็น <b>${esc(x.role)}</b> ใน <b>${esc(b[0])}</b></p></div><p class="sm muted">ยืนยันแล้วธุรกิจนี้จะขึ้นในโปรไฟล์และประวัติการทำงานของคุณ</p><div class="row"><button class="btn pri sm" data-inv="${x.id}:1">ยืนยัน</button><button class="btn sm" data-inv="${x.id}:0">ไม่ใช่ฉัน</button></div></div>`}).join(\'\')}\n    <div class="card hero"><span class="eyebrow">HOME</span>')
R('<div class="sep"></div><a href="#profile" data-prof="${o.id}" class="row" style="text-decoration:none">${av(o,48)}<span><b>${esc(o.name)}</b><br><span class="sm muted">รุ่น ${o.cls}${rm(o,1)} · ${esc(o.pos)}</span></span></a>',
  '<div class="sep"></div><p class="b sm" style="margin-bottom:8px">${b.team.some(x=>x.st===\'ok\')?\'ทีมและหุ้นส่วน\':\'เจ้าของ\'}</p><div class="stackv" style="gap:10px"><a href="#profile" data-prof="${o.id}" class="row" style="text-decoration:none">${av(o,48)}<span><b>${esc(o.name)}</b><br><span class="sm muted">${esc(b.ownerRole||\'เจ้าของ\')} · รุ่น ${o.cls}${rm(o,1)}</span></span></a>${b.team.filter(x=>x.st===\'ok\').map(x=>{const m=M[x.m];return `<a href="#profile" data-prof="${m.id}" class="row" style="text-decoration:none">${av(m,48)}<span><b>${esc(m.name)}</b><br><span class="sm muted">${esc(x.role)} · รุ่น ${m.cls}${rm(m,1)}</span></span></a>`}).join(\'\')}</div>')
# ---------- โลโก้ ----------
OLD='<path d="M3 9.5 12 5l9 4.5-9 4.5z" fill="#C8EE8F"/><path d="M7 11.6V16c0 1.3 2.2 2.5 5 2.5s5-1.2 5-2.5v-4.4" fill="none" stroke="#fff" stroke-width="1.8"/>'
NEW='<g transform="translate(0 .7)"><path d="M12 4 2 9l10 5 10-5z" fill="#C8EE8F"/><path d="M6 11.6v4c0 1.6 2.7 3 6 3s6-1.4 6-3v-4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/><path d="M21 9.6v4.2" stroke="#C8EE8F" stroke-width="1.6" stroke-linecap="round"/></g>'
s = s.replace(OLD, NEW)
# ---------- ป้ายข้อมูลจำลอง ----------
s = re.sub(r'<p class="demo">[^<]*</p>', '', s)

i = s.rfind('</style>'); s = s[:i] + open(SP + 'fix.css', encoding='utf-8').read() + s[i:]
js = "<script>new MutationObserver(()=>{document.querySelectorAll('.tabs [aria-selected=true]').forEach(b=>{const t=b.parentElement;if(b.offsetLeft+b.offsetWidth>t.scrollLeft+t.clientWidth||b.offsetLeft<t.scrollLeft)t.scrollLeft=b.offsetLeft-(t.clientWidth-b.offsetWidth)/2})}).observe(document.getElementById('view'),{childList:true,subtree:true})</script>"
i = s.rfind('</body>'); s = s[:i] + js + s[i:]
open(DST + '.tmp', 'w', encoding='utf-8').write(s)
if miss:
    print('MISSING:'); [print(' -', m) for m in miss]; sys.exit(1)
print('ok', len(s))
