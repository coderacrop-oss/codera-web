# coderasolutions.org

เว็บบริษัท Codera Solutions (static · GitHub Pages)

- `/` หน้าหลัก (`index.html`)
- `/queue/` หน้าคิววิเคราะห์ อ่านข้อมูลจาก `queue/data.json` (ไม่ติด Google: noindex + robots)
- อัปเดตคิว: แก้เฉพาะ `queue/data.json` แล้ว commit เว็บเปลี่ยนใน 1–2 นาที
- ห้ามใส่ LINE userId ลิงก์โฟลเดอร์เอกสาร หรือหมายเหตุทีมใน data.json (ไฟล์นี้ใครก็เปิดได้)
- รูปอยู่ `assets/img/` · ภาพแชร์ลิงก์ `assets/og.png`
- สถิติผู้เข้าชม (ท้ายหน้าหลัก): เก็บยอดที่ Supabase โปรเจกต์ dera-ai (ตาราง `site_visits_daily`)
  1. สร้างโปรเจกต์ที่ supabase.com > SQL Editor > วางไฟล์ `supabase/visitor-stats.sql` > Run
  2. Project Settings > API: คัดลอก Project URL และ anon/publishable key ใส่ใน `assets/visits.js`
  3. ยังไม่ใส่ค่า = กล่องสถิติซ่อนไว้ · นับ 1 คนต่อเบราว์เซอร์ต่อวัน ตามเวลาไทย

- `/plan/` Codera Media Plan (ปฏิทินแผนสื่อ + พรีวิว FB IG LINE) เข้าได้เฉพาะอีเมลในตาราง Supabase `media_plan_viewers`
  - ไฟล์แผนอยู่ `plan/data/<slug>/*.bin` เข้ารหัส AES-GCM กุญแจอยู่ตาราง `media_plan_keys` คืนให้เฉพาะอีเมลที่ได้สิทธิ์ (ฟังก์ชัน `get_media_plan_key`)
  - เพิ่มคนดู: `insert into media_plan_viewers(email,plan) values ('x@gmail.com','<slug>')` (`*` = ดูได้ทุกแผน)
  - แผนที่ขึ้นแล้ว: `codera-dec-2569` · `actorstock-dec-2569`
  - ล็อกอินด้วย Google หรือลิงก์ทางอีเมล (Supabase Auth) · ปิดแท็บแล้วต้องล็อกอินใหม่
