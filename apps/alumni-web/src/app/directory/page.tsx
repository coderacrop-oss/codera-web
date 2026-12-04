import type { Metadata } from "next";
import { headers } from "next/headers";
import { currentTenant } from "@/lib/tenant";
import { allTerms } from "@/config/terms";
import { visibleFields } from "@/config/fields";
import { normaliseHost } from "@/config/registry";
import { tenantIdForHost, withTenant } from "@/lib/db";

export const metadata: Metadata = { title: "ทำเนียบ" };
export const dynamic = "force-dynamic";

export default async function Directory() {
  const t = await currentTenant();
  const w = allTerms(t);
  // Until sign-in lands in this app, show only fields an anonymous-but-signed-in member could see.
  const shown = visibleFields(t, { self: false, sameCohort: false, signedIn: true }).filter((f) => f.directory);

  if (!process.env.DATABASE_URL) {
    return (
      <>
        <h1>{w.members}</h1>
        <div className="card">
          <p>ยังไม่ได้ตั้ง <code>DATABASE_URL</code> สำหรับแอปนี้</p>
          <p className="muted">ช่องที่จะแสดงบนการ์ดของ{t.slug}: {shown.map((f) => f.label).join(", ") || "ไม่มี"}</p>
        </div>
      </>
    );
  }

  const tid = await tenantIdForHost(normaliseHost((await headers()).get("host")));
  if (!tid) return <><h1>{w.members}</h1><p className="muted">โดเมนนี้ยังไม่ได้ผูกในฐานข้อมูล รัน tenant:create --apply</p></>;
  const members = await withTenant(tid, (tx) =>
    tx.member.findMany({
      where: { status: "ACTIVE", listed: true, deletedAt: null },
      select: { id: true, firstName: true, lastName: true, headline: true, extra: true },
      orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
      take: 60,
    }));

  return (
    <>
      <h1>{w.members}</h1>
      <p className="muted">{members.length} คน</p>
      <div className="grid">
        {members.map((m) => {
          const x = (m.extra || {}) as Record<string, unknown>;
          return (
            <div className="card" key={m.id} style={{ margin: 0 }}>
              <b>{m.firstName} {m.lastName}</b>
              {m.headline && <div className="muted">{m.headline}</div>}
              {x.gen != null && <span className="pill">{w.cohort} {String(x.gen)}</span>}
              {shown.map((f) => (x[f.key] != null && x[f.key] !== "" ? <span className="pill" key={f.key}>{String(x[f.key])}</span> : null))}
            </div>
          );
        })}
      </div>
    </>
  );
}
