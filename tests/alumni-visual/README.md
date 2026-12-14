# Alumni visual + flow tests

เทียบหน้าระบบจริง `/alumni/` กับต้นแบบ `/alumni/app/` เกณฑ์ผ่าน ≥95% ต่อหน้าจอ

1. `python3 -m http.server 8765` ที่ root ของ repo
2. `node mkmock.js` สร้าง mock-snapshot.json จากตัวสร้างข้อมูลของต้นแบบ
3. `node run.js` แค็ป 26 หน้า × 2 ขนาดจอ ลง shots/ (ต้องมี supabase-js UMD ใน ../node_modules)
4. `python3 compare.py` เทียบพิกเซล เขียน diff และ result.json
5. `node flow.js` ทดสอบการทำงานด้วย API จำลอง

`build_real.py` + `real_data.js` + `sec_*.js` คือตัวสร้าง `alumni/index.html` จากโค้ดต้นแบบ
