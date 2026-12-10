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
| `src/server/context.ts` | ใครเข้าใช้อยู่: Google user, บัญชีและสมาชิกในสมาคมนี้, สิทธิ์ และยอมรับเงื่อนไขฉบับล่าสุดหรือยัง (`requireAuth` / `requireMember` / `requireAdmin`) |
| `src/server/rules.ts` | กฎเดียวกับ edge function: ใครเห็นช่องไหน (`canSee`) รูปแบบรหัสสมาชิก ฉบับเงื่อนไข (`TERMS_VER`) |
| `src/server/signup.ts`, `members.ts` | สมัคร ค้นหา โปรไฟล์ ความเป็นส่วนตัว ดาวน์โหลดข้อมูลและลบบัญชีตาม PDPA |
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

# รันทั้งระบบในเครื่องโดยไม่ใช้ฐานข้อมูลจริงหรือ Google
DATABASE_URL=pglite:.local-db npm run db:seed
DATABASE_URL=pglite:.local-db ALUMNI_TEST_AUTH=1 npm run dev
#   เข้า /login แล้วใช้ฟอร์มทดสอบ รหัสผู้ใช้: owner, lead31, mem30, mem31, oldterms (ยังไม่ยอมรับเงื่อนไข)
#   สมัครใหม่ด้วยปีที่จบ 32 รหัส DEMO32 จะตรงรายชื่อและเข้าได้ทันที
npm run build && npm run e2e         # กดผ่านทุกหน้าด้วย Chromium (ต้องมี playwright)
```

## หน้าที่มีแล้ว

| หน้า | |
|---|---|
| `/login` | เข้าด้วย Google (Supabase Auth โปรเจกต์เดียวกับระบบเดิม) |
| `/join`, `/pending` | สมัคร ต้องติ๊กยอมรับเงื่อนไขและนโยบายความเป็นส่วนตัว ตรงรายชื่อเข้าได้ทันที ไม่ตรงรอผู้ดูแล |
| `/accept` | สมาชิกที่ยังไม่ยอมรับเงื่อนไขฉบับล่าสุดต้องยอมรับก่อนเข้าหน้าอื่น บันทึกฉบับ เวลา และ IP |
| `/terms`, `/privacy` | เงื่อนไขการใช้งานและนโยบายความเป็นส่วนตัว (PDPA) |
| `/`, `/directory`, `/m/[id]` | หน้าแรก ทำเนียบ (ค้นหา กรองรุ่น) โปรไฟล์ที่แสดงตามสิทธิ์การมองเห็น |
| `/profile/edit` | ข้อมูลพื้นฐาน งาน ช่องทางติดต่อ และช่องเพิ่มของแต่ละสมาคม |
| `/settings/privacy` | ใครเห็นอะไร รับข่าวทางอีเมล/LINE ดาวน์โหลดข้อมูลของฉัน (`/api/my-data`) ลบบัญชี |
| `/admin/approvals` | ผู้ดูแลสูงสุดอนุมัติทุกรุ่น ประธานรุ่นอนุมัติเฉพาะรุ่นตัวเอง |
| `/profile/edit?photo=1` | รูปโปรไฟล์ (JPG PNG WebP ไม่เกิน 5 MB ตรวจจากเนื้อไฟล์) และประวัติการศึกษา 3 แถว |
| `/business`, `/business/mine` | ธุรกิจศิษย์เก่า ค้นหา กรองหมวด ธุรกิจของฉันสูงสุด 5 แห่ง รูป 3 รูป ทีมงานที่ต้องกดยืนยันก่อนแสดง |
| `/org`, `/org/[gen]` | แผนผังปีที่จบ ตัวแทนรุ่น รหัสเชิญเข้ารุ่น ผู้ดูแลตั้งหรือถอนประธานรุ่นได้ |
| `/admin` | หน้ารวมผู้ดูแลและบันทึกการใช้งาน |
| `/admin/members` | ระงับ เปิดใช้ ย้ายรุ่น ลบสมาชิก |
| `/admin/io` | นำเข้ารายชื่อ (เบราว์เซอร์แปลงเป็นค่า hash ก่อนส่ง ไม่เก็บชื่อหรือรหัสจริง) ส่งออก CSV เปิดใน Excel ได้ (`/api/export`) |
| `/admin/broadcast` | ส่งข่าวในแอปและอีเมลเฉพาะคนที่ยินยอม ตั้งเวลาได้ เกิน 500 คนต้องมีผู้ดูแลอีกคนอนุมัติ |
| `/donate`, `/admin/donations` | แคมเปญบริจาค แนบสลิป ยืนยันยอด ออกใบเสร็จ PDF เลขต่อเนื่อง เลขผู้เสียภาษีเข้ารหัส |
| `/api/edonation` | ไฟล์ .txt (Tab, Windows-874) ตามแม่แบบอัปโหลดของระบบ e-Donation กรมสรรพากร จากใบเสร็จที่ผู้บริจาคขอลดหย่อน กรมฯ ไม่มี API ให้หน่วยรับบริจาค ผู้ดูแลอัปโหลดไฟล์เองแล้วกดบันทึกว่าส่งแล้ว |
| `/join` (OTP) | รุ่นที่เข้าตั้งแต่ `signup.memberId.recentFromEntryYear` ยืนยันด้วยรหัส 6 หลักที่ส่งไป `{รหัส}@โดเมน` ตาม `recentVerify` เข้าใช้ได้ทันที ต้องมีบัญชีอีเมล (ขององค์กรใน `/admin/settings` หรือ `RESEND_API_KEY`) |
| `/admin/settings` | ผู้ดูแลสูงสุดใส่บัญชีอีเมลขององค์กรเอง (Gmail ผ่าน SMTP พอร์ต 465 ด้วย App Password, Resend หรือ Brevo ฟรีทุกเจ้า) และ Channel access token ของ LINE OA เก็บเข้ารหัส AES-GCM ใน `Tenant.config.secrets` ผ่านฟังก์ชัน `tenant_set_secret` (migration 0016) หน้าเว็บเห็นแค่ 4 ตัวท้าย มีปุ่มส่งอีเมลทดสอบและตรวจ LINE (ชื่อ OA และโควตาเดือนนี้) บรอดแคสต์ช่อง LINE ส่งด้วย broadcast API ถึงทุกคนที่แอด OA |

ขั้นขึ้นสมาคมใหม่: `tenant:create` → เปิด PR ไฟล์ `tenants/<slug>.json` → CI ตรวจ zod → `--apply` บน staging → merge → `--apply` บน production

## ตัวแปรแวดล้อม

- `DATABASE_URL` ของ role `app_user` (ข้าม RLS ไม่ได้) สำหรับตัวแอป
- `DATABASE_URL` ของ role `platform_admin` สำหรับ `tenant:create --apply` เท่านั้น
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` ถ้าไม่ตั้งใช้โปรเจกต์ Auth เดิม
- `STORAGE_URL`, `STORAGE_SERVICE_KEY` Supabase Storage ของโปรเจกต์ข้อมูล (bucket `avatars`, `slips`, `receipts`) ถ้าไม่ตั้งเก็บไฟล์ในโฟลเดอร์ `STORAGE_DIR`
- `FILE_SIGNING_KEY` ใช้เซ็นลิงก์ไฟล์ส่วนตัวในโหมดเก็บไฟล์ในเครื่อง
- `TAX_KEY` กุญแจเข้ารหัสเลขผู้เสียภาษี ต้องตรงกับ edge function `alumni`
- `RESEND_API_KEY` บัญชีอีเมลกลางของแพลตฟอร์ม ใช้เมื่อองค์กรยังไม่ได้ใส่บัญชีของตัวเอง อีเมลบรอดแคสต์จริงส่งโดย cron ของ edge function (ใช้บัญชีขององค์กรก่อนเช่นกัน)
- `TAX_KEY` กุญแจเข้ารหัสเลขผู้เสียภาษีและ API key ขององค์กร ต้องตั้งค่าเดียวกันทั้ง Vercel และ secret ของ edge function
- `LINE_API` ใช้ในเทสต์เท่านั้น (เฉพาะ `pglite:`) ชี้ไปที่ตัวจำลอง api.line.me
- `MAIL_OUTBOX` ใช้ในเทสต์เท่านั้น ใช้ได้เฉพาะฐานข้อมูล `pglite:` อีเมลทุกฉบับจะถูกเขียนลงไฟล์นี้แทนการส่ง (บันทึกด้วยว่าส่งผ่านบัญชีไหน)
- `ALUMNI_TEST_AUTH=1` เปิดฟอร์มเข้าระบบทดสอบ ใช้ได้เฉพาะ dev หรือฐานข้อมูล `pglite:` ห้ามตั้งบนเครื่องจริง

## ยังไม่ทำ

- ส่ง LINE รอ token ของ LINE OA
- Deploy บน Vercel, Cloudflare (DNS/SSL โดเมนลูกค้า) และ R2 สำหรับรูป ต้องใช้บัญชีของ Codera
