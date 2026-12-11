"use client";

import { DAYS_OF_WEEK, TERM_NUMBER_LABELS } from "@/core/academic/meta";

export type PrintSlot = {
  dayOfWeek: number;
  periodNo: number;
  subjectCode: string;
  subjectName: string;
  teacherShortName: string; // NO prefix (e.g. "ปริญญา ปัญญาดี")
  classroomLabel: string;
  roomCodeOrName: string;
  startTime: string;
  endTime: string;
};

export type PrintSheetItem = {
  id: string;
  title: string; // e.g. "ชั้น ม.1/1" or "ครู ปริญญา ปัญญาดี"
  subtitle: string; // e.g. "ภาระงานสอนรวม 16 คาบ/สัปดาห์"
  mode: "class" | "teacher" | "room";
  days: number[];
  columns: { key: string; label: string; startTime: string; endTime: string; isBreak: boolean; periodNo?: number }[];
  slots: PrintSlot[];
  subjectLegend: { code: string; name: string }[];
};

export function TimetablePrintArea({
  printMode,
  schoolName,
  schoolLogoUrl,
  academicYear,
  termNumber,
  directorName,
  academicHeadName,
  items,
}: {
  printMode: "none" | "single-landscape" | "batch-portrait";
  schoolName: string;
  schoolLogoUrl?: string | null;
  academicYear: number | null;
  termNumber: number;
  directorName: string;
  academicHeadName: string;
  items: PrintSheetItem[];
}) {
  if (printMode === "none" || items.length === 0) return null;

  const isBatch = printMode === "batch-portrait";
  // Chunk into pairs (2 tables per A4 Portrait page) for batch print
  const pages: PrintSheetItem[][] = [];
  if (isBatch) {
    for (let i = 0; i < items.length; i += 2) {
      pages.push(items.slice(i, i + 2));
    }
  } else {
    pages.push([items[0]]);
  }

  return (
    <div className="hidden print:block print:text-black">
      <style>{`
        @media print {
          @page {
            size: ${isBatch ? "A4 portrait" : "A4 landscape"};
            margin: ${isBatch ? "7mm 8mm" : "9mm 10mm"};
          }
          body {
            background: white !important;
            color: black !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .tt-print-page {
            page-break-after: always;
            break-after: page;
          }
          .tt-print-page:last-child {
            page-break-after: auto;
            break-after: auto;
          }
        }
      `}</style>

      {pages.map((pageItems, pIdx) => (
        <div key={pIdx} className={`tt-print-page ${isBatch ? "flex flex-col gap-3" : ""}`}>
          {pageItems.map((item) => {
            const slotLookup = new Map<string, PrintSlot>();
            for (const sl of item.slots) {
              const key = item.mode === "class" ? `${sl.dayOfWeek}-${sl.periodNo}` : `${sl.dayOfWeek}-${sl.startTime}-${sl.endTime}`;
              slotLookup.set(key, sl);
            }

            return (
              <div
                key={item.id}
                className={`break-inside-avoid border border-zinc-400 bg-white ${
                  isBatch ? "p-2 text-[9px]" : "p-3 text-[11px]"
                }`}
              >
                {/* Header with compact centered School Logo */}
                <div className="text-center">
                  {schoolLogoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element -- print sheet school emblem
                    <img
                      src={schoolLogoUrl}
                      alt={schoolName}
                      className={`mx-auto object-contain ${isBatch ? "mb-0.5 h-7 w-7" : "mb-1 h-11 w-11"}`}
                    />
                  )}
                  <div className={isBatch ? "text-[11px] font-bold leading-tight" : "text-base font-bold leading-tight"}>{schoolName}</div>
                  <div className={isBatch ? "text-[9.5px] font-semibold leading-tight" : "text-sm font-semibold leading-tight"}>
                    {item.mode === "class" ? "ตารางเรียน" : item.mode === "teacher" ? "ตารางสอน" : "ตารางการใช้ห้องเรียน"} {item.title} · ปีการศึกษา {academicYear ?? "—"} (
                    {TERM_NUMBER_LABELS[termNumber] ?? `ภาคเรียนที่ ${termNumber}`})
                  </div>
                  {item.subtitle && <div className="text-[9px] text-zinc-700">{item.subtitle}</div>}
                </div>

                {/* Subject Code Legend */}
                {item.subjectLegend.length > 0 && (
                  <div
                    className={`mt-1.5 flex flex-wrap justify-center gap-x-3 gap-y-0.5 border-y border-zinc-300 py-1 ${
                      isBatch ? "text-[8px]" : "text-[10px]"
                    }`}
                  >
                    {item.subjectLegend.map((lg) => (
                      <span key={lg.code}>
                        <b>{lg.code}</b> {lg.name}
                      </span>
                    ))}
                  </div>
                )}

                {/* Timetable Grid (fixed equal teaching columns, 3 centered lines per cell: Code / Teacher-no-prefix or Class / Room) */}
                <table className="mt-2 w-full table-fixed border-collapse border border-zinc-800 text-center">
                  <colgroup>
                    <col className={isBatch ? "w-[46px]" : "w-[74px]"} />
                    {item.columns.map((col) => (
                      <col key={col.key} className={col.isBreak ? (isBatch ? "w-[28px]" : "w-[44px]") : undefined} />
                    ))}
                  </colgroup>
                  <thead>
                    <tr className="bg-zinc-100">
                      <th className={`border border-zinc-800 font-bold ${isBatch ? "p-1" : "p-1.5"}`}>วัน / คาบ</th>
                      {item.columns.map((col) => (
                        <th
                          key={col.key}
                          className={`overflow-hidden border border-zinc-800 font-bold ${
                            col.isBreak ? (isBatch ? "bg-zinc-200 px-0.5 py-1" : "bg-zinc-200 px-1 py-1.5") : isBatch ? "px-0.5 py-1" : "px-1 py-1.5"
                          }`}
                        >
                          <div className="truncate">{col.label}</div>
                          <div className={isBatch ? "text-[7px] font-normal tabular-nums" : "text-[9px] font-normal tabular-nums"}>
                            {col.startTime}–{col.endTime}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {DAYS_OF_WEEK.filter((d) => item.days.includes(d.day)).map((d) => (
                      <tr key={d.day}>
                        <td className={`border border-zinc-800 bg-zinc-50 font-bold ${isBatch ? "p-1" : "p-1.5"}`}>
                          {isBatch ? d.short : d.label}
                        </td>
                        {item.columns.map((col) => {
                          if (col.isBreak) {
                            return (
                              <td key={col.key} className="border border-zinc-800 bg-zinc-100 p-0.5 align-middle text-[8px] font-medium">
                                พัก
                              </td>
                            );
                          }
                          const lookupKey =
                            item.mode === "class"
                              ? `${d.day}-${col.periodNo}`
                              : `${d.day}-${col.startTime}-${col.endTime}`;
                          const sl = slotLookup.get(lookupKey);
                          return (
                            <td
                              key={col.key}
                              className={`overflow-hidden border border-zinc-800 align-middle ${isBatch ? "h-11 px-0.5 py-0.5" : "h-14 px-1 py-1"}`}
                            >
                              {sl ? (
                                <div className="flex min-w-0 flex-col items-center justify-center leading-tight">
                                  <div className="w-full truncate font-bold">{sl.subjectCode}</div>
                                  <div className="mt-0.5 w-full truncate">
                                    {item.mode === "class" ? sl.teacherShortName || "—" : sl.classroomLabel}
                                  </div>
                                  <div className={`mt-0.5 w-full truncate ${isBatch ? "text-[7.5px]" : "text-[9.5px]"}`}>
                                    {item.mode === "room" ? sl.teacherShortName || "—" : sl.roomCodeOrName || "—"}
                                  </div>
                                </div>
                              ) : null}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Signature Footer: Academic Head & School Director */}
                <div className={`grid grid-cols-2 gap-6 text-center ${isBatch ? "mt-2 text-[8.5px]" : "mt-3.5 text-[11px]"}`}>
                  <div>
                    <div>ลงชื่อ ......................................................</div>
                    <div className="mt-0.5">({academicHeadName || "......................................................"})</div>
                    <div>หัวหน้างานวิชาการ / รองผู้อำนวยการฝ่ายวิชาการ</div>
                  </div>
                  <div>
                    <div>ลงชื่อ ......................................................</div>
                    <div className="mt-0.5">({directorName || "......................................................"})</div>
                    <div>ผู้อำนวยการ{schoolName}</div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
