"use client";
import { useActionState } from "react";
import { acceptTerms, type AcceptState } from "./actions";

export function AcceptForm({ version, next }: { version: string; next: string }) {
  const [s, act, pending] = useActionState<AcceptState, FormData>(acceptTerms, {});
  return (
    <form action={act} className="stack">
      <input type="hidden" name="version" value={version} />
      <input type="hidden" name="next" value={next} />
      <label className="check"><input type="checkbox" name="agree" id="agree" /> ฉันอ่านและยอมรับเงื่อนไขการใช้งานและนโยบายความเป็นส่วนตัว ฉบับวันที่ {version}</label>
      {s.error && <p className="err" role="alert">{s.error}</p>}
      <div className="row"><button className="btn pri" disabled={pending}>{pending ? "กำลังบันทึก…" : "ยอมรับและใช้งานต่อ"}</button></div>
    </form>
  );
}
