/** Thai names for audit log actions (unknown actions show their key). */
export const ACTION_LABELS: Record<string, string> = {
  "platform.view_as.start": "แอดมินใหญ่เข้าดูหลังบ้าน (อ่านอย่างเดียว)",
  "platform.view_as.stop": "แอดมินใหญ่ออกจากโหมดดูหลังบ้าน",
  "dmc.import.confirm": "ยืนยันนำเข้าข้อมูล DMC",
  "dmc.import.undo": "ย้อนการนำเข้า DMC",
  "year.new": "ขึ้นปีการศึกษาใหม่",
  "year.undo": "ยกเลิกการขึ้นปีการศึกษา",
  "student.event": "บันทึกเหตุการณ์นักเรียน (ย้าย/จบ/ฯลฯ)",
  "student.export": "ส่งออกข้อมูลนักเรียน",
  "student.photo": "อัปโหลดรูปนักเรียน",
  "student.photo.delete": "ลบรูปนักเรียน",
  "staff.register": "บุคลากรลงทะเบียนเอง",
  "staff.delete": "ลบบุคลากร",
  "staff.approve": "อนุมัติบุคลากร",
  "staff.reject": "ปฏิเสธบุคลากร",
  "staff.joinSettings": "ตั้งค่ารหัสลงทะเบียนบุคลากร",
  "staff.create": "เพิ่มบุคลากร",
  "staff.update": "แก้ไขข้อมูลบุคลากร",
  "student.exportPolicy": "ตั้งสิทธิ์ส่งออกข้อมูลนักเรียน",
  "student.selfEditPolicy": "ตั้งสิทธิ์นักเรียนแก้ข้อมูลเอง",
  "approval.approve": "อนุมัติคำขอ",
  "approval.reject": "ไม่อนุมัติคำขอ",
  "file.download": "ดาวน์โหลดไฟล์ส่วนตัว",
  "page.publish": "เผยแพร่หน้าเนื้อหา",
  "page.unpublish": "ยกเลิกเผยแพร่หน้าเนื้อหา",
  "page.delete": "ลบหน้าเนื้อหา",
};

export const ACTION_GROUPS: { key: string; label: string }[] = [
  { key: "platform.", label: "แอดมินใหญ่" },
  { key: "dmc.", label: "นำเข้า DMC" },
  { key: "year.", label: "ปีการศึกษา" },
  { key: "student.", label: "นักเรียน" },
  { key: "staff.", label: "บุคลากร" },
  { key: "approval.", label: "การอนุมัติ" },
  { key: "file.", label: "ไฟล์" },
  { key: "page.", label: "หน้าเนื้อหา" },
];

export const actionLabel = (a: string) => ACTION_LABELS[a] ?? a;
