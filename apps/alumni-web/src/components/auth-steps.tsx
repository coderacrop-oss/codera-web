// The three steps of getting in, shown on /start, /login and /join so people know where they are.
const STEPS: [string, string][] = [["เลือก community", "ใส่รหัสองค์กร"], ["เข้าด้วย Google", "ครั้งแรกหรือครั้งต่อไปก็ปุ่มเดียวกัน"], ["ยืนยันตัวตน", "ครั้งเดียว ด้วยรหัสสมาชิก"]];

export function AuthSteps({ at }: { at: 1 | 2 | 3 }) {
  return (
    <ol className="asteps" aria-label={`ขั้นที่ ${at} จาก 3`}>
      {STEPS.map(([t, d], i) => (
        <li key={t} className={i + 1 < at ? "done" : i + 1 === at ? "on" : ""} aria-current={i + 1 === at ? "step" : undefined}>
          <i>{i + 1 < at ? "✓" : i + 1}</i><span><b>{t}</b><small>{d}</small></span>
        </li>
      ))}
    </ol>
  );
}
