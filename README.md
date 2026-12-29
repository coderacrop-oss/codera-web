# coderasolutions.org

เว็บบริษัท Codera Solutions (static · GitHub Pages)

- `/` หน้าหลัก (`index.html`)
- `/fastsetup/` หน้าขายบริการตั้งค่า LINE OA (fastsetup!) · ราคา 590 เปลี่ยนเป็น 990 เองหลัง 30 ม.ค. 2570 (ค่า `PROMO_END` ในหน้า) · ปุ่มแชทเปลี่ยนที่ `CHAT`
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
  - แผนที่ขึ้นแล้ว: `codera-dec-2569` · `actorstock-dec-2569` · `platinum-d` (ธ.ค. 69 + ม.ค. 70)
  - ล็อกอินด้วย Google หรือลิงก์ทางอีเมล (Supabase Auth) · ปิดแท็บแล้วต้องล็อกอินใหม่
  - แผนแบบใหม่ 1 แบรนด์ 1 slug: ไฟล์ plan มี `months:[...]` หน้าเว็บมีแถบเลื่อนเดือน (`?m=2027-01`) · รวมไฟล์รายเดือนด้วย `python3 plan/combine-months.py out.json m1.json m2.json`
  - อนุมัติรายชิ้น: รัน `supabase/media-plan-review.sql` ครั้งเดียว · สิทธิ์ `role` ในตาราง `media_plan_viewers` = `viewer` หรือ `approver` · แถว `plan='*'` = ทีม (แก้สิทธิ์ลูกค้าได้จากหน้าแผน)
  - ฟีดแบ็คลงชีต: 1 ชีตต่อแบรนด์ ติดตั้ง `supabase/media-plan-sheet.gs` เป็นเว็บแอป แล้ว `insert into media_plan_sheets(plan,url,secret,sheet_url)`
  - ลิงก์แชร์ทีละโพสต์: ปุ่ม "คัดลอกลิงก์แชร์" ในหน้าโพสต์ → `/plan/s/?t=<token>` คนเปิดเห็นแค่ตัวอย่างโพสต์นั้น (ภาพ แคปชัน คลิป) ไม่ต้องล็อกอิน ไม่เห็นโน้ตทีม บทคลิป สถานะอนุมัติ หรือโพสต์อื่น
    - ติดตั้งครั้งเดียว: รัน `supabase/media-plan-share.sql` แล้ว deploy `supabase/functions/media-plan-share` แบบ `--no-verify-jwt`
    - ยกเลิกลิงก์ (ทีม): `select revoke_media_plan_share('<slug>','2027-01','J05')` กดคัดลอกอีกครั้งจะได้ลิงก์ใหม่
  - ทดสอบในเครื่อง: เปิดแบบ `data-source="local"` แล้วต่อท้าย `?role=approver` (หรือ `admin` `viewer`) เป็นเดโม เก็บในเบราว์เซอร์อย่างเดียว
