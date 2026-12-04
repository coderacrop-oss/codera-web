-- ใบเสร็จออกทีหลังได้ (PDF สร้างหลังยืนยันเงิน) จึงต้องว่างได้
alter table "TaxDocument" alter column "pdfKey" drop not null;
-- ยืนยันเงิน + ออกเลข + สร้างเอกสาร ใน transaction เดียว: ล้มก็ไม่เสียเลข ไม่มีเลขเว้น
create or replace function confirm_payment(p_tenant text, p_pledge text, p_actor text, p_type text, p_year int, p_docid text) returns text
language plpgsql security definer set search_path = public as $$
declare pid text; n int; num text;
begin
  update "Payment" set status = 'confirmed', "confirmedBy" = p_actor, "confirmedAt" = now()
   where "tenantId" = p_tenant and "pledgeId" = p_pledge and status <> 'confirmed' returning id into pid;
  if pid is null then return null; end if;
  insert into "DocSequence" ("tenantId", type, year, next) values (p_tenant, p_type, p_year, 2)
  on conflict ("tenantId", type, year) do update set next = "DocSequence".next + 1 returning next - 1 into n;
  num := p_type || '-' || p_year || '-' || lpad(n::text, 4, '0');
  insert into "TaxDocument" (id, "tenantId", "pledgeId", type, number, "eDonation", "issuedAt") values (p_docid, p_tenant, p_pledge, p_type, num, 'pending', now());
  return num;
end $$;
revoke all on function confirm_payment(text, text, text, text, int, text) from public, anon, authenticated;
