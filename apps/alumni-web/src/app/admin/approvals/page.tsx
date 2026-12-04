import type { Metadata } from "next";
import { allTerms } from "@/config/terms";
import { withTenant } from "@/lib/db";
import { requireAdmin } from "@/server/context";
import { genOf } from "@/server/rules";
import { decideAction } from "./actions";

export const metadata: Metadata = { title: "อนุมัติสมาชิก" };
export const dynamic = "force-dynamic";

const MATCH: Record<string, string> = { EXACT: "ตรงรายชื่อ", CONFLICT: "ข้อมูลขัดกัน", NONE: "ไม่พบในรายชื่อ" };

export default async function Approvals({ searchParams }: { searchParams: Promise<{ e?: string; done?: string }> }) {
  const c = await requireAdmin("/admin/approvals");
  const sp = await searchParams;
  const w = allTerms(c.cfg);
  const rows = await withTenant(c.tid, (tx) => tx.signupRequest.findMany({
    where: { tenantId: c.tid, decision: null, ...(c.owner ? {} : { unitId: { in: c.leads.map((g) => `${c.tid}-g${g}`) } }) },
    orderBy: { createdAt: "asc" }, take: 100,
    select: { userId: true, unitId: true, match: true, submitted: true, createdAt: true, user: { select: { email: true } } },
  }));
  return (
    <div className="stack">
      <div><span className="eyebrow">ผู้ดูแล · {c.owner ? "ทุกรุ่น" : `${w.cohort} ${c.leads.join(", ")}`}</span><h1>คำขอสมัครรออนุมัติ</h1></div>
      {sp.e && <p className="err" role="alert">{sp.e}</p>}
      {sp.done && <p className="ok" role="status">{sp.done === "approved" ? "อนุมัติแล้ว" : "ปฏิเสธแล้ว"}</p>}
      {!rows.length ? <p className="card muted">ไม่มีคำขอค้าง</p> : (
        <ul className="stack list-plain">
          {rows.map((r) => {
            const s = (r.submitted || {}) as Record<string, string>;
            return (
              <li key={r.userId} className="card req">
                <div><b>{s.fn} {s.ln}</b> <span className="pill">{w.cohort} {genOf(r.unitId)}</span> <span className={"pill " + (r.match === "EXACT" ? "good" : "warn")}>{MATCH[r.match]}</span>
                  <div className="muted sm">{r.user.email}{s.sid ? ` · รหัส ${s.sid}` : ""} · ส่งเมื่อ {r.createdAt.toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" })}</div></div>
                <form action={decideAction} className="row">
                  <input type="hidden" name="userId" value={r.userId} />
                  <input name="reason" placeholder="เหตุผล (ถ้าปฏิเสธ)" aria-label="เหตุผล" maxLength={200} />
                  <button className="btn pri" name="approve" value="1">อนุมัติ</button>
                  <button className="btn" name="approve" value="0">ปฏิเสธ</button>
                </form>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
