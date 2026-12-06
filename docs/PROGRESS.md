# สถานะงานล่าสุด (Handoff Log สำหรับสลับโมเดล Gemini ↔ Claude)

> อัปเดตไฟล์นี้ทุกครั้งก่อนสลับโมเดลหรือจบช่วงงาน เพื่อให้โมเดลถัดไปเข้าใจบริบททันที

## บริบทสำคัญของโปรเจกต์
- กฎบังคับของโปรเจกต์: [CLAUDE.md](../CLAUDE.md) และ [AGENTS.md](../AGENTS.md)
- แผนหลักของระบบ: [docs/PLAN.md](./PLAN.md)
- แผนขยายระบบ (คลังสื่อ, Billing/Entitlements, Multi-Site, District, Academic/ปพ., LMS): [docs/ARCHITECTURE-EXPANSION.md](./ARCHITECTURE-EXPANSION.md)

## สิ่งที่ทำล่าสุด (6 ธ.ค. 2569)
- **PostgreSQL 50 migrations ครบ** (ปิดบริการ Next.js + Docker หลังจบงาน — เปิดใหม่ด้วย `docker compose up -d` และ `npm run dev`)
- **ศูนย์ข้อมูลและหลักฐาน (Topic Hub + Google Drive API)**: `/[schoolCode]/manage/hub`, `/[schoolCode]/hub/onesqa` (สมศ. 3 มาตรฐาน + ตัวชี้วัด), `/[schoolCode]/hub/downloads` (ไร้กระดาษ/Paperless เชื่อม Google Drive เจาะโฟลเดอร์ย่อย + ค้นหา + เรียงธรรมชาติภาษาไทย)
- **อัปเกรดระบบสไลด์ (Slideshow 6 Effects + Mobile Overlay + Smart Gradient)**: 6 เอฟเฟกต์ GPU (`slide`, `fade`, `kenburns`, `curtain`, `depth`, `blur`), 5 ตำแหน่งข้อความ/ปุ่ม, Smart Gradient ทแยงตามมุมข้อความ, โหมดมือถือซ้อนบนภาพ (`min-h-[250px]`), Live Preview ในหลังบ้าน
- **ต้นแบบเว็บเขตพื้นที่การศึกษา (District Network & News Syndication)**: `/sao-demo1` (`สพป.ตัวอย่าง เขต 1`), ผูกโรงเรียนผ่าน `schools.parent_site_id`, เชื่อมข่าวโรงเรียน → เขตพื้นที่ (`districtShareStatus`), หน้าทำเนียบโรงเรียน (`/schools`) + ข่าวโรงเรียนในสังกัด (`/school-news`)
- **หน้าแกนหลักโฆษณา (`/` — `EduNexus`)**: Fixed-Background Parallax + ภาพประกอบ 3 ภาพ (`public/landing/`) + เครือข่ายวงกลมตามเมาส์ + ฟอร์ม Register
- **ระบบค้นหาคำสั่งโรงเรียน (`orders`) + มอบหมายสิทธิ์ครู (`delegatedModules`) + ผูกบัญชีบุคลากร**: ตาราง `school_orders` (RLS), เลขไทยระดับโรงเรียนและรายคำสั่ง, ลิงก์ Google Drive หรืออัปโหลด PDF (เปิดแท็บใหม่เต็มไฟล์), ค้นหาเลขไทย/อารบิก + กรองปี พ.ศ./กลุ่มงาน, มอบหมายสิทธิ์ครู + เลือกผูกบุคลากรตอนสร้างบัญชีที่ `/manage/users`
- **สารสนเทศบุคลากร 3 คอลัมน์ + การ์ดแนะนำบุคลากร + Safe Offboarding & Smart Delete Guard**:
  - `StaffStatsSection` 3 คอลัมน์ + `StaffSpotlightCard` (วงกลมโปรไฟล์ `176px`, พื้นหลังไล่สีนุ่ม, เฟดสมูท, Smart Priority จับบุคลากรใหม่ < 30 วันขึ้นก่อน + สุ่มแนะนำอัตโนมัติ)
  - เปลี่ยนสถานะบุคลากรเป็น `INACTIVE` → ตัดสิทธิ์ล็อกอินอัตโนมัติโดยเก็บประวัติไว้ครบ + **Smart Delete Guard** ป้องกันการลบถาวรบุคลากรที่ผูกบัญชีแล้ว
