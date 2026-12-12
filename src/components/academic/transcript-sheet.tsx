import type { Transcript } from "@/core/academic/transcript";

/** ใบตรวจสอบผลการเรียนสะสม (ปพ.1 ฉบับไม่เป็นทางการ) — one A4 portrait sheet per student (server component). */
export function TranscriptSheet({
  t,
  schoolName,
  affiliation,
  logo,
  student,
  registrarName,
  showSignatures = true,
}: {
  t: Transcript;
  schoolName: string;
  affiliation: string;
  logo: string | null;
  student: { name: string; code: string; classLabel: string; rollNo: number | null };
  registrarName: string;
  showSignatures?: boolean;
}) {
  const printed = new Date().toLocaleDateString("th-TH", { dateStyle: "long", timeZone: "Asia/Bangkok" });
  const termName = (n: number) => (n === 0 ? "ตลอดปี" : `ภาค ${n}`);
  return (
    <section className="transcript-sheet relative mx-auto w-full max-w-[210mm] bg-white p-6 text-[11px] leading-snug text-black shadow-sm ring-1 ring-zinc-200 print:max-w-none print:p-0 print:shadow-none print:ring-0">
      <div aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
        <span className="rotate-[-30deg] select-none text-[64px] font-bold text-zinc-200/60">ฉบับตรวจสอบ</span>
      </div>
      <div className="relative">
        <div className="flex items-center gap-3 border-b border-black pb-2">
          {logo && (
            // eslint-disable-next-line @next/next/no-img-element -- school emblem
            <img src={logo} alt="" className="h-14 w-14 object-contain" />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-bold">ใบตรวจสอบผลการเรียนสะสม</p>
            <p>
              {schoolName} · {affiliation}
            </p>
            <p className="text-[10px] text-zinc-600">เอกสารสำหรับตรวจสอบความถูกต้องก่อนออกระเบียนแสดงผลการเรียน (ปพ.1) — ไม่ใช่เอกสารทางการ</p>
          </div>
          <div className="text-right text-[10px] text-zinc-600">พิมพ์เมื่อ {printed}</div>
        </div>

        <div className="mt-2 grid grid-cols-4 gap-x-3 text-[11.5px]">
          <p className="col-span-2">
            ชื่อ – นามสกุล <b>{student.name}</b>
          </p>
          <p>
            เลขประจำตัว <b>{student.code}</b>
          </p>
          <p>
            ชั้น <b>{student.classLabel || "-"}</b> เลขที่ <b>{student.rollNo ?? "-"}</b>
          </p>
        </div>

        {t.terms.length === 0 ? (
          <p className="mt-6 text-center text-zinc-600">ยังไม่มีผลการเรียน{t.hiddenTerms ? " ที่ประกาศแล้ว" : ""}</p>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-3">
            {t.terms.map((term) => (
              <table key={`${term.yearNum}-${term.termNumber}`} className="w-full break-inside-avoid border-collapse self-start text-[10.5px]">
                <thead>
                  <tr className="bg-zinc-100">
                    <th colSpan={4} className="border border-zinc-500 px-1.5 py-0.5 text-left">
                      ปีการศึกษา {term.yearNum} {termName(term.termNumber)} · {term.classLabel}
                    </th>
                  </tr>
                  <tr className="text-[9.5px]">
                    <th className="w-16 border border-zinc-500 px-1">รหัส</th>
                    <th className="border border-zinc-500 px-1 text-left">รายวิชา</th>
                    <th className="w-10 border border-zinc-500 px-1">นก.</th>
                    <th className="w-10 border border-zinc-500 px-1">ผล</th>
                  </tr>
                </thead>
                <tbody>
                  {term.courses.map((c) => (
                    <tr key={c.code + c.name}>
                      <td className="border border-zinc-400 px-1">{c.code}</td>
                      <td className="border border-zinc-400 px-1">{c.name}</td>
                      <td className="border border-zinc-400 px-1 text-center">{c.creditsLabel}</td>
                      <td
                        className={`border border-zinc-400 px-1 text-center font-semibold ${
                          !c.grade || ["0", "ร", "มส", "มผ"].includes(c.grade) ? "bg-zinc-100" : ""
                        }`}
                        title={c.originalGrade ? `แก้ตัวจาก ${c.originalGrade}` : undefined}
                      >
                        {c.grade || "–"}
                        {c.originalGrade && <sup className="text-[8px] font-normal">*</sup>}
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-zinc-50 text-[10px]">
                    <td colSpan={2} className="border border-zinc-500 px-1">
                      หน่วยกิตที่ลง {term.registered} · ได้ {term.earned}
                    </td>
                    <td colSpan={2} className="border border-zinc-500 px-1 text-center font-semibold">
                      GPA {term.gpa?.toFixed(2) ?? "-"}
                    </td>
                  </tr>
                </tbody>
              </table>
            ))}
          </div>
        )}

        <div className="mt-3 grid grid-cols-2 gap-3 break-inside-avoid">
          <table className="w-full border-collapse text-[11px]">
            <tbody>
              <tr className="bg-zinc-100">
                <th colSpan={3} className="border border-zinc-500 px-1.5 py-0.5 text-left">
                  สรุปผลการเรียนสะสม
                </th>
              </tr>
              <tr>
                <td className="border border-zinc-400 px-1.5"></td>
                <td className="border border-zinc-400 px-1.5 text-center">ลงทะเบียน</td>
                <td className="border border-zinc-400 px-1.5 text-center">ได้</td>
              </tr>
              <tr>
                <td className="border border-zinc-400 px-1.5">รายวิชาพื้นฐาน</td>
                <td className="border border-zinc-400 px-1.5 text-center">{t.coreRegistered}</td>
                <td className="border border-zinc-400 px-1.5 text-center">{t.coreEarned}</td>
              </tr>
              <tr>
                <td className="border border-zinc-400 px-1.5">รายวิชาเพิ่มเติม</td>
                <td className="border border-zinc-400 px-1.5 text-center">{t.electiveRegistered}</td>
                <td className="border border-zinc-400 px-1.5 text-center">{t.electiveEarned}</td>
              </tr>
              <tr>
                <td className="border border-zinc-400 px-1.5">กิจกรรมพัฒนาผู้เรียน</td>
                <td colSpan={2} className="border border-zinc-400 px-1.5 text-center">
                  ผ่าน {t.activityPass} / {t.activityTotal} กิจกรรม
                </td>
              </tr>
              <tr className="bg-zinc-50">
                <td className="border border-zinc-500 px-1.5 font-bold">ผลการเรียนเฉลี่ยสะสม (GPAX)</td>
                <td colSpan={2} className="border border-zinc-500 px-1.5 text-center text-[13px] font-bold">
                  {t.gpax?.toFixed(2) ?? "-"}
                </td>
              </tr>
            </tbody>
          </table>
          <div className="text-[10.5px]">
            <p className="font-bold">รายการที่ต้องติดตาม ({t.pending.length})</p>
            {t.pending.length === 0 ? (
              <p className="text-zinc-600">ไม่มี — ผ่านครบทุกรายวิชา</p>
            ) : (
              <ul className="mt-0.5 space-y-0.5">
                {t.pending.slice(0, 12).map((p, i) => (
                  <li key={i}>
                    • {p.yearNum}/{p.termNumber === 0 ? "ปี" : p.termNumber} {p.code} {p.name} — <b>{p.grade}</b>
                  </li>
                ))}
                {t.pending.length > 12 && <li>และอีก {t.pending.length - 12} รายการ</li>}
              </ul>
            )}
          </div>
        </div>

        <p className="mt-2 text-[9.5px] text-zinc-600">
          นก. = หน่วยกิต (ประถมที่ไม่มีหน่วยกิตแสดงเป็นชั่วโมง/ปี และคิดน้ำหนัก 40 ชม. = 1 หน่วยกิต) · * = ผลหลังสอบแก้ตัว · GPA/GPAX คิดเฉพาะผล 0–4 (ร / มส / ยังไม่มีผล ไม่นำมาคิด) ปัดทศนิยม 2 ตำแหน่งแบบตัดทิ้ง
          {t.hiddenTerms > 0 && ` · ยังไม่แสดง ${t.hiddenTerms} ภาคเรียนที่งานวัดผลยังไม่ประกาศผล`}
        </p>

        {showSignatures && (
          <div className="mt-6 grid grid-cols-3 gap-4 text-center text-[11px]">
            {[
              { name: student.name, title: "นักเรียน (ตรวจสอบแล้ว)" },
              { name: "", title: "ครูที่ปรึกษา" },
              { name: registrarName, title: "นายทะเบียน" },
            ].map((s) => (
              <div key={s.title}>
                <p>ลงชื่อ ....................................</p>
                <p>( {s.name || "...................................."} )</p>
                <p>{s.title}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
