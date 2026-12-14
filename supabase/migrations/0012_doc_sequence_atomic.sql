-- ออกเลขเอกสารแบบ atomic: ไม่มีเลขซ้ำแม้กดยืนยันพร้อมกัน
create or replace function next_doc_no(p_tenant text, p_type text, p_year int) returns int
language sql security definer set search_path = public as $$
  insert into "DocSequence" ("tenantId", type, year, next) values (p_tenant, p_type, p_year, 2)
  on conflict ("tenantId", type, year) do update set next = "DocSequence".next + 1
  returning next - 1;
$$;
revoke all on function next_doc_no(text, text, int) from public, anon, authenticated;
create unique index if not exists taxdoc_number on "TaxDocument" ("tenantId", number);
