/**
 * Standard OBEC (สพฐ.) curriculum starter templates for 1-click import.
 * Covers Early Childhood (อ.1–อ.3), Primary (ป.1–ป.6), Lower Secondary (ม.1–ม.3), and Upper Secondary (ม.4–ม.6).
 */
import type { CreditUnitKey, EducationStageKey, GradingCycleKey, SubjectGroupKey, SubjectKindKey } from "./meta";

export type ObecSubjectSeed = {
  code: string;
  nameTh: string;
  nameEn?: string;
  subjectGroup: SubjectGroupKey;
  kind: SubjectKindKey;
  gradeLevel: string;
  credits?: number;
  hoursPerYear?: number;
  hoursPerWeek: number;
};

export type ObecStageTemplate = {
  key: "EARLY_CHILDHOOD" | "PRIMARY" | "PRIMARY_2568_LOWER" | "PRIMARY_2568_UPPER" | "LOWER_SECONDARY" | "UPPER_SECONDARY";
  title: string;
  subtitle: string;
  badge?: string;
  program: {
    code: string;
    name: string;
    stage: EducationStageKey;
    gradingCycle: GradingCycleKey;
    creditUnit: CreditUnitKey;
    description: string;
  };
  subjects: ObecSubjectSeed[];
};

function buildPrimarySubjects(): ObecSubjectSeed[] {
  const rows: ObecSubjectSeed[] = [];
  for (let g = 1; g <= 6; g++) {
    const grade = `P${g}`;
    const thaiHours = g <= 3 ? 200 : 160;
    const mathHours = g <= 3 ? 200 : 160;
    const sciHours = g <= 3 ? 80 : 120;
    const engHours = g <= 3 ? 200 : 80;
    rows.push(
      { code: `ท1${g}101`, nameTh: `ภาษาไทย ป.${g}`, nameEn: `Thai Language ${g}`, subjectGroup: "THAI", kind: "CORE", gradeLevel: grade, hoursPerYear: thaiHours, hoursPerWeek: Math.round(thaiHours / 40) },
      { code: `ค1${g}101`, nameTh: `คณิตศาสตร์ ป.${g}`, nameEn: `Mathematics ${g}`, subjectGroup: "MATH", kind: "CORE", gradeLevel: grade, hoursPerYear: mathHours, hoursPerWeek: Math.round(mathHours / 40) },
      { code: `ว1${g}101`, nameTh: `วิทยาศาสตร์และเทคโนโลยี ป.${g}`, nameEn: `Science & Technology ${g}`, subjectGroup: "SCIENCE", kind: "CORE", gradeLevel: grade, hoursPerYear: sciHours, hoursPerWeek: Math.round(sciHours / 40) },
      { code: `ส1${g}101`, nameTh: `สังคมศึกษา ศาสนา และวัฒนธรรม ป.${g}`, subjectGroup: "SOCIAL", kind: "CORE", gradeLevel: grade, hoursPerYear: 80, hoursPerWeek: 2 },
      { code: `ส1${g}102`, nameTh: `ประวัติศาสตร์ ป.${g}`, subjectGroup: "SOCIAL", kind: "CORE", gradeLevel: grade, hoursPerYear: 40, hoursPerWeek: 1 },
      { code: `พ1${g}101`, nameTh: `สุขศึกษาและพลศึกษา ป.${g}`, subjectGroup: "HEALTH_PE", kind: "CORE", gradeLevel: grade, hoursPerYear: 80, hoursPerWeek: 2 },
      { code: `ศ1${g}101`, nameTh: `ศิลปะ ป.${g}`, subjectGroup: "ART", kind: "CORE", gradeLevel: grade, hoursPerYear: 80, hoursPerWeek: 2 },
      { code: `ง1${g}101`, nameTh: `การงานอาชีพ ป.${g}`, subjectGroup: "CAREER", kind: "CORE", gradeLevel: grade, hoursPerYear: 40, hoursPerWeek: 1 },
      { code: `อ1${g}101`, nameTh: `ภาษาอังกฤษ ป.${g}`, nameEn: `English ${g}`, subjectGroup: "FOREIGN_LANG", kind: "CORE", gradeLevel: grade, hoursPerYear: engHours, hoursPerWeek: Math.round(engHours / 40) },
      { code: `ก1${g}901`, nameTh: `กิจกรรมแนะแนว ป.${g}`, subjectGroup: "ACTIVITY", kind: "ACTIVITY", gradeLevel: grade, hoursPerYear: 40, hoursPerWeek: 1 },
      { code: `ก1${g}902`, nameTh: `ลูกเสือ–เนตรนารี ป.${g}`, subjectGroup: "ACTIVITY", kind: "ACTIVITY", gradeLevel: grade, hoursPerYear: 40, hoursPerWeek: 1 },
    );
  }
  return rows;
}

