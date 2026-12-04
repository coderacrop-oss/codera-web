alter table "Business" add column if not exists "ownerRole" text;
create table if not exists "BusinessMember"(
  id text primary key,
  "tenantId" text not null,
  "businessId" text not null references "Business"(id) on delete cascade,
  "memberId" text not null references "Member"(id) on delete cascade,
  role text not null,
  status text not null default 'PENDING' check (status in ('PENDING','ACTIVE')),
  "invitedBy" text,
  "createdAt" timestamp without time zone not null default now(),
  unique("businessId","memberId")
);
create index if not exists "BusinessMember_tenant_member" on "BusinessMember"("tenantId","memberId");
alter table "BusinessMember" enable row level security;
