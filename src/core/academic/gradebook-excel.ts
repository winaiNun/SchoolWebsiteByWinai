import "server-only";
import ExcelJS from "exceljs";
import { computeObecGrade, GRADE_CHOICES, gradeToPoint } from "./grading";
import { scoringStructureHash, type ScoringConfig } from "./scoring";

export type TemplateStudent = {
  enrollmentId: string;
  studentId: string;
  number: number | null;
  studentCode: string;
  fullName: string;
  unitScores: Record<string, number | null>;
  scoreMidterm: number | null;
  scoreFinal: number | null;
  grade: string | null;
};

export type ExcelIssue = {
  row: number;
  studentCode?: string;
  studentName?: string;
  column: string;
  message: string;
};

export type ExcelValidatedRow = {
  row: number;
  enrollmentId: string;
  studentCode: string;
  studentName: string;
  unitScores: Record<string, number | null>;
  scoreCollect: number | null;
  scoreMidterm: number | null;
  scoreFinal: number | null;
  scoreTotal: number | null;
  oldGrade: string | null;
  newGrade: string | null;
  newGradePoint: number | null;
  overrideGrade: string | null;
};

export type ExcelValidationReport = {
  ok: boolean;
  offeringId: string;
  structureHash: string;
  errors: ExcelIssue[];
  warnings: ExcelIssue[];
  validRows: ExcelValidatedRow[];
  summary: {
    totalInFile: number;
    validCount: number;
    errorCount: number;
    warningCount: number;
    missingStudents: number;
    gradeChangedCount: number;
  };
};

