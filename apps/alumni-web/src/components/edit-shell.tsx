// The prototype's edit page frame: a flush card with title and tabs on the left and a
// "how others see you" card on the right. Used by edit profile, my businesses and privacy.
import Link from "next/link";
import { Avatar } from "./avatar";

export type Tab = { k: string; label: string; href: string };
export const editTabs = (rooms: boolean, biz: boolean, cohort: string, room: string): Tab[] => [
  { k: "me", label: "ข้อมูลส่วนตัว", href: "/profile/edit?tab=me" },
  { k: "edu", label: rooms ? `การศึกษา ${cohort} ${room}` : `การศึกษา ${cohort}`, href: "/profile/edit?tab=edu" },
  { k: "work", label: "การทำงาน", href: "/profile/edit?tab=work" },
  ...(biz ? [{ k: "biz", label: "ธุรกิจ", href: "/business/mine" }] : []),
  { k: "ct", label: "ช่องทางติดต่อ", href: "/profile/edit?tab=ct" },
  { k: "pv", label: "ความเป็นส่วนตัว", href: "/settings/privacy" },
];

export function TabLinks({ tabs, active }: { tabs: Tab[]; active: string }) {
  return <nav className="tabs" aria-label="ส่วนของโปรไฟล์" style={{ padding: "0 12px" }}>{tabs.map((t) => <Link key={t.k} href={t.href} aria-current={t.k === active ? "page" : undefined}>{t.label}</Link>)}</nav>;
}

export function EditShell({ title, sub, tabs, preview, aside, children }: {
  title: React.ReactNode; sub: string; tabs: React.ReactNode; aside?: React.ReactNode; children: React.ReactNode;
  preview: { id: string; name: string; avatar: string | null; headline: string | null; unit: string };
}) {
  return (
    <div className="g2">
      <div className="card flush">
        <div style={{ padding: "18px 20px 0" }}><span className="eyebrow">EDIT PROFILE</span><h1>{title}</h1><p className="muted" style={{ margin: "4px 0 8px" }}>{sub}</p></div>
        {tabs}
        <div style={{ padding: 20 }}>{children}</div>
      </div>
      <PreviewAside preview={preview} aside={aside} />
    </div>
  );
}

type Preview = { id: string; name: string; avatar: string | null; headline: string | null; unit: string };
export function PreviewAside({ preview, aside }: { preview: Preview; aside?: React.ReactNode }) {
  return (
    <aside className="stackv sticky">
      <div className="card"><h3>ตัวอย่างที่คนอื่นเห็น</h3><div style={{ marginTop: 12 }}>
        <article className="pc"><div className="cover k1" /><Avatar name={preview.name} src={preview.avatar} size={64} />
          <div className="body"><span className="nm">{preview.name}</span><p className="hd">{preview.headline || "ยังไม่ได้ใส่ตำแหน่งงาน"}</p><p className="sm muted">{preview.unit}</p>
            <Link className="btn sm" href={`/m/${preview.id}`}>ดูโปรไฟล์</Link></div></article></div></div>
      {aside}
    </aside>
  );
}
