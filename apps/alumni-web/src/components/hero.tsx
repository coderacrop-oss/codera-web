import { Logo } from "./icons";

// Left half of the sign-in screen, the same markup as the prototype's login (section.art).
export function Hero({ brand, alumni, cohort, rooms, count }: { brand: string; alumni: string; cohort: string; rooms: boolean; count: number }) {
  return (
    <section className="art">
      <div className="logo alog"><Logo /><span className="lt"><b>{brand}</b><small>ทำเนียบ{alumni}</small></span></div>
      <div className="stackv">
        <h1>หาเพื่อนร่วม{cohort}<br />เจอได้ใน <em>ไม่กี่คลิก</em></h1>
        <p style={{ color: "#3a3a36", maxWidth: "44ch", fontSize: 18 }}>ทำเนียบ{alumni}ที่ค้นได้ตาม{cohort}{rooms ? " ห้อง" : ""} บริษัท และธุรกิจ คุณเลือกเองว่าจะเปิดข้อมูลไหนให้ใคร</p>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <figure className="hph"><img src="/img/cover-2.jpg" alt={`เพื่อนร่วม${cohort}มาเจอกัน`} /></figure>
      <div className="yb" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {[1, 2, 3, 4, 5, 6].map((k) => <i key={k}><img src={`/img/avatar-0${k}.jpg`} alt="" /></i>)}
        <span className="sm muted">{count > 0 ? `${alumni}กว่า ${count.toLocaleString("th-TH")} คนอยู่ในนี้แล้ว` : `เฉพาะ${alumni}ที่ยืนยันตัวตนแล้ว`}</span>
      </div>
    </section>
  );
}
