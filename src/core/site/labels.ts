/**
 * Visitor-facing text that each school may rename (PLAN §7.6). Client-safe.
 *
 * RULE for every module: never hard-code text visitors see — add a key here and render it
 * with label(site, key). `npm run labels:check` verifies keys used in code exist here.
 * Placeholders: {school} = school name; some texts also take values such as {count}, {q}, {host}
 * (listed in `where`). label(site, key, { count: 3 }) fills them.
 * Main headings (entries with an icon) may also get, per school:
 *   "<key>@icon"   icon from the registry          "<key>@color"  text colour (#rrggbb)
 *   "<key>@style"  icon | image | banner           "<key>@desc"   intro text under the heading
 *   "<key>@image"  storage key, picture instead of the icon (labels/icons/…)
 *   "<key>@banner" storage key, wide banner behind the heading (labels/banners/…)
 *   "*@color"      one colour for every heading
 * Render headings with <LabelHeading> (src/components/label-heading.tsx).
 */
import type { IconName } from "@/components/icons/registry";

type Entry = { group: LabelGroup; default: string; where: string; max?: number; icon?: IconName };

export const LABEL_GROUPS = {
  nav: "เมนูและส่วนหัว / ท้ายเว็บ",
  home: "หน้าแรก",
  news: "ข่าวสาร",
  gallery: "แกลเลอรี",
  mediaLibrary: "คลังสื่อการเรียนรู้",
  topicHub: "ศูนย์ข้อมูล / บอร์ดหัวข้อ (สมศ. / ลิงก์ / Drive)",
  orders: "คำสั่งโรงเรียน / ประกาศคำสั่ง",
  eServices: "บริการ E-Service (ไอคอนแอป)",
  faq: "ถาม-ตอบ (Q&A / FAQ)",
  pages: "หน้าเนื้อหา",
  about: "เกี่ยวกับโรงเรียน",
  contact: "ติดต่อ",
  studentStats: "สารสนเทศนักเรียน",
  dailyAttendance: "การมาเรียนรายวัน (หน้าแรก)",
  staff: "บุคลากร (ทำเนียบ โครงสร้าง ลงทะเบียน)",
  academic: "ฝ่ายบริหารวิชาการ (หลักสูตรและตารางเรียน)",
  common: "ปุ่มและการนำทางทั่วไป",
} as const;
export type LabelGroup = keyof typeof LABEL_GROUPS;