function buildLowerSecondarySubjects(): ObecSubjectSeed[] {
  const rows: ObecSubjectSeed[] = [];
  for (let g = 1; g <= 3; g++) {
    const grade = `M${g}`;
    const baseNum = g * 2 - 1; // 1, 3, 5 (ภาคเรียนที่ 1)
    rows.push(
      { code: `ท2${g}101`, nameTh: `ภาษาไทย ${baseNum}`, nameEn: `Thai ${baseNum}`, subjectGroup: "THAI", kind: "CORE", gradeLevel: grade, credits: 1.5, hoursPerYear: 60, hoursPerWeek: 3 },
      { code: `ค2${g}101`, nameTh: `คณิตศาสตร์ ${baseNum}`, nameEn: `Mathematics ${baseNum}`, subjectGroup: "MATH", kind: "CORE", gradeLevel: grade, credits: 1.5, hoursPerYear: 60, hoursPerWeek: 3 },
      { code: `ว2${g}101`, nameTh: `วิทยาศาสตร์ ${baseNum}`, nameEn: `Science ${baseNum}`, subjectGroup: "SCIENCE", kind: "CORE", gradeLevel: grade, credits: 1.5, hoursPerYear: 60, hoursPerWeek: 3 },
      { code: `ว2${g}103`, nameTh: `วิทยาการคำนวณ ม.${g}`, subjectGroup: "SCIENCE", kind: "CORE", gradeLevel: grade, credits: 0.5, hoursPerYear: 20, hoursPerWeek: 1 },
      { code: `ส2${g}101`, nameTh: `สังคมศึกษา ${baseNum}`, subjectGroup: "SOCIAL", kind: "CORE", gradeLevel: grade, credits: 1.5, hoursPerYear: 60, hoursPerWeek: 3 },
      { code: `ส2${g}102`, nameTh: `ประวัติศาสตร์ ${baseNum}`, subjectGroup: "SOCIAL", kind: "CORE", gradeLevel: grade, credits: 0.5, hoursPerYear: 20, hoursPerWeek: 1 },
      { code: `พ2${g}101`, nameTh: `สุขศึกษาและพลศึกษา ${baseNum}`, subjectGroup: "HEALTH_PE", kind: "CORE", gradeLevel: grade, credits: 1.0, hoursPerYear: 40, hoursPerWeek: 2 },
      { code: `ศ2${g}101`, nameTh: `ศิลปะ ${baseNum}`, subjectGroup: "ART", kind: "CORE", gradeLevel: grade, credits: 1.0, hoursPerYear: 40, hoursPerWeek: 2 },
      { code: `ง2${g}101`, nameTh: `การงานอาชีพ ${baseNum}`, subjectGroup: "CAREER", kind: "CORE", gradeLevel: grade, credits: 0.5, hoursPerYear: 20, hoursPerWeek: 1 },
      { code: `อ2${g}101`, nameTh: `ภาษาอังกฤษ ${baseNum}`, nameEn: `English ${baseNum}`, subjectGroup: "FOREIGN_LANG", kind: "CORE", gradeLevel: grade, credits: 1.5, hoursPerYear: 60, hoursPerWeek: 3 },
      { code: `ก2${g}901`, nameTh: `กิจกรรมแนะแนว ม.${g}`, subjectGroup: "ACTIVITY", kind: "ACTIVITY", gradeLevel: grade, hoursPerYear: 20, hoursPerWeek: 1 },
      { code: `ก2${g}902`, nameTh: `ลูกเสือ–เนตรนารี/ชุมนุม ม.${g}`, subjectGroup: "ACTIVITY", kind: "ACTIVITY", gradeLevel: grade, hoursPerYear: 40, hoursPerWeek: 2 },
    );
  }
  return rows;
}

