# รวมแผนรายเดือนเป็นไฟล์เดียวต่อแบรนด์: python3 combine.py out.json month1.json month2.json ...
import json,sys
out=sys.argv[1]; ms=[json.load(open(f)) for f in sys.argv[2:]]
ms.sort(key=lambda m:m['month'])
B={'slug':ms[0]['slug'].rsplit('-',2)[0] if ms[0]['slug'].count('-')>=2 else ms[0]['slug'],'client':ms[-1]['client'],'page':ms[-1]['page'],
   'updated':max(m.get('updated','') for m in ms),'months':[]}
for m in ms:
    B['months'].append({k:m[k] for k in m if k not in ('slug','client','page')})
json.dump(B,open(out,'w'),ensure_ascii=False,indent=1)
print(B['slug'],[m['month'] for m in B['months']])
