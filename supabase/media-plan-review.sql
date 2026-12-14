-- Codera Media Plan: อนุมัติรายชิ้น + ฟีดแบ็ค + ส่งลง Google Sheet ของแต่ละแบรนด์
-- รันครั้งเดียวใน SQL Editor ของโปรเจกต์ dera-ai (เพิ่มอย่างเดียว ไม่แตะข้อมูลเดิม)

-- 1) สิทธิ์ต่ออีเมล: viewer = ดูอย่างเดียว · approver = อนุมัติ/ขอแก้ได้ · แถว plan='*' = ทีม Codera (admin)
alter table public.media_plan_viewers add column if not exists role text not null default 'viewer';
do $$ begin
  alter table public.media_plan_viewers add constraint media_plan_viewers_role_chk check (role in ('viewer','approver'));
exception when duplicate_object then null; end $$;
create unique index if not exists media_plan_viewers_email_plan_uq on public.media_plan_viewers (lower(email), plan);

-- 2) บันทึกการตรวจ (เก็บทุกครั้งเป็นประวัติ สถานะปัจจุบัน = แถวล่าสุดของโพสต์นั้น)
create table if not exists public.media_plan_reviews(
  id bigint generated always as identity primary key,
  plan text not null,
  month text not null,                    -- '2027-01'
  post_id text not null,                  -- 'J05'
  post_title text,
  action text not null check (action in ('approved','changes','fixed','comment')),
  feedback text check (char_length(feedback) <= 2000),
  author_email text not null,
  created_at timestamptz not null default now()
);
create index if not exists media_plan_reviews_plan_idx on public.media_plan_reviews (plan, month, post_id, created_at);
alter table public.media_plan_reviews enable row level security;   -- ไม่มี policy: เข้าถึงผ่านฟังก์ชันด้านล่างเท่านั้น

-- 3) ปลายทาง Google Sheet ของแต่ละแบรนด์ (Apps Script web app)
create table if not exists public.media_plan_sheets(
  plan text primary key,
  url text not null check (url like 'https://script.google.com/%'),
  secret text not null,
  sheet_url text
);
alter table public.media_plan_sheets enable row level security;

create extension if not exists pg_net;

-- 4) ฟังก์ชัน
create or replace function public.is_media_plan_admin() returns boolean
language sql stable security definer set search_path to '' as $$
  select exists(select 1 from public.media_plan_viewers v
    where lower(v.email)=lower(coalesce(auth.jwt()->>'email','')) and v.plan='*');
$$;

create or replace function public.media_plan_role(p_plan text) returns text
language sql stable security definer set search_path to '' as $$
  select case
    when public.is_media_plan_admin() then 'admin'
    when exists(select 1 from public.media_plan_viewers v where lower(v.email)=lower(coalesce(auth.jwt()->>'email',''))
                and v.plan=p_plan and v.role='approver') then 'approver'
    when public.can_view_media_plan(p_plan) then 'viewer'
  end;
$$;

create or replace function public.list_media_plan_reviews(p_plan text)
returns table(id bigint, month text, post_id text, action text, feedback text, author_email text, created_at timestamptz)
language sql stable security definer set search_path to '' as $$
  select r.id, r.month, r.post_id, r.action, r.feedback, r.author_email, r.created_at
  from public.media_plan_reviews r
  where r.plan=p_plan and public.can_view_media_plan(p_plan)
  order by r.created_at;
$$;

create or replace function public.submit_media_plan_review(p_plan text, p_month text, p_post text, p_title text, p_action text, p_feedback text)
returns bigint
language plpgsql volatile security definer set search_path to '' as $$
declare
  v_role text := public.media_plan_role(p_plan);
  v_email text := lower(coalesce(auth.jwt()->>'email',''));
  v_id bigint; v_hook record; v_sheet text;
begin
  if v_role is null then raise exception 'no access'; end if;
  if p_action in ('approved','changes') and v_role not in ('approver','admin') then raise exception 'not an approver'; end if;
  if p_action = 'fixed' and v_role <> 'admin' then raise exception 'team only'; end if;
  if p_action = 'changes' and coalesce(btrim(p_feedback),'') = '' then raise exception 'feedback required'; end if;
  if p_month !~ '^\d{4}-\d{2}$' or coalesce(p_post,'') = '' then raise exception 'bad post'; end if;
  insert into public.media_plan_reviews(plan, month, post_id, post_title, action, feedback, author_email)
  values (p_plan, p_month, p_post, left(p_title,200), p_action, nullif(btrim(p_feedback),''), v_email)
  returning id into v_id;
  select * into v_hook from public.media_plan_sheets s where s.plan = p_plan;
  if found then
    perform net.http_post(
      url := v_hook.url,
      body := jsonb_build_object('secret', v_hook.secret, 'id', v_id, 'plan', p_plan, 'month', p_month,
        'post', p_post, 'title', p_title, 'action', p_action, 'feedback', p_feedback, 'by', v_email,
        'at', to_char(now() at time zone 'Asia/Bangkok', 'YYYY-MM-DD HH24:MI')),
      headers := '{"Content-Type":"application/json"}'::jsonb);
  end if;
  return v_id;
end $$;

-- ทีมเพิ่ม/เปลี่ยน/ลบสิทธิ์ของแผนจากหน้าเว็บ (p_role = 'viewer' | 'approver' | null = ลบ)
create or replace function public.set_media_plan_member(p_plan text, p_email text, p_role text)
returns void language plpgsql volatile security definer set search_path to '' as $$
begin
  if not public.is_media_plan_admin() then raise exception 'team only'; end if;
  if p_plan = '*' then raise exception 'use SQL for team rows'; end if;
  if p_role is null then
    delete from public.media_plan_viewers where lower(email)=lower(p_email) and plan=p_plan;
  elsif p_role in ('viewer','approver') and p_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    insert into public.media_plan_viewers(email, plan, role) values (lower(btrim(p_email)), p_plan, p_role)
    on conflict (lower(email), plan) do update set role = excluded.role;
  else raise exception 'bad input'; end if;
end $$;

create or replace function public.list_media_plan_members(p_plan text)
returns table(email text, role text)
language sql stable security definer set search_path to '' as $$
  select v.email, v.role from public.media_plan_viewers v
  where v.plan = p_plan and public.is_media_plan_admin() order by v.created_at;
$$;

create or replace function public.media_plan_sheet_url(p_plan text) returns text
language sql stable security definer set search_path to '' as $$
  select s.sheet_url from public.media_plan_sheets s where s.plan=p_plan and public.can_view_media_plan(p_plan);
$$;

revoke all on function public.submit_media_plan_review(text,text,text,text,text,text) from public, anon;
revoke all on function public.set_media_plan_member(text,text,text) from public, anon;
grant execute on function public.media_plan_role(text), public.list_media_plan_reviews(text),
  public.submit_media_plan_review(text,text,text,text,text,text), public.set_media_plan_member(text,text,text),
  public.list_media_plan_members(text), public.media_plan_sheet_url(text), public.is_media_plan_admin() to authenticated;
