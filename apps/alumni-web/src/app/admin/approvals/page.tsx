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
    <>
      <div><span className="eyebrow">{c.owner ? `ทุก${w.cohort}` : `${w.cohort} ${c.leads.join(", ")}`}</span><h1>คำขอสมัคร<em>รออนุมัติ</em></h1></div>
      {sp.e && <p className="err" role="alert">{sp.e}</p>}
      {sp.done && <p className="ok" role="status">{sp.done === "approved" ? "อนุมัติแล้ว" : "ปฏิเสธแล้ว"}</p>}
      {!rows.length ? <div className="card empty"><h3>ไม่มีคำขอค้าง</h3></div> : (
        <div className="card flush"><div className="scroll"><table className="stack"><thead><tr><th>ชื่อ</th><th>{w.cohort}</th><th>ตรวจกับรายชื่อ</th><th>ส่งเมื่อ</th><th></th></tr></thead><tbody>
          {rows.map((r) => {
            const s = (r.submitted || {}) as Record<string, string>;
            return (
              <tr key={r.userId} className="req">
                <td data-l="ชื่อ"><b>{s.fn} {s.ln}</b><br /><span className="sm muted">{r.user.email}{s.sid ? ` · รหัส ${s.sid}` : ""}</span></td>
                <td data-l={w.cohort}>{w.cohort} {genOf(r.unitId)}</td>
                <td data-l="ตรวจกับรายชื่อ"><span className={"pill " + (r.match === "EXACT" ? "p-ok" : r.match === "CONFLICT" ? "p-bad" : "p-wait")}>{MATCH[r.match]}</span></td>
                <td data-l="ส่งเมื่อ" className="sm">{r.createdAt.toLocaleString("th-TH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Bangkok" })}</td>
                <td><form action={decideAction} className="row" style={{ flexWrap: "wrap" }}>
                  <input type="hidden" name="userId" value={r.userId} />
                  <input className="t" name="reason" placeholder="เหตุผล (ถ้าปฏิเสธ)" aria-label="เหตุผล" maxLength={200} style={{ flex: "1 1 160px", minWidth: 0 }} />
                  <button className="btn sm pri" name="approve" value="1">อนุมัติ</button>
                  <button className="btn sm danger" name="approve" value="0">ปฏิเสธ</button>
                </form></td>
              </tr>
            );
          })}</tbody></table></div></div>
      )}
    </>
  );
}
