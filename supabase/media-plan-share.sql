-- Codera Media Plan: ลิงก์แชร์ทีละโพสต์ (คนเปิดลิงก์เห็นแค่ตัวอย่างโพสต์นั้น ไม่ต้องล็อกอิน)
-- รันครั้งเดียวใน SQL Editor ของโปรเจกต์ dera-ai (เพิ่มอย่างเดียว ไม่แตะข้อมูลเดิม)
-- ใช้คู่กับ Edge Function supabase/functions/media-plan-share (deploy แบบ verify_jwt=false)

create extension if not exists pgcrypto with schema extensions;

create table if not exists public.media_plan_shares(
  token text primary key,                 -- สุ่ม 24 ไบต์ (base64url 32 ตัว) เดาไม่ได้
  plan text not null,
  month text not null,                    -- '2027-01'
  post_id text not null,                  -- 'J05'
  created_by text not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create unique index if not exists media_plan_shares_post_uq on public.media_plan_shares (plan, month, post_id) where revoked_at is null;
alter table public.media_plan_shares enable row level security;   -- ไม่มี policy: anon/authenticated อ่านตรงไม่ได้ ใช้ผ่านฟังก์ชันและ Edge Function เท่านั้น

-- ขอลิงก์ของโพสต์ (คนที่ดูแผนนั้นได้เท่านั้น) · โพสต์เดิมได้ token เดิม
create or replace function public.create_media_plan_share(p_plan text, p_month text, p_post text)
returns text language plpgsql volatile security definer set search_path to '' as $$
declare v text;
begin
  if not public.can_view_media_plan(p_plan) then raise exception 'no access'; end if;
  if p_month !~ '^\d{4}-\d{2}$' or coalesce(p_post,'') = '' or length(p_post) > 40 then raise exception 'bad post'; end if;
  select s.token into v from public.media_plan_shares s
    where s.plan=p_plan and s.month=p_month and s.post_id=p_post and s.revoked_at is null;
  if v is not null then return v; end if;
  v := translate(encode(extensions.gen_random_bytes(24),'base64'),'+/','-_');
  insert into public.media_plan_shares(token, plan, month, post_id, created_by)
  values (v, p_plan, p_month, p_post, lower(coalesce(auth.jwt()->>'email','')))
  on conflict do nothing;
  if not found then  -- มีคนสร้างพร้อมกัน ใช้ของเขา
    select s.token into v from public.media_plan_shares s
      where s.plan=p_plan and s.month=p_month and s.post_id=p_post and s.revoked_at is null;
  end if;
  return v;
end $$;

-- ยกเลิกลิงก์ของโพสต์ (ทีม Codera เท่านั้น) · กดคัดลอกลิงก์อีกครั้งจะได้ลิงก์ใหม่
create or replace function public.revoke_media_plan_share(p_plan text, p_month text, p_post text)
returns void language plpgsql volatile security definer set search_path to '' as $$
begin
  if not public.is_media_plan_admin() then raise exception 'team only'; end if;
  update public.media_plan_shares set revoked_at = now()
  where plan=p_plan and month=p_month and post_id=p_post and revoked_at is null;
end $$;

revoke all on function public.create_media_plan_share(text,text,text) from public, anon;
revoke all on function public.revoke_media_plan_share(text,text,text) from public, anon;
grant execute on function public.create_media_plan_share(text,text,text), public.revoke_media_plan_share(text,text,text) to authenticated;
