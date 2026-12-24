-- Codera Academy: ลงทะเบียน 10 ที่ ห้องเรียน ฟีดแบ็คหลังเรียน และหน้าทีม
-- รันครั้งเดียวใน SQL Editor ของโปรเจกต์ dera-ai (เพิ่มอย่างเดียว ไม่แตะข้อมูลเดิม)
-- ต้องรัน media-plan-review.sql มาก่อน เพราะใช้ is_media_plan_admin() ตรวจว่าเป็นทีม Codera

create table if not exists public.academy_settings(
  id boolean primary key default true check (id),
  seats int not null default 10 check (seats >= 0),
  is_open boolean not null default true
);
insert into public.academy_settings(id) values (true) on conflict do nothing;

create table if not exists public.academy_students(
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  name text not null check (char_length(name) between 1 and 60),
  shop text check (char_length(shop) <= 80),
  sells text not null check (char_length(sells) between 1 and 200),
  contact text not null check (char_length(contact) between 1 and 80),
  hope text check (char_length(hope) <= 500),
  skill text check (skill in ('never','some','often')),
  status text not null check (status in ('confirmed','waitlist','cancelled')),
  round int not null default 1,
  terms_version text not null,
  terms_at timestamptz not null default now(),
  review_ok boolean not null,
  review_withdrawn_at timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.academy_progress(
  student_id uuid not null references public.academy_students(id) on delete cascade,
  lesson text not null check (lesson in ('0','1','2','3','4','5','6')),
  answer text check (char_length(answer) <= 1000),
  follow text check (follow in ('self','stuck','cannot')),
  stuck text check (char_length(stuck) <= 500),
  updated_at timestamptz not null default now(),
  primary key (student_id, lesson)
);
create table if not exists public.academy_feedback(
  student_id uuid primary key references public.academy_students(id) on delete cascade,
  "like" int not null check ("like" between 1 and 5),
  follow int not null check (follow between 1 and 5),
  best text not null check (best in ('0','1','2','3','4','5','6')),
  fix text not null check (fix in ('0','1','2','3','4','5','6')),
  change text not null check (char_length(change) between 1 and 1000),
  made text check (char_length(made) <= 1000),
  review text not null check (char_length(review) between 1 and 600),
  show text not null check (show in ('shop','name','anon')),
  link text check (link is null or link ~* '^https?://' and char_length(link) <= 500),
  photo_ok boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists public.academy_consults(
  student_id uuid primary key references public.academy_students(id) on delete cascade,
  topic text not null check (char_length(topic) between 1 and 1000),
  "when" text not null check (char_length("when") between 1 and 200),
  created_at timestamptz not null default now()
);
-- คลิปของแต่ละบท ใส่รหัส YouTube 11 ตัว เมื่อคลิปพร้อม
create table if not exists public.academy_videos(
  lesson text primary key check (lesson in ('0','1','2','3','4','5','6')),
  youtube_id text not null check (youtube_id ~ '^[A-Za-z0-9_-]{11}$')
);
-- ไฟล์ใน bucket academy: need_answer = ต้องตอบคำถามของบทนั้นก่อน
create table if not exists public.academy_files(
  name text primary key,
  lesson text not null check (lesson in ('0','1','2','3','4','5','6')),
  need_answer boolean not null default false
);
insert into public.academy_files(name, lesson, need_answer) values
  ('setup-session.md','0',false),('unlock-0.md','0',true),
  ('new-brand.md','1',false),('look-and-fix.md','1',false),('unlock-1.md','1',true),
  ('label.md','2',false),('unlock-2.md','2',true),('brand-book.md','2',true),
  ('improve-step-by-step.md','3',false),('improve-steps.jpg','3',false),('unlock-3.md','3',true),('unlock-4.md','4',true),
  ('unlock-5.md','5',true),('product-plan.md','5',true),('work-console.html','5',true),
  ('page-check.md','6',false),('unlock-6.md','6',true),('finish-course.md','6',true),('thank-you.html','6',true)
on conflict (name) do nothing;

-- เปิด RLS โดยไม่มี policy: อ่านเขียนได้ผ่านฟังก์ชันด้านล่างเท่านั้น
alter table public.academy_settings enable row level security;
alter table public.academy_students enable row level security;
alter table public.academy_progress enable row level security;
alter table public.academy_feedback enable row level security;
alter table public.academy_consults enable row level security;
alter table public.academy_videos enable row level security;
alter table public.academy_files enable row level security;

create or replace function public.academy_student_id(p_confirmed boolean default true) returns uuid
language sql stable security definer set search_path to '' as $$
  select s.id from public.academy_students s
  where s.email = lower(auth.jwt()->>'email') and (not p_confirmed or s.status = 'confirmed');
$$;

create or replace function public.academy_seats() returns jsonb
language sql stable security definer set search_path to '' as $$
  select jsonb_build_object('total', c.seats, 'open', c.is_open, 'left', case when c.is_open then
    greatest(0, c.seats - (select count(*) from public.academy_students s where s.status='confirmed' and s.round=1)) else 0 end)
  from public.academy_settings c;
$$;

create or replace function public.academy_join(p jsonb) returns text
language plpgsql volatile security definer set search_path to '' as $$
declare v_email text := lower(coalesce(auth.jwt()->>'email','')); v_status text; v_cfg public.academy_settings; v_used int;
begin
  if v_email = '' then raise exception 'login required'; end if;
  if coalesce(p->>'ok_review','') <> 'true' or coalesce(p->>'ok_terms','') <> 'true' then raise exception 'terms required'; end if;
  -- ล็อกแถวตั้งค่า: คนกดพร้อมกันต้องเข้าคิวทีละคน ที่นั่งจึงไม่เกิน
  select * into v_cfg from public.academy_settings for update;
  select s.status into v_status from public.academy_students s where s.email = v_email;
  if found then return v_status; end if;
  select count(*) into v_used from public.academy_students s where s.status='confirmed' and s.round=1;
  v_status := case when v_cfg.is_open and v_used < v_cfg.seats then 'confirmed' else 'waitlist' end;
  insert into public.academy_students(email,name,shop,sells,contact,hope,skill,status,terms_version,review_ok)
  values (v_email, btrim(p->>'name'), nullif(btrim(p->>'shop'),''), btrim(p->>'sells'), btrim(p->>'contact'),
    nullif(btrim(p->>'hope'),''), p->>'skill', v_status, '2026-12-25', true);
  return v_status;
end $$;

create or replace function public.academy_room() returns jsonb
language sql stable security definer set search_path to '' as $$
  with me as (select * from public.academy_students s where s.id = public.academy_student_id(false))
  select jsonb_build_object(
    'student', (select jsonb_build_object('name',name,'shop',shop,'contact',contact,'status',status,'review_ok',review_ok) from me),
    'progress', coalesce((select jsonb_object_agg(g.lesson, jsonb_build_object('answer',g.answer,'follow',g.follow,'stuck',g.stuck))
      from public.academy_progress g join me on me.id=g.student_id), '{}'),
    'feedback', (select to_jsonb(f) - 'student_id' from public.academy_feedback f join me on me.id=f.student_id),
    'consult', (select to_jsonb(c) - 'student_id' from public.academy_consults c join me on me.id=c.student_id),
    'videos', case when (select status from me)='confirmed' then coalesce((select jsonb_object_agg(v.lesson, v.youtube_id) from public.academy_videos v),'{}') else '{}'::jsonb end);
$$;

create or replace function public.academy_save_lesson(p_lesson text, p jsonb) returns void
language plpgsql volatile security definer set search_path to '' as $$
declare v_id uuid := public.academy_student_id();
begin
  if v_id is null then raise exception 'no access'; end if;
  if p ? 'answer' and coalesce(btrim(p->>'answer'),'') = '' then raise exception 'answer required'; end if;
  insert into public.academy_progress(student_id,lesson,answer,follow,stuck)
  values (v_id, p_lesson, btrim(p->>'answer'), p->>'follow', nullif(btrim(p->>'stuck'),''))
  on conflict (student_id,lesson) do update set
    answer = case when p ? 'answer' then excluded.answer else public.academy_progress.answer end,
    follow = case when p ? 'follow' then excluded.follow else public.academy_progress.follow end,
    stuck  = case when p ? 'stuck'  then excluded.stuck  else public.academy_progress.stuck  end,
    updated_at = now();
end $$;

create or replace function public.academy_send_feedback(p jsonb) returns void
language plpgsql volatile security definer set search_path to '' as $$
declare v_id uuid := public.academy_student_id();
begin
  if v_id is null then raise exception 'no access'; end if;
  insert into public.academy_feedback(student_id,"like",follow,best,fix,change,made,review,show,link,photo_ok)
  values (v_id,(p->>'like')::int,(p->>'follow')::int,p->>'best',p->>'fix',btrim(p->>'change'),nullif(btrim(p->>'made'),''),
    btrim(p->>'review'),p->>'show',nullif(btrim(p->>'link'),''),coalesce((p->>'photo_ok')::boolean,false));
end $$;

create or replace function public.academy_ask_consult(p jsonb) returns void
language plpgsql volatile security definer set search_path to '' as $$
declare v_id uuid := public.academy_student_id();
begin
  if v_id is null then raise exception 'no access'; end if;
  insert into public.academy_consults(student_id,topic,"when") values (v_id, btrim(p->>'topic'), btrim(p->>'when'));
end $$;

create or replace function public.academy_withdraw_review() returns void
language sql volatile security definer set search_path to '' as $$
  update public.academy_students set review_ok=false, review_withdrawn_at=now()
  where id = public.academy_student_id(false) and review_ok;
$$;

create or replace function public.academy_team() returns jsonb
language plpgsql stable security definer set search_path to '' as $$
begin
  if not public.is_media_plan_admin() then return null; end if;
  return jsonb_build_object(
    'students', coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'email',s.email,'name',s.name,'shop',s.shop,'sells',s.sells,'contact',s.contact,
        'hope',s.hope,'status',s.status,'done',(select count(*) from public.academy_progress g where g.student_id=s.id and g.follow is not null)) order by s.created_at)
      from public.academy_students s),'[]'),
    'lessons', coalesce((select jsonb_agg(jsonb_build_object('lesson',g.lesson,'name',s.name,'follow',g.follow,'stuck',coalesce(g.stuck,'')))
      from public.academy_progress g join public.academy_students s on s.id=g.student_id where g.follow is not null),'[]'),
    -- ถอนสิทธิ์แล้ว ข้อความรีวิวและภาพไม่ถูกส่งออกมาเลย
    'feedback', coalesce((select jsonb_agg((to_jsonb(f) - 'student_id') || jsonb_build_object('name',s.name,'shop',s.shop,'review_ok',s.review_ok)
        || case when s.review_ok then '{}'::jsonb else '{"review":null,"link":null,"photo_ok":false}'::jsonb end order by f.created_at desc)
      from public.academy_feedback f join public.academy_students s on s.id=f.student_id),'[]'),
    'consults', coalesce((select jsonb_agg(jsonb_build_object('topic',c.topic,'when',c."when",'name',s.name,'contact',s.contact) order by c.created_at)
      from public.academy_consults c join public.academy_students s on s.id=c.student_id),'[]'));