function colLetter(colIdx: number): string {
  let s = "";
  let n = colIdx;
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/**
 * Generate a ready-to-fill .xlsx Gradebook Template for one CourseOffering:
 * - Sheet 1 ("บันทึกคะแนน"): header metadata, per-unit columns with Excel Data Validation (0..maxScore), live SUM formula
 * - Sheet 2 ("_meta", hidden): offeringId + structureHash + unit definitions for strict validation on re-import
 */
export async function buildGradebookTemplateBuffer(opts: {
  schoolName: string;
  year: number;
  termNumber: number;
  offeringId: string;
  classroomLabel: string;
  subjectCode: string;
  subjectName: string;
  teacherName: string | null;
  config: ScoringConfig;
  students: TemplateStudent[];
}): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "School Platform ปพ.5";
  wb.created = new Date();

  const ws = wb.addWorksheet("บันทึกคะแนน");
  const hash = scoringStructureHash(opts.offeringId, opts.config);

  const termLabel = opts.termNumber === 0 ? "ตลอดปีการศึกษา" : `ภาคเรียนที่ ${opts.termNumber}`;
  ws.getCell("A1").value = `${opts.schoolName} — แบบฟอร์มนำเข้าคะแนน ปพ.5`;
  ws.getCell("A1").font = { bold: true, size: 13 };
  ws.getCell("A2").value = `รายวิชา: ${opts.subjectCode} ${opts.subjectName} | ห้อง: ${opts.classroomLabel} | ปีการศึกษา ${opts.year} (${termLabel})${opts.teacherName ? ` | ครูผู้สอน: ${opts.teacherName}` : ""}`;
  ws.getCell("A2").font = { size: 10, color: { argb: "FF475569" } };
  ws.getCell("A3").value = `คำแนะนำ: กรอกเฉพาะตัวเลขในช่องคะแนน (ห้ามแก้รหัสนักเรียนและหัวคอลัมน์) · ช่องพิเศษใส่ได้เฉพาะ ร, มส, ผ, มผ (เว้นว่าง = ตัดเกรดอัตโนมัติ)`;
  ws.getCell("A3").font = { italic: true, size: 9, color: { argb: "FF64748B" } };

  // Row 5 = Column Headers
  const headerRowIdx = 5;
  const headers: string[] = ["เลขที่", "รหัสนักเรียน", "ชื่อ–นามสกุล"];
  for (const u of opts.config.units) {
    headers.push(`${u.name} (เต็ม ${u.maxScore})`);
  }
  headers.push(`รวมเก็บ (${opts.config.collectMax})`);
  if (opts.config.midtermMax > 0) headers.push(`กลางภาค (เต็ม ${opts.config.midtermMax})`);
  if (opts.config.finalMax > 0) headers.push(`ปลายภาค (เต็ม ${opts.config.finalMax})`);
  headers.push("คะแนนรวม (100)");
  headers.push("เกรดพิเศษ (ร/มส/ผ/มผ)");

  const headerRow = ws.getRow(headerRowIdx);
  headers.forEach((h, i) => {
    const cell = headerRow.getCell(i + 1);
    cell.value = h;
    cell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });
  headerRow.height = 30;

  // Column indices (1-based)
  const firstUnitCol = 4;
  const lastUnitCol = firstUnitCol + opts.config.units.length - 1;
  const collectSumCol = lastUnitCol + 1;
  let curCol = collectSumCol + 1;
  const midtermCol = opts.config.midtermMax > 0 ? curCol++ : null;
  const finalCol = opts.config.finalMax > 0 ? curCol++ : null;
  const totalCol = curCol++;
  const specialCol = curCol++;

  // Set column widths
  ws.getColumn(1).width = 8;
  ws.getColumn(2).width = 14;
  ws.getColumn(3).width = 28;
  for (let c = firstUnitCol; c <= lastUnitCol; c++) ws.getColumn(c).width = 15;
  ws.getColumn(collectSumCol).width = 14;
  if (midtermCol) ws.getColumn(midtermCol).width = 15;
  if (finalCol) ws.getColumn(finalCol).width = 15;
  ws.getColumn(totalCol).width = 14;
  ws.getColumn(specialCol).width = 18;

  // Data rows start at row 6
  opts.students.forEach((s, idx) => {
    const rIdx = headerRowIdx + 1 + idx;
    const row = ws.getRow(rIdx);
    row.getCell(1).value = s.number ?? idx + 1;
    row.getCell(1).alignment = { horizontal: "center" };
    row.getCell(2).value = s.studentCode;
    row.getCell(2).alignment = { horizontal: "center" };
    row.getCell(3).value = s.fullName;

    // Unit cells + Excel Data Validation
    opts.config.units.forEach((u, uIdx) => {
      const c = firstUnitCol + uIdx;
      const cell = row.getCell(c);
      const val = s.unitScores[u.id];
      if (val !== null && val !== undefined) cell.value = val;
      cell.alignment = { horizontal: "center" };
      cell.dataValidation = {
        type: "decimal",
        operator: "between",
        allowBlank: true,
        formulae: [0, u.maxScore],
        showErrorMessage: true,
        errorTitle: "คะแนนเกินกำหนด",
        error: `${u.name} ต้องอยู่ระหว่าง 0 ถึง ${u.maxScore} คะแนน`,
      };
    });

    // Collect SUM formula
    const sumCell = row.getCell(collectSumCol);
    sumCell.value =
      opts.config.units.length > 0
        ? { formula: `SUM(${colLetter(firstUnitCol)}${rIdx}:${colLetter(lastUnitCol)}${rIdx})` }
        : 0;
    sumCell.alignment = { horizontal: "center" };
    sumCell.font = { bold: true };
    sumCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };

    // Midterm
    if (midtermCol) {
      const c = row.getCell(midtermCol);
      if (s.scoreMidterm !== null) c.value = s.scoreMidterm;
      c.alignment = { horizontal: "center" };
      c.dataValidation = {
        type: "decimal",
        operator: "between",
        allowBlank: true,
        formulae: [0, opts.config.midtermMax],
        showErrorMessage: true,
        errorTitle: "คะแนนกลางภาคเกินกำหนด",
        error: `คะแนนกลางภาคต้องอยู่ระหว่าง 0 ถึง ${opts.config.midtermMax}`,
      };
    }

    // Final
    if (finalCol) {
      const c = row.getCell(finalCol);
      if (s.scoreFinal !== null) c.value = s.scoreFinal;
      c.alignment = { horizontal: "center" };
      c.dataValidation = {
        type: "decimal",
        operator: "between",
        allowBlank: true,
        formulae: [0, opts.config.finalMax],
        showErrorMessage: true,
        errorTitle: "คะแนนปลายภาคเกินกำหนด",
        error: `คะแนนปลายภาคต้องอยู่ระหว่าง 0 ถึง ${opts.config.finalMax}`,
      };
    }

    // Total formula
    const totalTerms = [`${colLetter(collectSumCol)}${rIdx}`];
    if (midtermCol) totalTerms.push(`${colLetter(midtermCol)}${rIdx}`);
    if (finalCol) totalTerms.push(`${colLetter(finalCol)}${rIdx}`);
    const tCell = row.getCell(totalCol);
    tCell.value = { formula: `SUM(${totalTerms.join(",")})` };
    tCell.alignment = { horizontal: "center" };
    tCell.font = { bold: true };
    tCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEFF6FF" } };

    // Special grade
    const spCell = row.getCell(specialCol);
    if (s.grade && ["ร", "มส", "ผ", "มผ"].includes(s.grade)) spCell.value = s.grade;
    spCell.alignment = { horizontal: "center" };
  });

  // Hidden Sheet 2: _meta
  const meta = wb.addWorksheet("_meta");
  meta.state = "veryHidden";
  meta.getCell("A1").value = "offeringId";
  meta.getCell("B1").value = opts.offeringId;
  meta.getCell("A2").value = "structureHash";
  meta.getCell("B2").value = hash;
  meta.getCell("A3").value = "configJson";
  meta.getCell("B3").value = JSON.stringify(opts.config);

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

