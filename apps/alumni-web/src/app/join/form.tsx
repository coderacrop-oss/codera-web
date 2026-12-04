"use client";
import { useActionState, useState } from "react";
import { memberIdChecks } from "@/server/rules";
import { joinAction, type JoinState } from "./actions";

type Rule = Parameters<typeof memberIdChecks>[2];
export function JoinForm(p: { gens: number[]; base: number; cohort: string; idLabel: string; rule: Rule; methods: string[]; defaults: { fn: string; ln: string }; link?: { token: string; gen: number | null } | null }) {
  const [s, act, pending] = useActionState<JoinState, FormData>(joinAction, {});
  const v = s.values || {};
  const [method, setMethod] = useState(v.method || (p.methods.includes("memberId") ? "memberId" : "leaderCode"));
  const [gen, setGen] = useState(p.link?.gen || Number(v.gen) || p.gens[Math.min(3, p.gens.length - 1)] || 1);
  const [sid, setSid] = useState(v.sid || "");
  const checks = memberIdChecks(sid, p.base + gen, p.rule);
  return (
    <form action={act} className="stack" noValidate>
      <div className="grid2">
        <label>ชื่อ<input name="fn" required defaultValue={v.fn ?? p.defaults.fn} autoComplete="given-name" /></label>
        <label>นามสกุล<input name="ln" required defaultValue={v.ln ?? p.defaults.ln} autoComplete="family-name" /></label>
      </div>
      {p.link && <><input type="hidden" name="link" value={p.link.token} /><input type="hidden" name="method" value="memberId" />
        <p className="ok" role="status">คุณเข้ามาจากลิงก์ส่วนตัว ใส่{p.idLabel}ของคุณให้ตรงกับที่สมาคมมี แล้วเข้าใช้ได้ทันที</p></>}
      {!p.link && p.methods.length > 1 && (
        <div className="chips" role="radiogroup" aria-label="วิธียืนยันตัวตน">
          {p.methods.map((m) => (
            <label key={m} className={"chip" + (method === m ? " on" : "")}><input type="radio" name="method" value={m} checked={method === m} onChange={() => setMethod(m)} />{m === "memberId" ? p.idLabel : "รหัสจากผู้นำรุ่น"}</label>
          ))}
        </div>
      )}
      {!p.link && p.methods.length === 1 && <input type="hidden" name="method" value={method} />}
      {method === "leaderCode" && !p.link ? (
        <label>รหัสจากผู้นำรุ่น<span className="hint">ขอจากประธานรุ่นของคุณ ใช้ได้ครั้งเดียว</span><input name="code" defaultValue={v.code} placeholder="เช่น CS29-7KQ4" autoCapitalize="characters" /></label>
      ) : (
        <>
          {p.link?.gen ? <input type="hidden" name="gen" value={gen} /> : <label>{p.cohort}<select name="gen" value={gen} onChange={(e) => setGen(Number(e.target.value))}>{p.gens.map((g) => <option key={g} value={g}>{p.cohort} {g} · เข้าปี {p.base + g}</option>)}</select></label>}
          <label>{p.idLabel}<span className="hint">ใช้เทียบกับรายชื่อที่สมาคมนำเข้า ตรงกันเข้าใช้ได้ทันที ไม่ตรงผู้ดูแลตรวจให้</span><input name="sid" value={sid} onChange={(e) => setSid(e.target.value)} inputMode={p.rule?.facultyCode ? "numeric" : "text"} autoCapitalize="characters" autoComplete="off" /></label>
          <ul className="checks" aria-live="polite">{checks.map(([t, ok]) => <li key={t} className={!sid ? "" : ok ? "ok" : "no"}>{sid && ok ? "✓" : "•"} {t}</li>)}</ul>
        </>
      )}
      <label className="check"><input type="checkbox" name="accept" id="accept" required /> <span>ฉันอ่านและยอมรับ <a href="/terms" target="_blank">เงื่อนไขการใช้งาน</a> และ <a href="/privacy" target="_blank">นโยบายความเป็นส่วนตัว</a> ยินยอมให้สมาคมใช้ข้อมูลเพื่อยืนยันตัวตนและแสดงในทำเนียบ</span></label>
      {s.error && <p className="err" role="alert">{s.error}</p>}
      <div className="row"><button className="btn pri" disabled={pending}>{pending ? "กำลังส่ง…" : "สมัครสมาชิก"}</button></div>
    </form>
  );
}
