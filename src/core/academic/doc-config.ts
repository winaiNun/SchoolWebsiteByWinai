/**
 * Official Thai OBEC ปพ.1 / ปพ.5 / ปพ.6 / ปพ.7 Signatories & School Document Metadata (client-safe).
 * Stored in SchoolSettings.academicDocConfig JSON.
 */

export type AcademicDocConfig = {
  /** ชื่อโรงเรียนภาษาอังกฤษ (สำหรับ ปพ.1 / ใบรับรอง) */
  schoolNameEn: string;
  /** สังกัดเขตพื้นที่การศึกษา (เช่น สพม.กรุงเทพมหานคร เขต 1) */
  affiliationLabel: string;
  /** รหัสสถานศึกษา 10 หลัก (สพฐ.) */
  obecSchoolCode: string;
  /** ผู้อำนวยการสถานศึกษา */
  directorName: string;
  directorTitle: string;
  /** รองผู้อำนวยการ / หัวหน้าฝ่ายบริหารวิชาการ */
  academicHeadName: string;
  academicHeadTitle: string;
  /** นายทะเบียน (ลงนามใน ปพ.1, ปพ.7) */
  registrarName: string;
  registrarTitle: string;
  /** หัวหน้างานวัดผลและประเมินผล (ลงนามใน ปพ.5, ปพ.6) */
  measurementHeadName: string;
  measurementHeadTitle: string;
  /** ผู้ตรวจทาน (ลงนามใน ปพ.1, ปพ.5) */
  checkerName: string;
  checkerTitle: string;
  /** ผู้เขียน / ผู้จัดทำเอกสาร (ลงนามใน ปพ.1) */
  writerName: string;
  /** เลขหนังสือรับรอง ปพ.7 (เช่น ศธ 04xxx.xx/) */
  docNumberPrefix: string;
  /** หมายเหตุท้าย ปพ.6 ถึงผู้ปกครอง */
  pp6FooterNote: string;
};

export const DEFAULT_ACADEMIC_DOC_CONFIG: AcademicDocConfig = {
  schoolNameEn: "",
  affiliationLabel: "สำนักงานคณะกรรมการการศึกษาขั้นพื้นฐาน",
  obecSchoolCode: "",
  directorName: "",
  directorTitle: "ผู้อำนวยการสถานศึกษา",
  academicHeadName: "",
  academicHeadTitle: "หัวหน้าฝ่ายบริหารวิชาการ",
  registrarName: "",
  registrarTitle: "นายทะเบียน",
  measurementHeadName: "",
  measurementHeadTitle: "หัวหน้างานวัดผลและประเมินผล",
  checkerName: "",
  checkerTitle: "ผู้ตรวจทาน",
  writerName: "",
  docNumberPrefix: "ศธ 04000/",
  pp6FooterNote: "ขอความร่วมมือผู้ปกครองลงนามรับทราบผลการเรียน และส่งคืนครูที่ปรึกษาภายในวันเปิดภาคเรียน",
};

export function normalizeAcademicDocConfig(raw: unknown): AcademicDocConfig {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_ACADEMIC_DOC_CONFIG };
  const o = raw as Partial<Record<keyof AcademicDocConfig, unknown>>;
  const str = (k: keyof AcademicDocConfig, max = 160) => {
    const v = typeof o[k] === "string" ? o[k].trim().slice(0, max) : "";
    return v || DEFAULT_ACADEMIC_DOC_CONFIG[k];
  };
  return {
    schoolNameEn: str("schoolNameEn", 160),
    affiliationLabel: str("affiliationLabel", 200),
    obecSchoolCode: str("obecSchoolCode", 20),
    directorName: str("directorName", 120),
    directorTitle: str("directorTitle", 140),
    academicHeadName: str("academicHeadName", 120),
    academicHeadTitle: str("academicHeadTitle", 140),
    registrarName: str("registrarName", 120),
    registrarTitle: str("registrarTitle", 140),
    measurementHeadName: str("measurementHeadName", 120),
    measurementHeadTitle: str("measurementHeadTitle", 140),
    checkerName: str("checkerName", 120),
    checkerTitle: str("checkerTitle", 140),
    writerName: str("writerName", 120),
    docNumberPrefix: str("docNumberPrefix", 60),
    pp6FooterNote: str("pp6FooterNote", 300),
  };
}