function cellPrimitive(v: ExcelJS.CellValue): string | number | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "object") {
    if ("result" in v && v.result !== undefined && v.result !== null) {
      return typeof v.result === "number" || typeof v.result === "string" ? v.result : String(v.result);
    }
    if ("richText" in v && Array.isArray(v.richText)) {
      return v.richText.map((r) => r.text).join("");
    }
    return null;
  }
  return typeof v === "number" || typeof v === "string" ? v : String(v);
}

/**
 * 5-Gate Pre-Save Validator for uploaded Gradebook Excel (.xlsx).
 * Never mutates DB — returns full report (errors, warnings, validRows) for teacher review before confirming.
 */
export async function parseAndValidateGradebookExcel(opts: {
  buffer: Buffer;
  offeringId: string;
  isActivity: boolean;
  config: ScoringConfig;
  students: TemplateStudent[];
}): Promise<ExcelValidationReport> {
  const wb = new ExcelJS.Workbook();
  const expectedHash = scoringStructureHash(opts.offeringId, opts.config);
  const errors: ExcelIssue[] = [];
  const warnings: ExcelIssue[] = [];
  const validRows: ExcelValidatedRow[] = [];

  try {
    await wb.xlsx.load(opts.buffer as unknown as ArrayBuffer);
  } catch {
    return {
      ok: false,
      offeringId: opts.offeringId,
      structureHash: expectedHash,
      errors: [{ row: 0, column: "ไฟล์", message: "ไม่สามารถอ่านไฟล์ Excel ได้ กรุณาใช้ไฟล์ .xlsx ที่ส่งออกจากระบบ" }],
      warnings: [],
      validRows: [],
      summary: { totalInFile: 0, validCount: 0, errorCount: 1, warningCount: 0, missingStudents: opts.students.length, gradeChangedCount: 0 },
    };
  }

  // Gate 1: Verify hidden _meta sheet (offeringId & structureHash)
  const metaSheet = wb.getWorksheet("_meta");
  if (!metaSheet) {
    errors.push({
      row: 0,
      column: "โครงสร้างไฟล์",
      message: "ไม่พบข้อมูลกำกับเทมเพลต (_meta) กรุณาดาวน์โหลดไฟล์ Template ใหม่จากระบบแล้วกรอกคะแนนลงไฟล์นั้น",
    });
  } else {
    const fileOfferingId = String(cellPrimitive(metaSheet.getCell("B1").value) ?? "").trim();
    const fileHash = String(cellPrimitive(metaSheet.getCell("B2").value) ?? "").trim();
    if (fileOfferingId !== opts.offeringId) {
      errors.push({
        row: 0,
        column: "รายวิชา/ห้องเรียน",
        message: "ไฟล์ Excel นี้เป็นของรายวิชาหรือห้องเรียนอื่น กรุณาตรวจสอบว่าอัปโหลดตรงห้อง",
      });
    } else if (fileHash !== expectedHash) {
      errors.push({
        row: 0,
        column: "โครงสร้างหน่วยคะแนน",
        message: "โครงสร้างหน่วยหรือคะแนนเต็มในไฟล์ไม่ตรงกับที่ตั้งค่าไว้ปัจจุบัน (อาจมีการแก้หน่วยหลังดาวน์โหลด) กรุณาดาวน์โหลด Template ใหม่",
      });
    }
  }

  const ws = wb.getWorksheet("บันทึกคะแนน") ?? wb.worksheets[0];
  if (!ws) {
    errors.push({ row: 0, column: "แผ่นงาน", message: "ไม่พบแผ่นงานบันทึกคะแนนในไฟล์ Excel" });
    return {
      ok: false,
      offeringId: opts.offeringId,
      structureHash: expectedHash,
      errors,
      warnings,
      validRows: [],
      summary: { totalInFile: 0, validCount: 0, errorCount: errors.length, warningCount: 0, missingStudents: opts.students.length, gradeChangedCount: 0 },
    };
  }

  // Expected column layout matching buildGradebookTemplateBuffer
  const firstUnitCol = 4;
  const lastUnitCol = firstUnitCol + opts.config.units.length - 1;
  const collectSumCol = lastUnitCol + 1;
  let curCol = collectSumCol + 1;
  const midtermCol = opts.config.midtermMax > 0 ? curCol++ : null;
  const finalCol = opts.config.finalMax > 0 ? curCol++ : null;
  const _totalCol = curCol++;
  const specialCol = curCol++;

  const byCode = new Map(opts.students.map((s) => [s.studentCode.trim(), s]));
  const seenCodes = new Set<string>();
  let totalInFile = 0;
  let gradeChangedCount = 0;

  const parseNumCell = (
    raw: string | number | null,
    max: number,
    rowNum: number,
    colLabel: string,
    studentCode: string,
    studentName: string,
  ): { ok: true; val: number | null } | { ok: false } => {
    if (raw === null || String(raw).trim() === "") return { ok: true, val: null };
    const n = typeof raw === "number" ? raw : Number(String(raw).trim());
    if (!Number.isFinite(n)) {
      errors.push({ row: rowNum, studentCode, studentName, column: colLabel, message: `ค่า "${raw}" ไม่ใช่ตัวเลข` });
      return { ok: false };
    }
    if (n < 0) {
      errors.push({ row: rowNum, studentCode, studentName, column: colLabel, message: `คะแนนติดลบ (${n}) ไม่ได้` });
      return { ok: false };
    }
    if (n > max) {
      errors.push({ row: rowNum, studentCode, studentName, column: colLabel, message: `กรอก ${n} เกินคะแนนเต็ม ${max}` });
      return { ok: false };
    }
    return { ok: true, val: Math.round(n * 100) / 100 };
  };

  for (let r = 6; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const codeRaw = cellPrimitive(row.getCell(2).value);
    const nameRaw = cellPrimitive(row.getCell(3).value);
    const studentCode = String(codeRaw ?? "").trim();
    const fileStudentName = String(nameRaw ?? "").trim();

    if (!studentCode && !fileStudentName) continue;
    totalInFile++;

    // Gate 2: Student code validation & duplicate detection
    if (!studentCode) {
      errors.push({ row: r, studentName: fileStudentName, column: "รหัสนักเรียน", message: "ไม่พบรหัสนักเรียนในแถวนี้" });
      continue;
    }
    if (seenCodes.has(studentCode)) {
      errors.push({ row: r, studentCode, studentName: fileStudentName, column: "รหัสนักเรียน", message: `รหัสนักเรียน ${studentCode} ซ้ำกันในไฟล์ Excel` });
      continue;
    }
    seenCodes.add(studentCode);

    const enrolled = byCode.get(studentCode);
    if (!enrolled) {
      errors.push({
        row: r,
        studentCode,
        studentName: fileStudentName,
        column: "รหัสนักเรียน",
        message: `รหัส ${studentCode} ไม่ได้ลงทะเบียนเรียนในรายวิชา/ห้องนี้`,
      });
      continue;
    }

    // Gate 3: Validate every unit score + midterm + final
    let rowFailed = false;
    const unitScores: Record<string, number | null> = {};
    let hasUnitScore = false;
    let collectSum = 0;

    opts.config.units.forEach((u, uIdx) => {
      const c = firstUnitCol + uIdx;
      const res = parseNumCell(cellPrimitive(row.getCell(c).value), u.maxScore, r, `${u.name} (เต็ม ${u.maxScore})`, studentCode, enrolled.fullName);
      if (!res.ok) {
        rowFailed = true;
      } else {
        unitScores[u.id] = res.val;
        if (res.val !== null) {
          hasUnitScore = true;
          collectSum += res.val;
        }
      }
    });

    let scoreMidterm: number | null = null;
    if (midtermCol) {
      const res = parseNumCell(cellPrimitive(row.getCell(midtermCol).value), opts.config.midtermMax, r, `กลางภาค (เต็ม ${opts.config.midtermMax})`, studentCode, enrolled.fullName);
      if (!res.ok) rowFailed = true;
      else scoreMidterm = res.val;
    }

    let scoreFinal: number | null = null;
    if (finalCol) {
      const res = parseNumCell(cellPrimitive(row.getCell(finalCol).value), opts.config.finalMax, r, `ปลายภาค (เต็ม ${opts.config.finalMax})`, studentCode, enrolled.fullName);
      if (!res.ok) rowFailed = true;
      else scoreFinal = res.val;
    }

    // Special grade validation
    const spRaw = String(cellPrimitive(row.getCell(specialCol).value) ?? "").trim();
    let overrideGrade: string | null = null;
    if (spRaw) {
      if (!(GRADE_CHOICES as readonly string[]).includes(spRaw)) {
        errors.push({
          row: r,
          studentCode,
          studentName: enrolled.fullName,
          column: "เกรดพิเศษ",
          message: `ค่า "${spRaw}" ไม่ถูกต้อง (ใส่ได้เฉพาะ ${GRADE_CHOICES.join(", ")})`,
        });
        rowFailed = true;
      } else {
        overrideGrade = spRaw;
      }
    }

    if (rowFailed) continue;

    // Gate 4: Compute total & OBEC grade
    const scoreCollect = hasUnitScore ? Math.round(collectSum * 100) / 100 : null;
    const hasAny = scoreCollect !== null || scoreMidterm !== null || scoreFinal !== null;
    const scoreTotal = hasAny ? Math.round(((scoreCollect ?? 0) + (scoreMidterm ?? 0) + (scoreFinal ?? 0)) * 100) / 100 : null;
    if (scoreTotal !== null && scoreTotal > 100) {
      errors.push({ row: r, studentCode, studentName: enrolled.fullName, column: "คะแนนรวม", message: `คะแนนรวม ${scoreTotal} เกิน 100` });
      continue;
    }

    let newGrade: string | null = null;
    let newGradePoint: number | null = null;
    if (overrideGrade) {
      newGrade = overrideGrade;
      newGradePoint = gradeToPoint(overrideGrade);
    } else if (scoreTotal !== null) {
      const g = computeObecGrade(scoreTotal, opts.isActivity);
      newGrade = g.grade;
      newGradePoint = g.gradePoint;
    }

    if (!hasAny && !overrideGrade) {
      warnings.push({
        row: r,
        studentCode,
        studentName: enrolled.fullName,
        column: "คะแนน",
        message: "ยังไม่ได้กรอกคะแนนใด ๆ ในแถวนี้",
      });
    } else if (opts.config.finalMax > 0 && scoreFinal === null && !overrideGrade) {
      warnings.push({
        row: r,
        studentCode,
        studentName: enrolled.fullName,
        column: "ปลายภาค",
        message: "ยังเว้นว่างคะแนนปลายภาค",
      });
    }

    if ((enrolled.grade ?? "") !== (newGrade ?? "")) gradeChangedCount++;

    validRows.push({
      row: r,
      enrollmentId: enrolled.enrollmentId,
      studentCode,
      studentName: enrolled.fullName,
      unitScores,
      scoreCollect,
      scoreMidterm,
      scoreFinal,
      scoreTotal,
      oldGrade: enrolled.grade,
      newGrade,
      newGradePoint,
      overrideGrade,
    });
  }

  // Gate 5: Detect missing enrolled students not present in the Excel file
  let missingStudents = 0;
  for (const s of opts.students) {
    if (!seenCodes.has(s.studentCode.trim())) {
      missingStudents++;
      warnings.push({
        row: 0,
        studentCode: s.studentCode,
        studentName: s.fullName,
        column: "รายชื่อนักเรียน",
        message: `นักเรียน ${s.studentCode} ${s.fullName} ไม่มีชื่อในไฟล์ Excel (จะคงคะแนนเดิมไว้)`,
      });
    }
  }

  return {
    ok: errors.length === 0 && validRows.length > 0,
    offeringId: opts.offeringId,
    structureHash: expectedHash,
    errors,
    warnings,
    validRows,
    summary: {
      totalInFile,
      validCount: validRows.length,
      errorCount: errors.length,
      warningCount: warnings.length,
      missingStudents,
      gradeChangedCount,
    },
  };
}
