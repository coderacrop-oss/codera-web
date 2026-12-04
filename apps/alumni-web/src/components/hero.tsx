// Left half of the sign-in screen: headline, photo and a row of faces, as in the current system.
export function Hero({ alumni, cohort, label }: { alumni: string; cohort: string; label: string }) {
  return (
    <section className="l" aria-label={label}>
      <div className="stack">
        <h1>หาเพื่อนร่วม{cohort}<br />เจอได้ใน <em>ไม่กี่คลิก</em></h1>
        <p className="lead">ทำเนียบ{alumni}ที่ค้นได้ตาม{cohort} บริษัท และธุรกิจ คุณเลือกเองว่าจะเปิดข้อมูลไหนให้ใครเห็น</p>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <figure className="hph"><img src="/img/cover-2.jpg" alt={`${alumni}มาเจอกัน`} /></figure>
      <div className="yb" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {[1, 2, 3, 4, 5, 6].map((k) => <i key={k}><img src={`/img/avatar-0${k}.jpg`} alt="" /></i>)}
        <span className="sm muted">เฉพาะ{alumni}ที่ยืนยันตัวตนแล้ว</span>
      </div>
    </section>
  );
}