- **ระบบไอคอน E-Service (2 ชั้น + 20 บริการตัวอย่าง)**:
  - ตาราง `central_e_services` (ส่วนกลาง `/admin/e-services`) + `school_e_services` (RLS `/[schoolCode]/manage/e-services`)
  - เลือกใช้ไอคอนในระบบ + สี หรืออัปโหลดภาพ 1:1, ลิงก์ภายใน/ภายนอก, แยกสิทธิ์ `PUBLIC` vs `AUTH_REQUIRED` (พาไปหน้าล็อกอินก่อน), มอบหมายสิทธิ์ให้ครูได้ (`delegatedModules`)
  - 4 สไตล์ไอคอน (`glass` Liquid Glass ค่าเริ่มต้น, `vivid`, `soft`, `outline`) + 2 โหมดหน้าแรก (`compact` แถวเดียวเต็มแถว + ปุ่ม 9 จุดเปิดทั้งหมด, `expanded` จัดกลางทุกแถว) + **ปุ่มลอยมุมขวาล่าง (`::: E-Service`)** เปิดป๊อปอัปค้นหาได้ทุกหน้า

## งานที่ดำเนินการแล้วและงานถัดไป
- [x] **เฟส 1–4**: แพ็กเกจ/สิทธิ์, คลังสื่อ 2 ชั้น, Multi-Site (`SiteType` + `slug`), Topic Hub (Google Drive), Slideshow 6 Effects
- [x] **เฟส 5 (ระยะแรก)**: เว็บเขตพื้นที่ (`/sao-demo1`) + เชื่อมข่าวโรงเรียน → เขตฯ + หน้าทำเนียบโรงเรียน
- [x] **โมดูลเสริมโรงเรียน**: ระบบคำสั่งโรงเรียน (`orders`), สารสนเทศ+แนะนำบุคลากร (`staffStats`), ระบบไอคอน E-Service 2 ชั้น (`eServices`), มอบหมายสิทธิ์ครู (`delegatedModules`), Safe Offboarding & Smart Delete Guard
- [ ] **เฟส 5 (ต่อยอด)**: กระจายประกาศเขตฯ → โรงเรียน (District Broadcast), UI เลือกเขตฯ สังกัดใน `/admin/schools/[schoolId]`
- [ ] **เฟส 6**: ระบบเช็คชื่อนักเรียน + งานทะเบียน/วัดผล + ออก ปพ.1/ปพ.6/ปพ.7 (PDF + Audit Log) + หน้า Audit Log รายโรงเรียน
- [ ] **เฟส 7**: โมดูล LMS (`src/core/lms/`) + ระบบ Backup & Export รายหน่วยงานก่อนขึ้น Production

## ผลการตรวจล่าสุด
- `npm run check` ผ่านทั้งหมด: `typecheck` ✓ · `eslint` ✓ · `labels:check` (247/247) ✓ · `rls:check-tables` (39 tenant / 16 platform) ✓ · `db:rls-check` (4/4 PASS) ✓

## วิธีเปิดโปรเจกต์กลับมาทำงานรอบหน้า
1. เปิดฐานข้อมูล + SeaweedFS: `docker compose up -d`
2. เปิดเว็บพัฒนา: `npm run dev` (เข้าใช้งานที่ `http://localhost:3000`, โรงเรียนตัวอย่าง `/1000000001`, เขตพื้นที่ตัวอย่าง `/sao-demo1`, แอดมินกลาง `/admin`)
