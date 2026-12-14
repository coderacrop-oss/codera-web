# เข้ารหัสแผนสำหรับ coderasolutions.org/plan: python3 encrypt_plan.py <โฟลเดอร์แผน> <ปลายทาง plan/data/slug> <key_b64>
import sys,os,json,base64
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
src,dst,kb=sys.argv[1],sys.argv[2],sys.argv[3]
key=base64.b64decode(kb);a=AESGCM(key);os.makedirs(dst,exist_ok=True)
def enc(data,name):
    iv=os.urandom(12);open(os.path.join(dst,name+'.bin'),'wb').write(iv+a.encrypt(iv,data,None))
plan=json.load(open(os.path.join(src,'plan.json')))
enc(json.dumps(plan,ensure_ascii=False).encode(),'plan')
ms=plan.get('months') or [plan]; paths=set()
for m in ms:
    for p in m['posts']:
        for i in (p.get('images') or [])+([p['clip']['video']] if p.get('clip') and p['clip'].get('video') else []): paths.add(i)
for i in sorted(paths):
    enc(open(os.path.join(src,i),'rb').read(), os.path.splitext(i.replace('/','_'))[0])
print(len(paths)+1,'files')
