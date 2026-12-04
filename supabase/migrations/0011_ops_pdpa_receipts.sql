-- ค่าลับฝั่งเซิร์ฟเวอร์ (คีย์ cron และคีย์เทสต์) อ่านได้เฉพาะ service role
create table if not exists "AppSecret" (name text primary key, value text not null, "updatedAt" timestamp default now());
alter table "AppSecret" enable row level security;
-- ใบเสร็จ PDF เก็บแบบส่วนตัว เปิดผ่าน signed URL เท่านั้น
insert into storage.buckets (id, name, public) values ('receipts', 'receipts', false) on conflict (id) do nothing;
-- คิวอีเมลบรอดแคสต์และงานตั้งเวลา
create index if not exists delivery_queue on "Delivery" ("channel", "status") where status = 'queued';
create index if not exists broadcast_due on "Broadcast" ("status", "scheduledAt") where status = 'scheduled';
-- ลบข้อมูลตัวเองตาม PDPA
alter type "UserStatus" add value if not exists 'DELETED';
create extension if not exists pg_net;
create extension if not exists pg_cron;