export const LABELS = {
  // เมนู
  "nav.home": { group: "nav", default: "หน้าแรก", where: "เมนูหลัก", max: 30 },
  "nav.news": { group: "nav", default: "ข่าวสาร", where: "เมนูหลัก", max: 30 },
  "nav.gallery": { group: "nav", default: "แกลเลอรี", where: "เมนูหลัก", max: 30 },
  "nav.mediaLibrary": { group: "nav", default: "คลังสื่อ", where: "เมนูหลัก (เมื่อเปิดคลังสื่อการเรียนรู้)", max: 30 },
  "nav.about": { group: "nav", default: "เกี่ยวกับเรา", where: "เมนูหลัก", max: 30 },
  "nav.contact": { group: "nav", default: "ติดต่อ", where: "เมนูหลัก", max: 30 },
  "nav.staff": { group: "nav", default: "บุคลากร", where: "เมนูหลัก (เมื่อเปิดระบบบุคลากร)", max: 30 },
  "nav.academic": { group: "nav", default: "วิชาการ", where: "เมนูหลัก (เมื่อเปิดระบบฝ่ายบริหารวิชาการ)", max: 30 },
  "nav.staffLogin": { group: "nav", default: "เข้าสู่ระบบสำหรับครูและบุคลากร", where: "ท้ายเมนูบนมือถือ", max: 60 },
  "footer.login": { group: "nav", default: "เข้าสู่ระบบ", where: "ท้ายเว็บ", max: 30 },
  "footer.contactTitle": { group: "nav", default: "ติดต่อเรา", where: "หัวคอลัมน์ติดต่อ ท้ายเว็บ", max: 40 },
  "footer.menuTitle": { group: "nav", default: "เมนู", where: "หัวคอลัมน์เมนู ท้ายเว็บ", max: 40 },
  "footer.linksTitle": { group: "nav", default: "หน่วยงานที่เกี่ยวข้อง", where: "หัวคอลัมน์ลิงก์หน่วยงาน ท้ายเว็บ", max: 40 },
  "footer.map": { group: "nav", default: "ดูแผนที่", where: "ลิงก์แผนที่ ท้ายเว็บ", max: 30 },
  "footer.copyright": { group: "nav", default: "© {year} {school}", where: "บรรทัดล่างสุด ({year} = ปี พ.ศ.)", max: 120 },
  "footer.stats.title": { group: "nav", default: "สถิติผู้เข้าชมเว็บไซต์", where: "หัวข้อแถบสถิติผู้เข้าชม ท้ายเว็บ", max: 50 },
  "footer.stats.today": { group: "nav", default: "วันนี้", where: "ป้ายยอดผู้เข้าชมวันนี้ ท้ายเว็บ", max: 20 },
  "footer.stats.month": { group: "nav", default: "เดือนนี้", where: "ป้ายยอดผู้เข้าชมเดือนนี้ ท้ายเว็บ", max: 20 },
  "footer.stats.total": { group: "nav", default: "ทั้งหมด", where: "ป้ายยอดผู้เข้าชมทั้งหมด ท้ายเว็บ", max: 20 },
  "footer.stats.since": { group: "nav", default: "เริ่มนับ {date}", where: "วันที่เริ่มนับสถิติ ท้ายเว็บ ({date})", max: 40 },
  "pwa.install": { group: "nav", default: "ติดตั้งแอป", where: "ปุ่มท้ายเว็บ (มือถือ)", max: 30 },
  // สารสนเทศนักเรียน (PLAN §19.5)
  "studentStats.title": { group: "studentStats", default: "สารสนเทศนักเรียน", where: "หัวข้อกล่องจำนวนนักเรียน (หน้าแรก/เกี่ยวกับ)", max: 60, icon: "student" },
  "studentStats.asOf": { group: "studentStats", default: "ข้อมูล ณ {date}", where: "วันที่ของข้อมูล ข้างหัวข้อและในหน้าสารสนเทศ ({date})", max: 60 },
  "studentStats.total": { group: "studentStats", default: "นักเรียนทั้งหมด", where: "ช่องตัวเลขใหญ่ (หน้าแรก/หน้าสารสนเทศ)", max: 40 },
  "studentStats.male": { group: "studentStats", default: "ชาย", where: "ช่องนักเรียนชาย คำอธิบายกราฟ และหัวตาราง", max: 20 },
  "studentStats.female": { group: "studentStats", default: "หญิง", where: "ช่องนักเรียนหญิง คำอธิบายกราฟ และหัวตาราง", max: 20 },
  "studentStats.rooms": { group: "studentStats", default: "ห้องเรียน", where: "ช่องจำนวนห้องเรียน", max: 30 },
  "studentStats.unit": { group: "studentStats", default: "คน", where: "หน่วยต่อท้ายตัวเลขนักเรียน", max: 10 },
  "studentStats.vsPrev": { group: "studentStats", default: "จากรอบก่อน", where: "ต่อท้ายตัวเลขเพิ่ม/ลด เช่น +12 จากรอบก่อน", max: 30 },
  "studentStats.ratio": { group: "studentStats", default: "สัดส่วนชาย-หญิง", where: "ช่องแถบสัดส่วนเพศ (หน้าแรก)", max: 30 },
  "studentStats.trend": { group: "studentStats", default: "แนวโน้ม {count} รอบ", where: "ใต้กราฟเส้นเล็กในช่องนักเรียนทั้งหมด ({count} = จำนวนรอบ)", max: 40 },
  "studentStats.more": { group: "studentStats", default: "ดูสารสนเทศทั้งหมด", where: "ปุ่มท้ายกล่องหน้าแรก ไปหน้าสารสนเทศนักเรียน", max: 40 },
  "studentStats.pageTitle": { group: "studentStats", default: "สารสนเทศนักเรียน", where: "หัวหน้าสารสนเทศนักเรียน + ชื่อแท็บ", max: 60, icon: "stats" },
  "studentStats.roundName": { group: "studentStats", default: "ปีการศึกษา {year} รอบที่ {round}", where: "ชื่อรอบข้อมูลในเมนูเลือกรอบ ({year} {round})", max: 60 },
  "studentStats.roundShort": { group: "studentStats", default: "{year}/{round}", where: "ชื่อรอบแบบสั้นใต้กราฟ ({year} {round})", max: 20 },
  "studentStats.pickRound": { group: "studentStats", default: "รอบข้อมูล", where: "เมนูเลือกรอบ (หน้าสารสนเทศ)", max: 30 },
  "studentStats.compare": { group: "studentStats", default: "เทียบกับ", where: "เมนูเลือกรอบที่ใช้เปรียบเทียบ", max: 30 },
  "studentStats.noCompare": { group: "studentStats", default: "ไม่เทียบ", where: "ตัวเลือกแรกของเมนูเทียบกับ", max: 30 },
  "studentStats.trendTitle": { group: "studentStats", default: "แนวโน้มจำนวนนักเรียน", where: "หัวกราฟเส้น (หน้าสารสนเทศ)", max: 60 },
  "studentStats.viewTotal": { group: "studentStats", default: "รวม", where: "ปุ่มเลือกมุมมองกราฟ: รวมทั้งหมด", max: 20 },
  "studentStats.viewGender": { group: "studentStats", default: "แยกเพศ", where: "ปุ่มเลือกมุมมองกราฟ: ชาย/หญิง", max: 20 },
  "studentStats.allGrades": { group: "studentStats", default: "ทุกชั้น", where: "ตัวเลือกแรกของเมนูชั้นบนกราฟ", max: 20 },
  "studentStats.chartHint": { group: "studentStats", default: "ชี้หรือแตะจุดบนกราฟเพื่อดูตัวเลข · แตะเพื่อเลือกรอบนั้น", where: "ข้อความเล็กใต้กราฟเส้น", max: 100 },
  "studentStats.byGradeTitle": { group: "studentStats", default: "นักเรียนแยกตามชั้น", where: "หัวกราฟแท่งรายชั้น", max: 60 },
  "studentStats.tableTitle": { group: "studentStats", default: "ตารางรายละเอียด", where: "หัวตารางรายชั้น (หน้าสารสนเทศ)", max: 60 },
  "studentStats.grade": { group: "studentStats", default: "ชั้น", where: "หัวคอลัมน์ชั้น และเมนูชั้น", max: 20 },
  "studentStats.sum": { group: "studentStats", default: "รวม", where: "หัวคอลัมน์และแถวรวมในตาราง", max: 20 },
  "studentStats.roomCount": { group: "studentStats", default: "ห้อง", where: "หัวคอลัมน์จำนวนห้องในตาราง", max: 20 },
  "studentStats.change": { group: "studentStats", default: "เปลี่ยนแปลง", where: "หัวคอลัมน์ผลต่างกับรอบที่เทียบ", max: 20 },
  "studentStats.empty": { group: "studentStats", default: "ยังไม่มีข้อมูลนักเรียน", where: "หน้าสารสนเทศ เมื่อยังไม่นำเข้าข้อมูล", max: 80 },
  // การมาเรียนรายวัน — เซกชันหน้าแรก (ตัวเลขรวมเท่านั้น)
  "dailyAttendance.title": { group: "dailyAttendance", default: "การมาเรียนวันนี้", where: "หัวข้อเซกชันการมาเรียนรายวัน (หน้าแรก)", max: 60, icon: "checklist" },
  "dailyAttendance.asOf": { group: "dailyAttendance", default: "ข้อมูลวันที่ {date}", where: "วันที่ของข้อมูล ข้างหัวข้อ ({date})", max: 60 },
  "dailyAttendance.rate": { group: "dailyAttendance", default: "อัตราการมาเรียน", where: "ป้ายเหนือตัวเลข % ในวงกลมใหญ่", max: 40 },
  "dailyAttendance.ofChecked": { group: "dailyAttendance", default: "จากนักเรียน {count} คนที่เช็คชื่อแล้ว", where: "ใต้ตัวเลข % ({count} = จำนวนนักเรียน)", max: 80 },
  "dailyAttendance.roomsChecked": { group: "dailyAttendance", default: "เช็คชื่อแล้ว {checked} จาก {total} ห้อง", where: "บรรทัดเล็กในกล่องใหญ่ ({checked} {total})", max: 60 },
  "dailyAttendance.present": { group: "dailyAttendance", default: "มาเรียน", where: "ช่องจำนวนมาเรียน (รวมกิจกรรม)", max: 30 },
  "dailyAttendance.late": { group: "dailyAttendance", default: "มาสาย", where: "ช่องจำนวนมาสาย", max: 30 },
  "dailyAttendance.leave": { group: "dailyAttendance", default: "ลา / ป่วย", where: "ช่องจำนวนลากิจและลาป่วย", max: 30 },
  "dailyAttendance.absent": { group: "dailyAttendance", default: "ขาดเรียน", where: "ช่องจำนวนขาดเรียน", max: 30 },
  "dailyAttendance.unit": { group: "dailyAttendance", default: "คน", where: "หน่วยต่อท้ายตัวเลข", max: 10 },
  "dailyAttendance.byGrade": { group: "dailyAttendance", default: "แยกตามระดับชั้น", where: "หัวข้อแถบร้อยละรายชั้น", max: 40 },
  "dailyAttendance.trend": { group: "dailyAttendance", default: "{count} วันเรียนล่าสุด", where: "หัวข้อกราฟแท่งเล็ก ({count} = จำนวนวัน)", max: 40 },
  // บุคลากร (PLAN §20)
  "staff.title": { group: "staff", default: "ทำเนียบบุคลากร", where: "หัวหน้าทำเนียบบุคลากร + ชื่อแท็บ", max: 60, icon: "staff" },
  "staff.structureTitle": { group: "staff", default: "โครงสร้างการบริหาร", where: "หัวหน้าโครงสร้างการบริหาร + ชื่อแท็บ", max: 60, icon: "directory" },
  "staff.leaders": { group: "staff", default: "ผู้บริหารสถานศึกษา", where: "หัวข้อกลุ่มผู้บริหาร บนสุดของทำเนียบ", max: 60 },
  "staff.all": { group: "staff", default: "ทั้งหมด", where: "ปุ่มกรองแรก (ทำเนียบ)", max: 20 },
  "staff.search": { group: "staff", default: "ค้นหาชื่อ ตำแหน่ง หรือวิชาที่สอน", where: "ช่องค้นหาในทำเนียบ", max: 60 },
  "staff.count": { group: "staff", default: "{count} คน", where: "จำนวนบุคลากรที่แสดง ({count})", max: 30 },
  "staff.empty": { group: "staff", default: "ยังไม่มีข้อมูลบุคลากร", where: "ทำเนียบ/โครงสร้าง เมื่อยังไม่มีข้อมูล", max: 80 },
  "staff.noResult": { group: "staff", default: "ไม่พบบุคลากรที่ค้นหา", where: "ทำเนียบ เมื่อค้นหาไม่พบ", max: 80 },
  "staff.head": { group: "staff", default: "หัวหน้า", where: "ป้ายบนการ์ดหัวหน้ากลุ่ม", max: 20 },
  "staff.deputyHead": { group: "staff", default: "รองหัวหน้า", where: "ป้ายบนการ์ดรองหัวหน้ากลุ่ม", max: 20 },
  "staff.unassigned": { group: "staff", default: "บุคลากรอื่น ๆ", where: "หัวข้อกลุ่มของบุคลากรที่ยังไม่ได้อยู่กลุ่มใด", max: 60 },
  "staff.structureLink": { group: "staff", default: "ดูโครงสร้างการบริหาร", where: "ปุ่มในหน้าทำเนียบ ไปหน้าโครงสร้าง", max: 40 },
  "staff.directoryLink": { group: "staff", default: "ดูทำเนียบบุคลากร", where: "ปุ่มในหน้าโครงสร้าง ไปหน้าทำเนียบ", max: 40 },
  "staff.vacant": { group: "staff", default: "(ว่าง)", where: "ช่องในผังโครงสร้างที่ยังไม่มีคน", max: 20 },
  "staff.tier.director": { group: "staff", default: "ผู้อำนวยการ", where: "ชื่อแถวผู้อำนวยการในผังโครงสร้าง", max: 60 },
  "staff.tier.deputy": { group: "staff", default: "รองผู้อำนวยการ", where: "ชื่อแถวรองผู้อำนวยการในผังโครงสร้าง", max: 60 },
  "staff.tier.assistant": { group: "staff", default: "ผู้ช่วยผู้อำนวยการ", where: "ชื่อแถวผู้ช่วยผู้อำนวยการในผังโครงสร้าง", max: 60 },
  "staff.tier.adminHeads": { group: "staff", default: "หัวหน้ากลุ่มบริหาร", where: "ชื่อแถวหัวหน้ากลุ่มบริหาร/ฝ่าย ในผังโครงสร้าง", max: 60 },
  "staff.tier.subjectHeads": { group: "staff", default: "หัวหน้ากลุ่มสาระการเรียนรู้", where: "ชื่อแถวหัวหน้ากลุ่มสาระฯ ในผังโครงสร้าง", max: 60 },
  "staff.tier.supportHeads": { group: "staff", default: "หัวหน้างานสนับสนุน", where: "ชื่อแถวหัวหน้างานสนับสนุน ในผังโครงสร้าง", max: 60 },
  "staff.register.title": { group: "staff", default: "ลงทะเบียนครูและบุคลากร", where: "หัวหน้าลงทะเบียน + ชื่อแท็บ", max: 60 },
  "staff.register.intro": { group: "staff", default: "สำหรับครูและบุคลากรของ{school} ใช้รหัสลงทะเบียนที่ได้รับจากโรงเรียน", where: "ข้อความใต้หัวข้อหน้าลงทะเบียน", max: 200 },
  "staff.register.closed": { group: "staff", default: "ขณะนี้ปิดรับลงทะเบียน กรุณาติดต่อผู้ดูแลระบบของโรงเรียน", where: "หน้าลงทะเบียน เมื่อโรงเรียนไม่ได้เปิดรหัส", max: 160 },
  "staff.register.code": { group: "staff", default: "รหัสลงทะเบียนของโรงเรียน", where: "ช่องรหัสลงทะเบียน", max: 40 },
  "staff.register.codeHint": { group: "staff", default: "ขอรหัสได้จากผู้ดูแลระบบหรือฝ่ายบุคคลของโรงเรียน", where: "คำอธิบายใต้ช่องรหัส", max: 120 },
  "staff.register.prefix": { group: "staff", default: "คำนำหน้า", where: "ช่องคำนำหน้าชื่อ", max: 20 },
  "staff.register.firstName": { group: "staff", default: "ชื่อ", where: "ช่องชื่อ", max: 20 },
  "staff.register.lastName": { group: "staff", default: "นามสกุล", where: "ช่องนามสกุล", max: 20 },
  "staff.register.position": { group: "staff", default: "ตำแหน่ง", where: "ช่องตำแหน่ง", max: 30 },
  "staff.register.username": { group: "staff", default: "ชื่อผู้ใช้สำหรับเข้าสู่ระบบ", where: "ช่องชื่อผู้ใช้", max: 40 },
  "staff.register.usernameHint": { group: "staff", default: "ภาษาอังกฤษ ตัวเลข . _ - ไม่เกิน 40 ตัว", where: "คำอธิบายใต้ช่องชื่อผู้ใช้", max: 80 },
  "staff.register.password": { group: "staff", default: "รหัสผ่าน (อย่างน้อย 8 ตัว)", where: "ช่องรหัสผ่าน", max: 40 },
  "staff.register.phone": { group: "staff", default: "เบอร์โทร (ไม่บังคับ)", where: "ช่องเบอร์โทร", max: 40 },
  "staff.register.email": { group: "staff", default: "อีเมล (ไม่บังคับ)", where: "ช่องอีเมล", max: 40 },
  "staff.register.consent": { group: "staff", default: "ยินยอมให้โรงเรียนเก็บและใช้ข้อมูลนี้เพื่อจัดทำทำเนียบบุคลากรและบัญชีผู้ใช้ (PDPA)", where: "ช่องติ๊กยินยอม", max: 200 },
  "staff.register.submit": { group: "staff", default: "ลงทะเบียน", where: "ปุ่มส่งแบบฟอร์มลงทะเบียน", max: 30 },
  "staff.register.done": { group: "staff", default: "ลงทะเบียนเรียบร้อย รอผู้ดูแลระบบอนุมัติ แล้วจึงเข้าสู่ระบบด้วยชื่อผู้ใช้ {username}", where: "ข้อความหลังลงทะเบียน (ต้องรออนุมัติ) ({username})", max: 200 },
  "staff.register.doneActive": { group: "staff", default: "ลงทะเบียนเรียบร้อย เข้าสู่ระบบได้ทันทีด้วยชื่อผู้ใช้ {username}", where: "ข้อความหลังลงทะเบียน (ไม่ต้องรออนุมัติ) ({username})", max: 200 },
  "staff.register.toLogin": { group: "staff", default: "ไปหน้าเข้าสู่ระบบ", where: "ลิงก์หลังลงทะเบียน / ใต้แบบฟอร์ม", max: 40 },
  "staff.register.errorCode": { group: "staff", default: "รหัสลงทะเบียนไม่ถูกต้อง", where: "ข้อผิดพลาด: รหัสผิด", max: 80 },
  // คลังสื่อการเรียนรู้ (ARCHITECTURE-EXPANSION §2)
  "mediaLibrary.title": { group: "mediaLibrary", default: "คลังสื่อการเรียนรู้", where: "หัวหน้าคลังสื่อ + ชื่อแท็บ", max: 60, icon: "library" },
  "mediaLibrary.count": { group: "mediaLibrary", default: "ทั้งหมด {count} รายการ", where: "จำนวนสื่อในหน้าคลังสื่อ ({count})", max: 40 },
  "mediaLibrary.all": { group: "mediaLibrary", default: "ทั้งหมด", where: "ปุ่มกรองแรกในหน้าคลังสื่อ", max: 20 },
  "mediaLibrary.sourceSchool": { group: "mediaLibrary", default: "สื่อของ{school}", where: "ป้ายระบุสื่อที่โรงเรียนเพิ่มเอง", max: 50 },
  "mediaLibrary.sourceCentral": { group: "mediaLibrary", default: "คลังสื่อส่วนกลาง", where: "ป้ายระบุสื่อที่เลือกจากส่วนกลาง", max: 40 },
  "mediaLibrary.open": { group: "mediaLibrary", default: "เปิดดูสื่อ", where: "ปุ่มเปิดสื่อบนการ์ดคลังสื่อ", max: 30 },
  "mediaLibrary.empty": { group: "mediaLibrary", default: "ยังไม่มีสื่อการเรียนรู้ในขณะนี้", where: "ข้อความเมื่อยังไม่มีสื่อในหน้าคลังสื่อ", max: 100 },
  "mediaLibrary.homeTitle": { group: "mediaLibrary", default: "คลังสื่อการเรียนรู้แนะนำ", where: "หัวข้อแถบเลื่อนคลังสื่อบนหน้าแรก", max: 60, icon: "library" },
  "mediaLibrary.views": { group: "mediaLibrary", default: "ยอดเข้าชม", where: "คำอธิบายไอคอนยอดวิวบนการ์ดคลังสื่อ", max: 30 },
  "mediaLibrary.like": { group: "mediaLibrary", default: "ถูกใจ", where: "คำอธิบายปุ่มกดไลค์บนการ์ดคลังสื่อ", max: 30 },
  "mediaLibrary.liked": { group: "mediaLibrary", default: "ถูกใจแล้ว", where: "คำอธิบายปุ่มกดไลค์เมื่อกดแล้ว", max: 30 },
  "mediaLibrary.scrollPrev": { group: "mediaLibrary", default: "เลื่อนไปทางซ้ายเร็วขึ้น", where: "ปุ่มเลื่อนดูสื่อไปทางซ้ายบนหน้าแรก", max: 40 },
  "mediaLibrary.scrollNext": { group: "mediaLibrary", default: "เลื่อนไปทางขวาเร็วขึ้น", where: "ปุ่มเลื่อนดูสื่อไปทางขวาบนหน้าแรก", max: 40 },
  "mediaLibrary.searchPlaceholder": { group: "mediaLibrary", default: "ค้นหาชื่อสื่อ กลุ่มสาระ ระดับชั้น หรือคำใกล้เคียง…", where: "ช่องพิมพ์ค้นหาในหน้าคลังสื่อ", max: 80 },
  "mediaLibrary.noResult": { group: "mediaLibrary", default: "ไม่พบสื่อที่ตรงกับคำค้นหา", where: "ข้อความเมื่อค้นหาไม่พบสื่อ", max: 80 },
  "mediaLibrary.showing": { group: "mediaLibrary", default: "แสดง {from}–{to} จาก {total} รายการ", where: "ข้อความสรุปช่วงรายการในเพจิเนชัน ({from} {to} {total})", max: 60 },
  "mediaLibrary.perPage": { group: "mediaLibrary", default: "หน้าละ", where: "ป้ายหน้าตัวเลือกจำนวนรายการต่อหน้า", max: 20 },
  "mediaLibrary.viewGrid": { group: "mediaLibrary", default: "การ์ด", where: "ปุ่มสลับมุมมองการ์ดในหน้าคลังสื่อ", max: 20 },
  "mediaLibrary.viewTable": { group: "mediaLibrary", default: "ตาราง", where: "ปุ่มสลับมุมมองตารางในหน้าคลังสื่อ", max: 20 },
  "mediaLibrary.byAuthor": { group: "mediaLibrary", default: "สื่อโดย {author}", where: "ชื่อผู้จัดทำสื่อบนการ์ดและตาราง ({author})", max: 60 },
  "mediaLibrary.centralAuthor": { group: "mediaLibrary", default: "Admin", where: "ชื่อผู้จัดทำเริ่มต้นสำหรับสื่อจากคลังส่วนกลาง (แสดงเป็น สื่อโดย …)", max: 40 },
  // ศูนย์ข้อมูล / บอร์ดหัวข้อ (สมศ., ป้ายลิงก์, Google Drive)
  "topicHub.title": { group: "topicHub", default: "ศูนย์ข้อมูลและเอกสาร", where: "หัวหน้ารวมบอร์ดหัวข้อ + ชื่อแท็บ", max: 60, icon: "ita" },
  "topicHub.empty": { group: "topicHub", default: "ยังไม่มีข้อมูลในหัวข้อนี้", where: "ข้อความเมื่อหัวข้อยังไม่มีรายการ", max: 80 },
  "topicHub.allBoards": { group: "topicHub", default: "ดูศูนย์ข้อมูลทั้งหมด", where: "ลิงก์กลับหน้ารวมบอร์ดหัวข้อ", max: 40 },
  "topicHub.openLink": { group: "topicHub", default: "เปิดดู", where: "ปุ่มเปิดลิงก์ในบอร์ดหัวข้อ", max: 20 },
  "topicHub.viewCards": { group: "topicHub", default: "การ์ด", where: "ปุ่มสลับมุมมองการ์ดในบอร์ดหัวข้อและ Drive", max: 20 },
  "topicHub.viewRows": { group: "topicHub", default: "แถว", where: "ปุ่มสลับมุมมองแถวในบอร์ดหัวข้อและ Drive", max: 20 },
  "topicHub.openDrive": { group: "topicHub", default: "เปิดใน Google Drive", where: "ลิงก์เปิดโฟลเดอร์ใน Google Drive", max: 40 },
  "topicHub.driveLoading": { group: "topicHub", default: "กำลังโหลดไฟล์จาก Google Drive…", where: "ข้อความระหว่างโหลดโฟลเดอร์ Drive", max: 60 },
  "topicHub.driveEmpty": { group: "topicHub", default: "โฟลเดอร์นี้ยังไม่มีไฟล์", where: "ข้อความเมื่อโฟลเดอร์ Drive ว่าง", max: 60 },
  "topicHub.driveSearch": { group: "topicHub", default: "ค้นหาชื่อไฟล์หรือโฟลเดอร์…", where: "ช่องพิมพ์ค้นหาไฟล์ภายในโฟลเดอร์ Google Drive", max: 60 },
  "topicHub.driveNoResult": { group: "topicHub", default: "ไม่พบไฟล์ที่ตรงกับคำค้นหา", where: "ข้อความเมื่อค้นหาไฟล์ในโฟลเดอร์ Drive ไม่พบ", max: 60 },
  "staff.register.errorTaken": { group: "staff", default: "มีชื่อผู้ใช้นี้แล้ว กรุณาเลือกชื่ออื่น", where: "ข้อผิดพลาด: ชื่อผู้ใช้ซ้ำ", max: 80 },
  "staff.register.errorInput": { group: "staff", default: "กรุณากรอกข้อมูลให้ครบและถูกต้อง", where: "ข้อผิดพลาด: กรอกไม่ครบ/ชื่อผู้ใช้หรือรหัสผ่านไม่ตรงเงื่อนไข", max: 80 },
  "staff.register.errorRate": { group: "staff", default: "ลองหลายครั้งเกินไป กรุณารอ {minutes} นาทีแล้วลองใหม่", where: "ข้อผิดพลาด: ส่งถี่เกินไป ({minutes})", max: 100 },
  "staff.register.link": { group: "staff", default: "ครูและบุคลากรใหม่: ลงทะเบียน", where: "ลิงก์ใต้แบบฟอร์มเข้าสู่ระบบ (เมื่อเปิดลงทะเบียน)", max: 60 },
  // หน้าแรก
  "home.hero.welcome": { group: "home", default: "ยินดีต้อนรับสู่", where: "แบนเนอร์บนสุด เหนือชื่อโรงเรียน", max: 60 },
  "home.hero.newsButton": { group: "home", default: "ข่าวสารล่าสุด", where: "ปุ่มบนแบนเนอร์บนสุด", max: 30 },
  "home.hero.contactButton": { group: "home", default: "ติดต่อโรงเรียน", where: "ปุ่มบนแบนเนอร์บนสุด", max: 30 },
  "home.news.title": { group: "home", default: "ข่าวล่าสุด", where: "หัวข้อส่วนข่าว", max: 60, icon: "news" },
  "home.gallery.title": { group: "home", default: "อัลบั้มภาพกิจกรรม", where: "หัวข้อส่วนแกลเลอรี", max: 60, icon: "gallery" },
  "home.about.title": { group: "home", default: "เกี่ยวกับโรงเรียน", where: "หัวข้อส่วนเกี่ยวกับ", max: 60, icon: "school" },
  "home.contact.title": { group: "home", default: "ติดต่อเรา", where: "หัวข้อส่วนติดต่อ", max: 60, icon: "phone" },
  "home.more": { group: "home", default: "ดูทั้งหมด", where: "ลิงก์ท้ายหัวข้อแต่ละส่วน", max: 30 },
  "home.readMore": { group: "home", default: "อ่านต่อ", where: "ลิงก์ในส่วนเกี่ยวกับ", max: 30 },
  // ข่าว
  "pages.updated": { group: "pages", default: "อัปเดตล่าสุด {date}", where: "ใต้ชื่อหน้าเนื้อหา ({date} = วันที่แก้ไขล่าสุด)", max: 60 },
  "pages.toc": { group: "pages", default: "สารบัญ", where: "หัวกล่องสารบัญในหน้าเนื้อหา (เมื่อเปิดแสดงสารบัญ)", max: 30 },
  "pages.sideNav": { group: "pages", default: "เมนูในหมวดนี้", where: "ชื่อเมนูข้างสำหรับโปรแกรมอ่านหน้าจอ (หน้าแบบมีเมนูข้าง)", max: 40 },
  "pages.asideToggle": { group: "pages", default: "เมนูและสารบัญ", where: "ปุ่มเปิดเมนูข้างบนมือถือ (หน้าแบบมีเมนูข้าง)", max: 30 },
  "news.title": { group: "news", default: "ข่าวสาร", where: "หัวหน้าข่าวสารทั้งหมด + ชื่อแท็บ", max: 60, icon: "news" },
  "news.search": { group: "news", default: "พิมพ์คำค้น เช่น กีฬาสี, รับสมัคร…", where: "ช่องค้นหาข่าว", max: 80 },
  "news.empty": { group: "news", default: "ยังไม่มีข่าว", where: "เมื่อยังไม่มีข่าว", max: 80 },
  "news.back": { group: "news", default: "ข่าวทั้งหมด", where: "ลิงก์กลับในหน้าอ่านข่าว", max: 40 },
  "news.newTab": { group: "news", default: "เปิดแท็บใหม่", where: "มุมการ์ดข่าวลิงก์ภายนอก", max: 30 },
  "news.count": { group: "news", default: "แสดง {from}–{to} จาก {total} ข่าว", where: "จำนวนข่าวข้างหัวข้อ ({from} {to} {total})", max: 80 },
  "news.countQuery": { group: "news", default: "ที่ตรงกับ “{q}”", where: "ต่อท้ายจำนวนข่าวเมื่อค้นหา ({q} = คำค้น)", max: 60 },
  "news.notFound": { group: "news", default: "ไม่พบข่าวที่ตรงกับ “{q}” — ลองคำอื่น หรือค้นในหัวข้อและเนื้อหา", where: "เมื่อค้นหาไม่พบ ({q} = คำค้น)", max: 140 },
  "news.searchAll": { group: "news", default: "ค้นในหัวข้อและเนื้อหา", where: "ตัวเลือกขอบเขตการค้นหา", max: 40 },
  "news.searchTitle": { group: "news", default: "ค้นเฉพาะหัวข้อ", where: "ตัวเลือกขอบเขตการค้นหา", max: 40 },
  "news.sortNew": { group: "news", default: "ใหม่ล่าสุด", where: "ตัวเลือกเรียงลำดับ", max: 30 },
  "news.sortOld": { group: "news", default: "เก่าสุด", where: "ตัวเลือกเรียงลำดับ", max: 30 },
  "news.sortPopular": { group: "news", default: "ยอดนิยม", where: "ตัวเลือกเรียงลำดับ", max: 30 },
  "news.readAt": { group: "news", default: "อ่านต่อที่ {host}", where: "ปุ่มในหน้าข่าวลิงก์ภายนอก ({host} = ชื่อเว็บ)", max: 60 },
  "news.external": { group: "news", default: "ลิงก์ภายนอก", where: "ป้ายข่าวลิงก์ภายนอกเมื่ออ่านชื่อเว็บไม่ได้", max: 30 },
  "news.views": { group: "news", default: "จำนวนการเข้าชม", where: "คำอธิบายไอคอนรูปตา (ชี้เมาส์ / โปรแกรมอ่านหน้าจอ)", max: 40 },
  "news.clicks": { group: "news", default: "จำนวนคลิก", where: "คำอธิบายไอคอนคลิกของข่าวลิงก์ภายนอก", max: 40 },
  "news.likes": { group: "news", default: "จำนวนถูกใจ", where: "คำอธิบายไอคอนหัวใจบนการ์ดข่าว", max: 40 },
  "news.like": { group: "news", default: "ถูกใจ", where: "คำอธิบายปุ่มหัวใจในหน้าอ่านข่าว", max: 40 },
  "news.liked": { group: "news", default: "ถูกใจแล้ว — กดอีกครั้งเพื่อยกเลิก", where: "คำอธิบายปุ่มหัวใจเมื่อกดถูกใจแล้ว", max: 60 },
  // แกลเลอรี
  "gallery.title": { group: "gallery", default: "แกลเลอรีภาพ", where: "หัวหน้าแกลเลอรี + ชื่อแท็บ", max: 60, icon: "gallery" },
  "gallery.empty": { group: "gallery", default: "ยังไม่มีอัลบั้มภาพ", where: "เมื่อยังไม่มีอัลบั้ม", max: 80 },
  "gallery.count": { group: "gallery", default: "{count} อัลบั้ม", where: "จำนวนอัลบั้มข้างหัวข้อ ({count})", max: 40 },
  "gallery.photos": { group: "gallery", default: "{count} ภาพ", where: "จำนวนภาพในหน้าอัลบั้ม ({count})", max: 40 },
  "gallery.photoAlt": { group: "gallery", default: "ภาพที่ {n}", where: "คำอธิบายภาพที่ไม่มีคำบรรยาย สำหรับโปรแกรมอ่านหน้าจอ ({n})", max: 40 },
  "gallery.back": { group: "gallery", default: "แกลเลอรีทั้งหมด", where: "ลิงก์กลับในหน้าอัลบั้ม", max: 40 },
  // เกี่ยวกับ / ติดต่อ
  "about.title": { group: "about", default: "เกี่ยวกับ{school}", where: "หัวหน้าเกี่ยวกับ (ชื่อแท็บใช้คำว่า ‘เกี่ยวกับเรา’ จากเมนู)", max: 120, icon: "school" },
  "about.empty": { group: "about", default: "ยังไม่มีข้อมูล", where: "เมื่อยังไม่ได้กรอกประวัติ", max: 80 },
  "contact.title": { group: "contact", default: "ติดต่อ{school}", where: "หัวหน้าติดต่อ", max: 120, icon: "phone" },
  "contact.mapButton": { group: "contact", default: "เปิดใน Google Maps", where: "ปุ่มแผนที่", max: 40 },
  "contact.address": { group: "contact", default: "ที่อยู่", where: "ชื่อแถวที่อยู่ (หน้าแรก + หน้าติดต่อ)", max: 30 },
  "contact.phone": { group: "contact", default: "โทรศัพท์", where: "ชื่อแถวโทรศัพท์ (หน้าแรก + หน้าติดต่อ)", max: 30 },
  "contact.email": { group: "contact", default: "อีเมล", where: "ชื่อแถวอีเมล (หน้าแรก + หน้าติดต่อ)", max: 30 },
  "contact.empty": { group: "contact", default: "ยังไม่มีข้อมูลการติดต่อ", where: "เมื่อยังไม่ได้กรอกข้อมูลติดต่อ", max: 80 },
  // ปุ่มและการนำทางทั่วไป
  "nav.description": { group: "common", default: "เว็บไซต์{school}", where: "คำอธิบายเว็บใน Google / ตอนแชร์ลิงก์ (ใช้เมื่อยังไม่ได้กรอกคำขวัญ)", max: 160 },
  "footer.phone": { group: "common", default: "โทร {phone}", where: "เบอร์โทรท้ายเว็บ ({phone})", max: 40 },
  "theme.title": { group: "common", default: "โหมดการแสดงผล", where: "ปุ่มสลับสว่าง/มืด (แถบบน + เมนูมือถือ)", max: 40 },
  "theme.light": { group: "common", default: "โหมดสว่าง", where: "ปุ่มสลับสว่าง/มืด", max: 30 },
  "theme.dark": { group: "common", default: "โหมดมืด", where: "ปุ่มสลับสว่าง/มืด", max: 30 },
  "theme.system": { group: "common", default: "ตามการตั้งค่าเครื่อง", where: "ปุ่มสลับสว่าง/มืด", max: 40 },
  "common.slideRegion": { group: "common", default: "แบนเนอร์สไลด์", where: "ชื่อบริเวณสไลด์โชว์สำหรับโปรแกรมอ่านหน้าจอ", max: 40 },
  "common.slidePrev": { group: "common", default: "สไลด์ก่อนหน้า", where: "ปุ่มลูกศรซ้ายของสไลด์โชว์", max: 30 },
  "common.slideNext": { group: "common", default: "สไลด์ถัดไป", where: "ปุ่มลูกศรขวาของสไลด์โชว์", max: 30 },
  "common.slidePause": { group: "common", default: "หยุดเลื่อนอัตโนมัติ", where: "ปุ่มหยุดสไลด์โชว์", max: 30 },
  "common.slidePlay": { group: "common", default: "เลื่อนอัตโนมัติต่อ", where: "ปุ่มเล่นสไลด์โชว์ต่อ", max: 30 },
  "common.slideOf": { group: "common", default: "สไลด์ {n} จาก {total}", where: "บอกตำแหน่งสไลด์ ({n} {total})", max: 40 },
  "common.slideMore": { group: "common", default: "ดูรายละเอียด", where: "ปุ่มบนสไลด์เมื่อไม่ได้ตั้งข้อความปุ่ม", max: 30 },
  "common.videoPause": { group: "common", default: "หยุดวิดีโอ", where: "ปุ่มบนวิดีโอของแบนเนอร์/สไลด์", max: 30 },
  "common.videoPlay": { group: "common", default: "เล่นวิดีโอ", where: "ปุ่มบนวิดีโอของแบนเนอร์/สไลด์", max: 30 },
  "common.videoUnmute": { group: "common", default: "เปิดเสียง", where: "ปุ่มเสียงบนวิดีโอ", max: 30 },
  "common.videoMute": { group: "common", default: "ปิดเสียง", where: "ปุ่มเสียงบนวิดีโอ", max: 30 },
  "common.prev": { group: "common", default: "ก่อนหน้า", where: "ปุ่มเปลี่ยนหน้า", max: 20 },
  "common.next": { group: "common", default: "ถัดไป", where: "ปุ่มเปลี่ยนหน้า", max: 20 },
  "common.pageOf": { group: "common", default: "หน้า {page} / {pages}", where: "เลขหน้าบนมือถือ ({page} {pages})", max: 30 },
  "common.zoom": { group: "common", default: "ขยายภาพ", where: "ป้ายบนรูปปกข่าว", max: 20 },
  "common.open": { group: "common", default: "เปิดดู", where: "ปุ่มเปิดไฟล์ PDF ที่แนบในข่าว", max: 20 },
  "common.download": { group: "common", default: "ดาวน์โหลด", where: "ปุ่มดาวน์โหลดไฟล์แนบ / ไฟล์ฝัง", max: 20 },
  "common.openNewTab": { group: "common", default: "เปิดในแท็บใหม่", where: "ลิงก์ใต้เอกสาร Google ที่ฝังในข่าว", max: 30 },
  "common.fullscreen": { group: "common", default: "เต็มจอ", where: "ปุ่มดูเอกสาร/สไลด์/Canva ที่ฝังแบบเต็มจอ", max: 20 },
  "common.albumMore": { group: "common", default: "ดูทั้งอัลบั้ม ({count} ภาพ)", where: "ลิงก์ใต้อัลบั้มภาพที่ฝังในหน้าเนื้อหา/ข่าว — {count} = จำนวนภาพ", max: 40 },
  "common.htmlFrame": { group: "common", default: "เนื้อหาฝังในหน้า", where: "ชื่อกรอบเนื้อหา HTML สำหรับโปรแกรมอ่านหน้าจอ (ใช้เมื่อผู้เขียนไม่ได้ตั้งชื่อ)", max: 40 },
  "common.openMaps": { group: "common", default: "เปิดใน Google Maps", where: "ลิงก์ใต้แผนที่ที่ฝังในข่าว", max: 40 },
  "common.fbNotice": { group: "common", default: "เนื้อหานี้มาจาก Facebook ซึ่งอาจเก็บข้อมูลการเข้าชมของคุณ", where: "คำเตือนก่อนแสดงโพสต์ Facebook ที่ฝังในข่าว", max: 120 },
  "common.fbShow": { group: "common", default: "แสดงโพสต์ Facebook", where: "ปุ่มแสดงโพสต์ Facebook", max: 40 },
  "common.fbOpen": { group: "common", default: "เปิดใน Facebook", where: "ปุ่มเปิดโพสต์ใน Facebook", max: 40 },
  "pwa.iosHint": { group: "common", default: "บน iPhone/iPad: แตะปุ่ม แชร์ (สี่เหลี่ยมมีลูกศรขึ้น) แล้วเลือก เพิ่มไปยังหน้าจอโฮม", where: "คำแนะนำติดตั้งแอปบน iPhone", max: 160 },
  "district.schools.title": { group: "common", default: "โรงเรียนในสังกัด", where: "หัวข้อส่วนทำเนียบโรงเรียนในสังกัดของเว็บเขตพื้นที่", max: 60, icon: "globe" },
  "district.schools.more": { group: "common", default: "ดูทำเนียบทั้งหมด", where: "ลิงก์ดูโรงเรียนในสังกัดทั้งหมด", max: 40 },
  "district.schools.empty": { group: "common", default: "ยังไม่มีโรงเรียนในสังกัด", where: "ข้อความเมื่อเขตพื้นที่ยังไม่มีโรงเรียนในสังกัด", max: 80 },
  "district.schools.visit": { group: "common", default: "เข้าสู่เว็บไซต์โรงเรียน", where: "ปุ่มเปิดเว็บไซต์โรงเรียนจากหน้าทำเนียบเขตพื้นที่", max: 40 },
  "district.schoolNews.title": { group: "common", default: "ข่าวจากโรงเรียนในสังกัด", where: "หัวข้อส่วนข่าวที่เชื่อมจากโรงเรียนในสังกัด", max: 60, icon: "news" },
  "district.schoolNews.more": { group: "common", default: "ดูข่าวโรงเรียนทั้งหมด", where: "ลิงก์ดูข่าวโรงเรียนในสังกัดทั้งหมด", max: 40 },
  "district.schoolNews.empty": { group: "common", default: "ยังไม่มีข่าวจากโรงเรียนในสังกัด", where: "ข้อความเมื่อยังไม่มีข่าวที่โรงเรียนส่งขึ้นเขตพื้นที่", max: 80 },
  // คำสั่งโรงเรียน
  "orders.title": { group: "orders", default: "คำสั่งโรงเรียน", where: "หัวข้อหลักหน้าค้นหาคำสั่งโรงเรียน", max: 60, icon: "document" },
  "orders.subtitle": { group: "orders", default: "สืบค้นคำสั่งโรงเรียนตามเลขที่คำสั่ง ปี พ.ศ. กลุ่มงาน หรือคำสำคัญ และเปิดดูเอกสารต้นฉบับได้ทันที", where: "คำอธิบายใต้หัวข้อหน้าคำสั่งโรงเรียน", max: 180 },
  "orders.searchPlaceholder": { group: "orders", default: "ค้นหาเลขที่คำสั่ง (อารบิก/ไทย), ชื่อคำสั่ง หรือหมายเหตุ…", where: "ช่องค้นหาคำสั่งโรงเรียน", max: 80 },
  "orders.allYears": { group: "orders", default: "ทุกปี พ.ศ.", where: "ตัวเลือกกรองปี พ.ศ. ทั้งหมด", max: 30 },
  "orders.allCategories": { group: "orders", default: "ทุกกลุ่มงาน", where: "ตัวเลือกกรองกลุ่มงานทั้งหมด", max: 30 },
  "orders.sortNewest": { group: "orders", default: "วันที่ล่าสุด", where: "ตัวเลือกเรียงลำดับวันที่ล่าสุด", max: 30 },
  "orders.sortOldest": { group: "orders", default: "วันที่เก่าสุด", where: "ตัวเลือกเรียงลำดับวันที่เก่าสุด", max: 30 },
  "orders.sortNumber": { group: "orders", default: "เรียงตามเลขที่คำสั่ง", where: "ตัวเลือกเรียงตามเลขที่คำสั่ง", max: 30 },
  "orders.colNumber": { group: "orders", default: "เลขที่คำสั่ง", where: "หัวตารางคอลัมน์เลขที่คำสั่ง", max: 30 },
  "orders.colDate": { group: "orders", default: "ลงวันที่", where: "หัวตารางคอลัมน์วันที่คำสั่ง", max: 30 },
  "orders.colTitle": { group: "orders", default: "เรื่อง / หมายเหตุ", where: "หัวตารางคอลัมน์ชื่อคำสั่งและหมายเหตุ", max: 40 },
  "orders.colCategory": { group: "orders", default: "กลุ่มงาน", where: "หัวตารางคอลัมน์กลุ่มงาน", max: 30 },
  "orders.colDoc": { group: "orders", default: "เอกสาร", where: "หัวตารางคอลัมน์เอกสาร", max: 30 },
  "orders.openDoc": { group: "orders", default: "เปิดดูคำสั่ง", where: "ปุ่มเปิดดูไฟล์คำสั่งในแท็บใหม่", max: 30 },
  "orders.empty": { group: "orders", default: "ยังไม่มีคำสั่งโรงเรียนที่เผยแพร่", where: "ข้อความเมื่อยังไม่มีคำสั่ง", max: 80 },
  "orders.noMatch": { group: "orders", default: "ไม่พบคำสั่งที่ตรงกับเงื่อนไขการค้นหา", where: "ข้อความเมื่อค้นหาแล้วไม่พบคำสั่ง", max: 80 },
  "orders.totalCount": { group: "orders", default: "พบทั้งหมด {count} คำสั่ง", where: "สรุปจำนวนคำสั่งที่พบ ({count})", max: 40 },
  "orders.noteLabel": { group: "orders", default: "หมายเหตุ", where: "ป้ายกำกับหมายเหตุใต้ชื่อคำสั่ง", max: 20 },
  // สารสนเทศบุคลากร (หน้าแรก)
  "staffStats.title": { group: "staff", default: "สารสนเทศบุคลากรปัจจุบัน", where: "หัวข้อส่วนสารสนเทศบุคลากรบนหน้าแรก", max: 60, icon: "directory" },
  "staffStats.total": { group: "staff", default: "บุคลากรปฏิบัติงานทั้งหมด", where: "ป้ายยอดรวมบุคลากรบนหน้าแรก", max: 50 },
  "staffStats.unit": { group: "staff", default: "คน", where: "หน่วยจำนวนบุคลากร", max: 15 },
  "staffStats.leaders": { group: "staff", default: "ผู้บริหารสถานศึกษา", where: "ป้ายจำนวนผู้บริหาร", max: 40 },
  "staffStats.teachers": { group: "staff", default: "ครูผู้สอน", where: "ป้ายจำนวนครูผู้สอน", max: 40 },
  "staffStats.support": { group: "staff", default: "สายสนับสนุน", where: "ป้ายจำนวนบุคลากรสายสนับสนุน", max: 40 },
  "staffStats.genderTitle": { group: "staff", default: "สัดส่วนชาย / หญิง", where: "หัวข้อสัดส่วนเพศของบุคลากร", max: 40 },
  "staffStats.male": { group: "staff", default: "ชาย", where: "ป้ายเพศชายในสารสนเทศบุคลากร", max: 20 },
  "staffStats.female": { group: "staff", default: "หญิง", where: "ป้ายเพศหญิงในสารสนเทศบุคลากร", max: 20 },
  "staffStats.byPosition": { group: "staff", default: "แยกตามตำแหน่งและวิทยฐานะ", where: "หัวข้อกราฟแท่งแยกตามตำแหน่งบุคลากร", max: 50 },
  "staffStats.seeDirectory": { group: "staff", default: "ดูทำเนียบบุคลากรทั้งหมด", where: "ลิงก์เปิดหน้าทำเนียบบุคลากร", max: 40 },
  "staffStats.spotlightNew": { group: "staff", default: "ยินดีต้อนรับบุคลากรใหม่", where: "ป้ายแนะนำบุคลากรที่เพิ่มใหม่ภายใน 30 วัน", max: 40 },
  "staffStats.spotlightRandom": { group: "staff", default: "แนะนำบุคลากร", where: "ป้ายสุ่มแนะนำบุคลากรบนหน้าแรก", max: 40 },
  "staffStats.shuffle": { group: "staff", default: "สุ่มแนะนำคนถัดไป", where: "ปุ่มสุ่มเปลี่ยนบุคลากรที่แนะนำ", max: 40 },
  // บริการ E-Service
  "eServices.title": { group: "eServices", default: "บริการออนไลน์ (E-Service)", where: "หัวข้อส่วนไอคอนบริการ E-Service บนหน้าแรกและป๊อปอัป", max: 60, icon: "modules" },
  "eServices.button": { group: "eServices", default: "E-Service", where: "ข้อความบนปุ่มลอยเปิดเมนูป๊อปอัปมุมขวาล่าง", max: 30 },
  "eServices.searchPlaceholder": { group: "eServices", default: "ค้นหาบริการ E-Service…", where: "ช่องค้นหาในป๊อปอัป E-Service", max: 60 },
  "eServices.allCategories": { group: "eServices", default: "ทั้งหมด", where: "แท็บแสดงบริการ E-Service ทุกหมวด", max: 20 },
  "eServices.authBadge": { group: "eServices", default: "ต้องเข้าสู่ระบบ", where: "คำอธิบายไอคอนแม่กุญแจสำหรับบริการที่ต้องล็อกอิน", max: 30 },
  "eServices.empty": { group: "eServices", default: "ไม่พบบริการที่ค้นหา", where: "ข้อความเมื่อค้นหา E-Service แล้วไม่พบ", max: 60 },
  "eServices.close": { group: "eServices", default: "ปิดหน้าต่าง", where: "ปุ่มปิดป๊อปอัป E-Service", max: 30 },
  "eServices.openAll": { group: "eServices", default: "เปิดดูบริการทั้งหมด ({count})", where: "ปุ่มเปิดกางไอคอน E-Service บนหน้าแรกแบบพับเก็บ ({count})", max: 40 },
  "eServices.collapse": { group: "eServices", default: "พับเก็บ", where: "ปุ่มพับเก็บไอคอน E-Service บนหน้าแรก", max: 30 },
  // แถบความคืบหน้าการอ่าน & โหมดไว้ทุกข์
  "common.backToTop": { group: "common", default: "กลับขึ้นด้านบน", where: "ป้ายปุ่มวงกลมกลับขึ้นด้านบนสุด", max: 40 },
  "common.mourningRibbon": { group: "common", default: "ริบบิ้นไว้อาลัย", where: "คำอธิบายช่วยอ่านของริบบิ้นสีดำมุมซ้ายบน", max: 40 },
  // ป๊อปอัปแนะนำตอนเปิดหน้าเว็บ
  "popup.close": { group: "common", default: "ปิดป๊อปอัป", where: "ปุ่มปิดป๊อปอัปแนะนำหน้าเว็บ", max: 30 },
  "popup.hideToday": { group: "common", default: "ไม่ต้องแสดงอีกวันนี้", where: "ปุ่มซ่อนป๊อปอัปตลอดวันนี้", max: 40 },
  "popup.districtBadge": { group: "common", default: "ประกาศจากเขตพื้นที่", where: "ป้ายบนป๊อปอัปที่ส่งมาจากเขตพื้นที่", max: 40 },
  "popup.openLink": { group: "common", default: "ดูรายละเอียด", where: "ข้อความเริ่มต้นบนปุ่มลิงก์ของป๊อปอัป", max: 40 },
  "popup.prev": { group: "common", default: "รายการก่อนหน้า", where: "ปุ่มเลื่อนสไลด์ป๊อปอัปย้อนกลับ", max: 30 },
  "popup.next": { group: "common", default: "รายการถัดไป", where: "ปุ่มเลื่อนสไลด์ป๊อปอัปถัดไป", max: 30 },
  // ถาม-ตอบ (Q&A / FAQ)
  "faq.title": { group: "faq", default: "ถาม-ตอบ (Q&A)", where: "หัวข้อหน้าและส่วนถาม-ตอบ (FAQ)", max: 60, icon: "chat" },
  "faq.searchPlaceholder": { group: "faq", default: "ค้นหาคำถามหรือคำตอบ…", where: "ช่องค้นหาในหน้าถาม-ตอบ", max: 60 },
  "faq.allCategories": { group: "faq", default: "ทั้งหมด", where: "ปุ่มกรองหมวดหมู่ทั้งหมดในหน้าถาม-ตอบ", max: 20 },
  "faq.empty": { group: "faq", default: "ยังไม่มีคำถามที่พบบ่อยในขณะนี้", where: "ข้อความเมื่อยังไม่มี FAQ", max: 80 },
  "faq.noResult": { group: "faq", default: "ไม่พบคำถามที่ตรงกับคำค้นหา", where: "ข้อความเมื่อค้นหา FAQ ไม่พบ", max: 80 },
  "faq.districtBadge": { group: "faq", default: "จากเขตพื้นที่", where: "ป้ายบนคำถามที่แชร์มาจากเขตพื้นที่", max: 30 },
  "faq.pinnedBadge": { group: "faq", default: "คำถามยอดนิยม", where: "ป้ายบนคำถามที่ปักหมุด", max: 30 },
  "faq.askButton": { group: "faq", default: "ส่งคำถามถึงเรา", where: "ปุ่มเปิดกล่องส่งคำถามใหม่", max: 40 },
  "faq.askTitle": { group: "faq", default: "ส่งคำถามถึง{school}", where: "หัวข้อกล่องส่งคำถามใหม่", max: 80 },
  "faq.askHint": { group: "faq", default: "คำถามของคุณจะได้รับการตรวจสอบและตอบกลับโดยเจ้าหน้าที่ก่อนแสดงบนหน้าเว็บ (ไม่ต้องกรอกข้อมูลส่วนตัวที่เป็นความลับ)", where: "คำอธิบายในกล่องส่งคำถาม", max: 200 },
  "faq.namePlaceholder": { group: "faq", default: "ชื่อผู้ถาม (ไม่บังคับ)", where: "ช่องชื่อผู้ถามในกล่องส่งคำถาม", max: 60 },
  "faq.questionPlaceholder": { group: "faq", default: "พิมพ์คำถามที่ต้องการสอบถาม…", where: "ช่องพิมพ์คำถามในกล่องส่งคำถาม", max: 80 },
  "faq.submitButton": { group: "faq", default: "ส่งคำถาม", where: "ปุ่มยืนยันส่งคำถาม", max: 30 },
  "faq.submitting": { group: "faq", default: "กำลังส่ง…", where: "ข้อความขณะกำลังส่งคำถาม", max: 30 },
  "faq.submittedOk": { group: "faq", default: "ส่งคำถามเรียบร้อยแล้ว! เจ้าหน้าที่จะตรวจสอบและตอบกลับโดยเร็วที่สุด", where: "ข้อความยืนยันหลังส่งคำถามสำเร็จ", max: 140 },
  "faq.seeAll": { group: "faq", default: "ดูคำถาม-คำตอบทั้งหมด", where: "ลิงก์เปิดหน้าถาม-ตอบทั้งหมดจากหน้าแรก", max: 50 },
  // ฝ่ายบริหารวิชาการ
  "academic.title": { group: "academic", default: "ฝ่ายบริหารวิชาการ", where: "หัวหน้าฝ่ายบริหารวิชาการ + ชื่อแท็บ", max: 60, icon: "library" },
  "academic.programsTitle": { group: "academic", default: "หลักสูตรและแผนการเรียนที่เปิดสอน", where: "หัวข้อส่วนหลักสูตรในหน้าวิชาการ", max: 80 },
  "academic.subjectsTitle": { group: "academic", default: "โครงสร้างรายวิชา", where: "หัวข้อส่วนรายวิชาในหน้าวิชาการ", max: 60 },
  "academic.timetableTitle": { group: "academic", default: "ตารางเรียนรายห้อง", where: "หัวข้อส่วนตารางเรียนในหน้าวิชาการ", max: 60 },
  "academic.pickYear": { group: "academic", default: "ปีการศึกษา", where: "ป้ายเมนูเลือกปีการศึกษาในหน้าตารางเรียนสาธารณะ", max: 40 },
  "academic.pickTerm": { group: "academic", default: "ภาคเรียน", where: "ป้ายเมนูเลือกภาคเรียนในหน้าตารางเรียนสาธารณะ", max: 40 },
  "academic.pickClassroom": { group: "academic", default: "เลือกห้องเรียน", where: "ป้ายเมนูเลือกห้องเรียนในหน้าตารางเรียนสาธารณะ", max: 40 },
  "academic.allGrades": { group: "academic", default: "ทุกระดับชั้น", where: "ตัวเลือกกรองทุกระดับชั้นในโครงสร้างรายวิชา", max: 30 },
  "academic.empty": { group: "academic", default: "ยังไม่มีข้อมูลหลักสูตรหรือตารางเรียนที่เผยแพร่", where: "ข้อความเมื่อยังไม่มีข้อมูลวิชาการ", max: 100 },
  "academic.timetableEmpty": { group: "academic", default: "ยังไม่ได้จัดตารางเรียนสำหรับห้องนี้", where: "ข้อความเมื่อห้องเรียนที่เลือกยังไม่มีตารางเรียน", max: 100 },
} satisfies Record<string, Entry>;

