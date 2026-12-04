"use client";
import { useActionState } from "react";
import type { Field } from "@/config/schema";
import { saveExtra, type SaveState } from "./actions";

export function ExtraForm({ fields }: { fields: Field[] }) {
  const [state, action, pending] = useActionState<SaveState, FormData>(saveExtra, {});
  return (
    <form action={action} className="card" style={{ display: "grid", gap: 14 }} noValidate>
      {fields.map((f) => {
        const err = state.errors?.[f.key];
        const v = state.values?.[f.key] ?? "";
        const common = { name: f.key, id: f.key, defaultValue: v, "aria-invalid": !!err, "aria-describedby": err ? `${f.key}-e` : undefined };
        return (
          <label key={f.key} htmlFor={f.key}>
            {f.label}{f.required ? " *" : ""}
            {f.type === "select" ? (
              <select {...common}><option value="">เลือก</option>{f.options!.map((o) => <option key={o}>{o}</option>)}</select>
            ) : f.type === "textarea" ? (
              <textarea {...common} rows={4} maxLength={f.maxLength} />
            ) : (
              <input {...common} type={INPUT[f.type] ?? "text"} min={f.min} max={f.max} maxLength={f.maxLength} />
            )}
            {f.help && <span className="muted">{f.help}</span>}
            {err && <span className="err" id={`${f.key}-e`}>{err}</span>}
          </label>
        );
      })}
      <div><button disabled={pending}>{pending ? "กำลังตรวจ…" : "บันทึก"}</button></div>
      {state.ok && <p role="status">ข้อมูลถูกต้อง</p>}
    </form>
  );
}

const INPUT: Record<string, string> = { number: "number", date: "date", url: "url", phone: "tel" };
