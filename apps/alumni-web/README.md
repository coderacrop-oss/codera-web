# alumni-web

แอประบบศิษย์เก่าตาม spec: Next.js (App Router) + Prisma + ไฟล์ตั้งค่าสมาคม (tenant config) ที่ตรวจด้วย zod
ใช้ฐานข้อมูล Supabase ตัวเดียวกับระบบปัจจุบัน (`alumni/` + edge function) จึงย้ายทีละหน้าได้

## โครงสร้าง

| ที่อยู่ | หน้าที่ |
|---|---|
| `tenants/<slug>.json` | ตั้งค่าสมาคม 1 ไฟล์ต่อ 1 สมาคม: โดเมน คำเรียก (`terms`) ช่องโปรไฟล์เพิ่ม (`fields`) วิธีสมัคร ฟีเจอร์ |
| `src/config/schema.ts` | zod schema ของไฟล์ตั้งค่า ห้ามใส่ความลับ (repo เป็น public) |
| `src/config/fields.ts` | สร้างตัวตรวจข้อมูลจาก `fields` ใช้ทั้งฟอร์มและฝั่งเซิร์ฟเวอร์ |
| `src/config/terms.ts` | คำเรียกของแต่ละสมาคม เช่น รุ่น / ปีที่จบ |
| `src/config/registry.ts` | หา tenant จากโดเมนของคำขอ |
| `src/lib/db.ts` | Prisma 7 + `withTenant()` ตั้ง `app.tenant_id` ทุกทรานแซกชัน ให้ RLS กันข้อมูลข้ามสมาคม |
| `prisma/schema.prisma` | ตรงกับฐานข้อมูลจริงหลัง migration 0014 (migration ยังอยู่ที่ `supabase/migrations`) |

## คำสั่ง

```bash
npm ci
npm run tenant:validate              # ตรวจทุกไฟล์ใน tenants/ (CI ใช้ --check)
npm run tenant:create -- --slug school-f --name "สมาคมศิษย์เก่าโรงเรียน ฉ" \
  --org-code SCHF --owner admin@school-f.ac.th [--domain alumni.school-f.ac.th] [--from demo-school]
npm run tenant:create -- ... --apply # สร้างแถว Tenant/Domain/ConfigVersion (DATABASE_URL ของ platform_admin)
npm test                             # vitest
npm run dev                          # เปิด http://demo-school.localhost:3000
```

ขั้นขึ้นสมาคมใหม่: `tenant:create` → เปิด PR ไฟล์ `tenants/<slug>.json` → CI ตรวจ zod → `--apply` บน staging → merge → `--apply` บน production

## ตัวแปรแวดล้อม

- `DATABASE_URL` ของ role `app_user` (ข้าม RLS ไม่ได้) สำหรับตัวแอป
- `DATABASE_URL` ของ role `platform_admin` สำหรับ `tenant:create --apply` เท่านั้น

## ยังไม่ทำ

- เข้าสู่ระบบ (Google + OTP อีเมล) และบันทึกโปรไฟล์ลงฐานข้อมูล ตอนนี้ฟอร์มตรวจข้อมูลอย่างเดียว
- ย้ายหน้าที่เหลือจาก `alumni/` มาทีละหน้า
- Deploy บน Vercel, Cloudflare (DNS/SSL โดเมนลูกค้า) และ R2 สำหรับรูป ต้องใช้บัญชีของ Codera
