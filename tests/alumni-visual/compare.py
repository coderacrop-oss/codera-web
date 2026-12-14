# เทียบภาพต้นแบบกับของจริงทีละหน้า: นับพิกเซลที่ต่างเกินเกณฑ์ (ค่าสีต่างเฉลี่ย > 24 จาก 255)
# ความเหมือน = 1 - (พิกเซลที่ต่าง / พิกเซลทั้งหมดของภาพที่ใหญ่กว่า)  ผ่านเมื่อ >= 95%
import glob, json, os, sys
import numpy as np
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)) + '/shots'
rows = []
for p in sorted(glob.glob(D + '/*-proto.png')):
    r = p.replace('-proto.png', '-real.png')
    if not os.path.exists(r): continue
    a = Image.open(p).convert('RGB'); b = Image.open(r).convert('RGB')
    W, H = max(a.width, b.width), max(a.height, b.height)
    A = Image.new('RGB', (W, H), 'white'); A.paste(a); B = Image.new('RGB', (W, H), 'white'); B.paste(b)
    x = np.asarray(A, dtype=np.int16); y = np.asarray(B, dtype=np.int16)
    diff = np.abs(x - y).mean(axis=2) > 24
    sim = 1 - diff.sum() / diff.size
    m = np.zeros((H, W, 3), np.uint8); m[...] = (np.asarray(A) * 0.25 + 190).astype(np.uint8); m[diff] = (230, 0, 60)
    Image.fromarray(m).save(p.replace('-proto.png', '-diff.png'))
    name = os.path.basename(p)[:-10]
    rows.append({'screen': name, 'sim': float(round(sim * 100, 2)), 'pass': bool(sim >= .95), 'size': [a.width, a.height, b.width, b.height]})
for x in rows: print(f"{'PASS' if x['pass'] else 'FAIL'} {x['sim']:6.2f}%  {x['screen']}  proto {x['size'][0]}x{x['size'][1]} real {x['size'][2]}x{x['size'][3]}")
print(f"\n{sum(x['pass'] for x in rows)}/{len(rows)} ผ่าน")
json.dump(rows, open(D + '/../result.json', 'w'), ensure_ascii=False, indent=1)