function buildUpperSecondarySubjects(): ObecSubjectSeed[] {
  const rows: ObecSubjectSeed[] = [];
  for (let g = 4; g <= 6; g++) {
    const grade = `M${g}`;
    const idx = g - 3; // 1, 2, 3
    rows.push(
      { code: `ท3${idx}101`, nameTh: `ภาษาไทยพื้นฐาน ม.${g}`, subjectGroup: "THAI", kind: "CORE", gradeLevel: grade, credits: 1.0, hoursPerYear: 40, hoursPerWeek: 2 },
      { code: `ค3${idx}101`, nameTh: `คณิตศาสตร์พื้นฐาน ม.${g}`, subjectGroup: "MATH", kind: "CORE", gradeLevel: grade, credits: 1.0, hoursPerYear: 40, hoursPerWeek: 2 },
      { code: `ค3${idx}201`, nameTh: `คณิตศาสตร์เพิ่มเติม ม.${g}`, subjectGroup: "MATH", kind: "ELECTIVE", gradeLevel: grade, credits: 1.5, hoursPerYear: 60, hoursPerWeek: 3 },
      { code: `ว3${idx}101`, nameTh: `วิทยาศาสตร์พื้นฐาน ม.${g}`, subjectGroup: "SCIENCE", kind: "CORE", gradeLevel: grade, credits: 1.0, hoursPerYear: 40, hoursPerWeek: 2 },
      { code: `ส3${idx}101`, nameTh: `สังคมศึกษาพื้นฐาน ม.${g}`, subjectGroup: "SOCIAL", kind: "CORE", gradeLevel: grade, credits: 1.0, hoursPerYear: 40, hoursPerWeek: 2 },
      { code: `พ3${idx}101`, nameTh: `สุขศึกษาและพลศึกษา ม.${g}`, subjectGroup: "HEALTH_PE", kind: "CORE", gradeLevel: grade, credits: 0.5, hoursPerYear: 20, hoursPerWeek: 1 },
      { code: `ศ3${idx}101`, nameTh: `ศิลปะ ม.${g}`, subjectGroup: "ART", kind: "CORE", gradeLevel: grade, credits: 0.5, hoursPerYear: 20, hoursPerWeek: 1 },
      { code: `ง3${idx}101`, nameTh: `การงานอาชีพ ม.${g}`, subjectGroup: "CAREER", kind: "CORE", gradeLevel: grade, credits: 0.5, hoursPerYear: 20, hoursPerWeek: 1 },
      { code: `อ3${idx}101`, nameTh: `ภาษาอังกฤษพื้นฐาน ม.${g}`, subjectGroup: "FOREIGN_LANG", kind: "CORE", gradeLevel: grade, credits: 1.0, hoursPerYear: 40, hoursPerWeek: 2 },
      { code: `ก3${idx}901`, nameTh: `กิจกรรมแนะแนว/ชุมนุม ม.${g}`, subjectGroup: "ACTIVITY", kind: "ACTIVITY", gradeLevel: grade, hoursPerYear: 40, hoursPerWeek: 2 },
    );
  }
  return rows;
}

function buildEarlyChildhoodSubjects(): ObecSubjectSeed[] {
  return [1, 2, 3].flatMap((g) => [
    { code: `ปฐ0${g}01`, nameTh: `กิจกรรมเคลื่อนไหวและจังหวะ อ.${g}`, subjectGroup: "EARLY_CHILDHOOD" as const, kind: "CORE" as const, gradeLevel: `K${g}`, hoursPerWeek: 5 },
    { code: `ปฐ0${g}02`, nameTh: `กิจกรรมเสริมประสบการณ์ อ.${g}`, subjectGroup: "EARLY_CHILDHOOD" as const, kind: "CORE" as const, gradeLevel: `K${g}`, hoursPerWeek: 5 },
    { code: `ปฐ0${g}03`, nameTh: `กิจกรรมสร้างสรรค์และเล่นเสรี อ.${g}`, subjectGroup: "EARLY_CHILDHOOD" as const, kind: "CORE" as const, gradeLevel: `K${g}`, hoursPerWeek: 5 },
  ]);
}