export type LabelKey = keyof typeof LABELS;
export const LABEL_KEYS = Object.keys(LABELS) as LabelKey[];

/** Stored overrides: { "home.news.title": "ข่าวจากโรงเรียน", "home.news.title@icon": "megaphone" } */
export type LabelOverrides = Partial<Record<string, string>>;

/** Key holding the colour applied to every heading that has no colour of its own. */
export const ALL_HEADINGS_COLOR = "*@color";
const HEX = /^#[0-9a-fA-F]{6}$/;

/** Ready-made heading colours: dark enough to read on a white page (lightened automatically in dark mode). */
export const HEADING_PALETTE = [
  { color: "#18181b", name: "ดำ" },
  { color: "#52525b", name: "เทาเข้ม" },
  { color: "#1d4ed8", name: "น้ำเงิน" },
  { color: "#0369a1", name: "ฟ้า" },
  { color: "#0f766e", name: "เขียวหัวเป็ด" },
  { color: "#15803d", name: "เขียว" },
  { color: "#a16207", name: "ทอง" },
  { color: "#c2410c", name: "ส้ม" },
  { color: "#b91c1c", name: "แดง" },
  { color: "#be185d", name: "ชมพู" },
  { color: "#7e22ce", name: "ม่วง" },
  { color: "#92400e", name: "น้ำตาล" },
] as const;

