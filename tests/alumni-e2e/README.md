# Alumni E2E

กดใช้งานจริงบน Chromium ครบทุกฟีเจอร์ของหน้าสมาชิกและหลังบ้าน 53 ขั้น แค็ปภาพทุกขั้น ใช้ API จำลองที่บันทึกทุกคำขอเพื่อตรวจว่าหน้าเว็บส่งข้อมูลถูก

1. `python3 -m http.server 8765` ที่ root ของ repo
2. `node e2e.js <mock-snapshot.json> <outdir> <supabase-js UMD>` (mock-snapshot.json สร้างจาก `tests/alumni-visual/mkmock.js`)
3. ผลอยู่ที่ `<outdir>/results.json` และภาพ `<outdir>/NN-*.png`