function buildPrimary2568LowerSubjects(): ObecSubjectSeed[] {
  const rows: ObecSubjectSeed[] = [];
  for (let g = 1; g <= 3; g++) {
    const grade = `P${g}`;
    rows.push(
      { code: `ส68-ท1${g}01`, nameTh: `ภาษาไทย (การอ่าน-เขียนเพื่อสื่อสาร) ป.${g}`, subjectGroup: "THAI", kind: "CORE", gradeLevel: grade, hoursPerYear: 160, hoursPerWeek: 4 },
      { code: `ส68-ค1${g}01`, nameTh: `คณิตศาสตร์ (การคิดคำนวณในชีวิตประจำวัน) ป.${g}`, subjectGroup: "MATH", kind: "CORE", gradeLevel: grade, hoursPerYear: 160, hoursPerWeek: 4 },
      { code: `ส68-อ1${g}01`, nameTh: `ภาษาอังกฤษเพื่อการสื่อสาร ป.${g}`, subjectGroup: "FOREIGN_LANG", kind: "CORE", gradeLevel: grade, hoursPerYear: 120, hoursPerWeek: 3 },
      { code: `ส68-ว1${g}01`, nameTh: `วิทยาศาสตร์ ธรรมชาติ และสิ่งแวดล้อม ป.${g}`, subjectGroup: "SCIENCE", kind: "CORE", gradeLevel: grade, hoursPerYear: 80, hoursPerWeek: 2 },
      { code: `ส68-ส1${g}01`, nameTh: `สังคมศึกษา พลเมือง และการเงินเบื้องต้น ป.${g}`, subjectGroup: "SOCIAL", kind: "CORE", gradeLevel: grade, hoursPerYear: 80, hoursPerWeek: 2 },
      { code: `ส68-พ1${g}01`, nameTh: `สุขภาวะกายและจิต ป.${g}`, subjectGroup: "HEALTH_PE", kind: "CORE", gradeLevel: grade, hoursPerYear: 40, hoursPerWeek: 1 },
      { code: `ส68-ศ1${g}01`, nameTh: `ศิลปะและวัฒนธรรมท้องถิ่น ป.${g}`, subjectGroup: "ART", kind: "CORE", gradeLevel: grade, hoursPerYear: 40, hoursPerWeek: 1 },
      { code: `ส68-ด1${g}02`, nameTh: `ทักษะดิจิทัลและเทคโนโลยีสร้างสรรค์ ป.${g}`, subjectGroup: "SCIENCE", kind: "ELECTIVE", gradeLevel: grade, hoursPerYear: 40, hoursPerWeek: 1 },
      { code: `ส68-ทช1${g}02`, nameTh: `ทักษะชีวิตและการจัดการครัวเรือน ป.${g}`, subjectGroup: "CAREER", kind: "ELECTIVE", gradeLevel: grade, hoursPerYear: 40, hoursPerWeek: 1 },
      { code: `ส68-ก1${g}90`, nameTh: `กิจกรรมพัฒนาผู้เรียนฐานสมรรถนะ ป.${g}`, subjectGroup: "ACTIVITY", kind: "ACTIVITY", gradeLevel: grade, hoursPerYear: 40, hoursPerWeek: 1 },
    );
  }
  return rows;
}