export const HEADING_STYLES = ["icon", "image", "banner"] as const;
export type HeadingStyle = (typeof HEADING_STYLES)[number];
export const HEADING_DESC_MAX = 300;
const IMAGE_KEY = /^labels\/icons\/[0-9a-f-]{36}\.(?:png|webp)$/;
const BANNER_KEY = /^labels\/banners\/[0-9a-f-]{36}\.(?:png|webp)$/;

export function isHexColor(v: string) {
  return HEX.test(v);
}

export function isHeadingKey(k: string): k is LabelKey {
  return isLabelKey(k) && "icon" in LABELS[k];
}

export function isLabelKey(k: string): k is LabelKey {
  return k in LABELS;
}

/** Keep only known keys, trimmed and within length; icons must exist in the icon registry. */
export function normalizeLabels(v: unknown, isIcon: (s: string) => boolean): LabelOverrides {
  const out: LabelOverrides = {};
  if (!v || typeof v !== "object") return out;
  for (const [k, raw] of Object.entries(v as Record<string, unknown>)) {
    if (typeof raw !== "string") continue;
    const at = k.indexOf("@");
    const base = at === -1 ? k : k.slice(0, at);
    const prop = at === -1 ? "" : k.slice(at + 1);

    if (prop === "desc") {
      // intro text keeps line breaks (max 3 blank-free lines)
      const text = raw
        .replace(/\r/g, "")
        .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "")
        .split("\n")
        .map((l) => l.replace(/\s+/g, " ").trim())
        .filter(Boolean)
        .slice(0, 3)
        .join("\n")
        .slice(0, HEADING_DESC_MAX);
      if (text && isHeadingKey(base)) out[k] = text;
      continue;
    }

    const value = raw.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim();
    if (!value) continue;
    if (k === ALL_HEADINGS_COLOR) {
      if (HEX.test(value)) out[k] = value.toLowerCase();
    } else if (!prop) {
      if (isLabelKey(k)) out[k] = value.slice(0, LABELS[k].max ?? 120);
    } else if (!isHeadingKey(base)) {
      continue;
    } else if (prop === "color") {
      if (HEX.test(value)) out[k] = value.toLowerCase();
    } else if (prop === "icon") {
      if (isIcon(value)) out[k] = value;
    } else if (prop === "style") {
      if ((HEADING_STYLES as readonly string[]).includes(value) && value !== "icon") out[k] = value;
    } else if (prop === "image") {
      if (IMAGE_KEY.test(value)) out[k] = value;
    } else if (prop === "banner") {
      if (BANNER_KEY.test(value)) out[k] = value;
    }
  }
  return out;
}