end $$;

create or replace function public.academy_set_status(p_id uuid, p_status text) returns void
language plpgsql volatile security definer set search_path to '' as $$
declare v_cfg public.academy_settings;
begin
  if not public.is_media_plan_admin() then raise exception 'team only'; end if;
  select * into v_cfg from public.academy_settings for update;
  if p_status='confirmed' and (select count(*) from public.academy_students s where s.status='confirmed' and s.round=1 and s.id<>p_id) >= v_cfg.seats
    then raise exception 'full'; end if;
  update public.academy_students set status=p_status where id=p_id;
end $$;

create or replace function public.academy_can_read_file(p_name text) returns boolean
language sql stable security definer set search_path to '' as $$
  select public.is_media_plan_admin() or exists(
    select 1 from public.academy_files f where f.name=p_name and public.academy_student_id() is not null
      and (not f.need_answer or exists(select 1 from public.academy_progress g
        where g.student_id=public.academy_student_id() and g.lesson=f.lesson and g.answer is not null)));
$$;

-- Supabase ให้สิทธิ์ anon เรียกฟังก์ชันใหม่อัตโนมัติ จึงถอนก่อนแล้วให้เฉพาะที่ต้องใช้
revoke all on function public.academy_student_id(boolean), public.academy_seats(), public.academy_join(jsonb), public.academy_room(),
  public.academy_save_lesson(text,jsonb), public.academy_send_feedback(jsonb), public.academy_ask_consult(jsonb), public.academy_withdraw_review(),
  public.academy_team(), public.academy_set_status(uuid,text), public.academy_can_read_file(text) from public, anon, authenticated;
grant execute on function public.academy_seats() to anon, authenticated;
grant execute on function public.academy_join(jsonb), public.academy_room(), public.academy_save_lesson(text,jsonb), public.academy_send_feedback(jsonb),
  public.academy_ask_consult(jsonb), public.academy_withdraw_review(), public.academy_team(), public.academy_set_status(uuid,text),
  public.academy_can_read_file(text) to authenticated;

-- ไฟล์เรียนอยู่ใน bucket ส่วนตัว โหลดได้เฉพาะคนที่มีสิทธิ์
insert into storage.buckets(id, name, public) values ('academy','academy',false) on conflict (id) do nothing;
drop policy if exists academy_read on storage.objects;
create policy academy_read on storage.objects for select to authenticated
  using (bucket_id='academy' and public.academy_can_read_file(name));