function buildPrimary2568UpperSubjects(): ObecSubjectSeed[] {
  const rows: ObecSubjectSeed[] = [];
  for (let g = 4; g <= 6; g++) {
    const grade = `P${g}`;
    rows.push(
      { code: `ส68-ท1${g}01`, nameTh: `สมรรถนะภาษาและการสื่อสาร (ไทย) ป.${g}`, subjectGroup: "THAI", kind: "CORE", gradeLevel: grade, hoursPerYear: 160, hoursPerWeek: 4 },
      { code: `ส68-ค1${g}01`, nameTh: `สมรรถนะคณิตศาสตร์และการแก้ปัญหา ป.${g}`, subjectGroup: "MATH", kind: "CORE", gradeLevel: grade, hoursPerYear: 160, hoursPerWeek: 4 },
      { code: `ส68-ว1${g}01`, nameTh: `สมรรถนะวิทยาศาสตร์ สิ่งแวดล้อม และเทคโนโลยี ป.${g}`, subjectGroup: "SCIENCE", kind: "CORE", gradeLevel: grade, hoursPerYear: 120, hoursPerWeek: 3 },
      { code: `ส68-ส1${g}01`, nameTh: `สมรรถนะสังคมและความเป็นพลเมือง ป.${g}`, subjectGroup: "SOCIAL", kind: "CORE", gradeLevel: grade, hoursPerYear: 80, hoursPerWeek: 2 },
      { code: `ส68-ศก1${g}01`, nameTh: `สมรรถนะเศรษฐกิจและการเงิน ป.${g}`, subjectGroup: "SOCIAL", kind: "CORE", gradeLevel: grade, hoursPerYear: 40, hoursPerWeek: 1 },
      { code: `ส68-พ1${g}01`, nameTh: `สมรรถนะสุขภาพกายและจิตใจ ป.${g}`, subjectGroup: "HEALTH_PE", kind: "CORE", gradeLevel: grade, hoursPerYear: 80, hoursPerWeek: 2 },
      { code: `ส68-ศ1${g}01`, nameTh: `สมรรถนะศิลปะและวัฒนธรรม ป.${g}`, subjectGroup: "ART", kind: "CORE", gradeLevel: grade, hoursPerYear: 80, hoursPerWeek: 2 },
      { code: `ส68-อ1${g}01`, nameTh: `ภาษาอังกฤษเพื่อการสื่อสารสากล ป.${g}`, subjectGroup: "FOREIGN_LANG", kind: "CORE", gradeLevel: grade, hoursPerYear: 80, hoursPerWeek: 2 },
      { code: `ส68-ก1${g}90`, nameTh: `กิจกรรมพัฒนาผู้เรียนและโครงงานฐานสมรรถนะ ป.${g}`, subjectGroup: "ACTIVITY", kind: "ACTIVITY", gradeLevel: grade, hoursPerYear: 80, hoursPerWeek: 2 },
    );
  }
  return rows;
}