/** Storage keys of every heading picture/banner in a set of overrides. */
export function labelMediaKeys(overrides: LabelOverrides): string[] {
  return Object.entries(overrides)
    .filter(([k, v]) => v && (k.endsWith("@image") || k.endsWith("@banner")))
    .map(([, v]) => v as string);
}

/** Fill {name} placeholders; unknown ones stay as typed so they can be filled later. */
export function fillLabel(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** Resolve a label for one school (override > default), filling {school} and any given values. */
export function resolveLabel(overrides: LabelOverrides, key: LabelKey, schoolName: string, vars?: Record<string, string | number>): string {
  const text = (overrides[key] ?? LABELS[key].default).replaceAll("{school}", schoolName);
  return vars ? fillLabel(text, vars) : text;
}

export function resolveLabelIcon(overrides: LabelOverrides, key: LabelKey): IconName | null {
  const entry = LABELS[key] as Entry;
  return (overrides[`${key}@icon`] as IconName | undefined) ?? entry.icon ?? null;
}

/** Heading text colour: the heading's own > the "all headings" colour > null (theme default). */
export function resolveLabelColor(overrides: LabelOverrides, key: LabelKey): string | null {
  return overrides[`${key}@color`] ?? overrides[ALL_HEADINGS_COLOR] ?? null;
}

export type HeadingLook = {
  style: HeadingStyle;
  /** storage keys (resolve to URLs with mediaUrl) */
  image: string | null;
  banner: string | null;
  desc: string | null;
};

/** How a main heading is drawn. Falls back to the icon when the chosen picture is missing. */
export function resolveHeadingLook(overrides: LabelOverrides, key: LabelKey): HeadingLook {
  const image = overrides[`${key}@image`] ?? null;
  const banner = overrides[`${key}@banner`] ?? null;
  const wanted = (overrides[`${key}@style`] as HeadingStyle | undefined) ?? "icon";
  const style: HeadingStyle = wanted === "image" && image ? "image" : wanted === "banner" && banner ? "banner" : "icon";
  return { style, image, banner, desc: overrides[`${key}@desc`] ?? null };
}