export const OBEC_CURRICULUM_TEMPLATES: readonly ObecStageTemplate[] = [
  {
    key: "EARLY_CHILDHOOD",
    title: "หลักสูตรปฐมวัย (อ.1–อ.3)",
    subtitle: "ประเมินพัฒนาการ 4 ด้าน · 9 กิจกรรมหลัก",
    program: {
      code: "OBEC-K",
      name: "หลักสูตรการศึกษาปฐมวัย (อ.1–อ.3)",
      stage: "EARLY_CHILDHOOD",
      gradingCycle: "EARLY_CHILDHOOD",
      creditUnit: "NONE",
      description: "หลักสูตรการศึกษาปฐมวัย พ.ศ. 2560 เน้นพัฒนาการ 4 ด้าน",
    },
    subjects: buildEarlyChildhoodSubjects(),
  },
  {
    key: "PRIMARY",
    title: "ประถมศึกษา แกนกลาง 2551 (ป.1–ป.6)",
    subtitle: "ตัดสินผลรายปี · นับชั่วโมง/ปี · 66 รายวิชาพื้นฐานและกิจกรรม",
    badge: "แกนกลาง 2551",
    program: {
      code: "OBEC-PRI",
      name: "หลักสูตรแกนกลางระดับประถมศึกษา 2551 (ป.1–ป.6)",
      stage: "PRIMARY",
      gradingCycle: "ANNUAL",
      creditUnit: "HOURS",
      description: "หลักสูตรแกนกลางการศึกษาขั้นพื้นฐาน พ.ศ. 2551 (ปรับปรุง 2560) ระดับประถมศึกษา",
    },
    subjects: buildPrimarySubjects(),
  },
  {
    key: "PRIMARY_2568_LOWER",
    title: "ประถมศึกษาตอนต้น ฐานสมรรถนะ 2568 (ป.1–ป.3)",
    subtitle: "ประเมิน 4 ระดับความสามารถ · เน้นอ่าน-เขียน-คิดคำนวณ + ดิจิทัล/ทักษะชีวิต · 30 วิชา",
    badge: "ใหม่ พ.ศ. 2568",
    program: {
      code: "OBEC68-P13",
      name: "หลักสูตรการศึกษาประถมศึกษาตอนต้น พ.ศ. 2568 (ป.1–ป.3)",
      stage: "PRIMARY",
      gradingCycle: "CUSTOM",
      creditUnit: "HOURS",
      description: "หลักสูตรฐานสมรรถนะ พ.ศ. 2568 ประถมศึกษาตอนต้น ประเมินระดับความสามารถ 4 ระดับ (เริ่มต้น/พัฒนา/ชำนาญ/เชี่ยวชาญ)",
    },
    subjects: buildPrimary2568LowerSubjects(),
  },
  {
    key: "PRIMARY_2568_UPPER",
    title: "ประถมศึกษาตอนปลาย ฐานสมรรถนะ 2568 (ป.4–ป.6)",
    subtitle: "สมรรถนะ 7 ด้าน (รวมเศรษฐกิจ-การเงิน/สิ่งแวดล้อม) · 27 รายวิชาและโครงงาน",
    badge: "ใหม่ พ.ศ. 2568",
    program: {
      code: "OBEC68-P46",
      name: "หลักสูตรการศึกษาประถมศึกษาตอนปลาย พ.ศ. 2568 (ป.4–ป.6)",
      stage: "PRIMARY",
      gradingCycle: "CUSTOM",
      creditUnit: "HOURS",
      description: "หลักสูตรฐานสมรรถนะ พ.ศ. 2568 ประถมศึกษาตอนปลาย ครอบคลุมสมรรถนะ 7 ด้าน",
    },
    subjects: buildPrimary2568UpperSubjects(),
  },
  {
    key: "LOWER_SECONDARY",
    title: "หลักสูตรมัธยมศึกษาตอนต้น สพฐ. (ม.1–ม.3)",
    subtitle: "ตัดสินผลรายภาคเรียน · นับหน่วยกิต · 36 รายวิชาพื้นฐานและกิจกรรม",
    program: {
      code: "OBEC-LSEC",
      name: "หลักสูตรแกนกลางระดับมัธยมศึกษาตอนต้น (ม.1–ม.3)",
      stage: "LOWER_SECONDARY",
      gradingCycle: "SEMESTER",
      creditUnit: "CREDITS",
      description: "หลักสูตรแกนกลางการศึกษาขั้นพื้นฐาน ระดับมัธยมศึกษาตอนต้น นับหน่วยกิต",
    },
    subjects: buildLowerSecondarySubjects(),
  },
  {
    key: "UPPER_SECONDARY",
    title: "หลักสูตรมัธยมศึกษาตอนปลาย สพฐ. (ม.4–ม.6)",
    subtitle: "ตัดสินผลรายภาคเรียน · นับหน่วยกิต · 30 รายวิชาพื้นฐาน/เพิ่มเติม",
    program: {
      code: "OBEC-USEC",
      name: "หลักสูตรระดับมัธยมศึกษาตอนปลาย (ม.4–ม.6)",
      stage: "UPPER_SECONDARY",
      gradingCycle: "SEMESTER",
      creditUnit: "CREDITS",
      description: "หลักสูตรแกนกลางระดับมัธยมศึกษาตอนปลาย (สามารถสร้างแผนการเรียนเพิ่มได้ เช่น วิทย์-คณิต, ศิลป์-ภาษา)",
    },
    subjects: buildUpperSecondarySubjects(),
  },
];
