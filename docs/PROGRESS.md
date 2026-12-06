# สถานะงานล่าสุด (Handoff Log สำหรับสลับโมเดล Gemini ↔ Claude)

> อัปเดตไฟล์นี้ทุกครั้งก่อนสลับโมเดลหรือจบช่วงงาน เพื่อให้โมเดลถัดไปเข้าใจบริบททันที

## บริบทสำคัญของโปรเจกต์
- กฎบังคับของโปรเจกต์: [CLAUDE.md](../CLAUDE.md) และ [AGENTS.md](../AGENTS.md)
- แผนหลักของระบบ: [docs/PLAN.md](./PLAN.md)
- แผนขยายระบบ (คลังสื่อ, Billing/Entitlements, Multi-Site, District, Academic/ปพ., LMS): [docs/ARCHITECTURE-EXPANSION.md](./ARCHITECTURE-EXPANSION.md)

## สิ่งที่ทำล่าสุด (6 ธ.ค. 2569)
- รันสภาพแวดล้อมพัฒนาเรียบร้อย: Next.js (`http://localhost:3000`), PostgreSQL (`localhost:5433`, 43 migrations ครบ), SeaweedFS (`localhost:8333`)
- **ศูนย์ข้อมูลและหลักฐาน (Topic Hub + Google Drive API)**: `/[schoolCode]/manage/hub`, `/[schoolCode]/hub/onesqa` (สมศ. 3 มาตรฐานครบ + ตัวชี้วัด), `/[schoolCode]/hub/downloads` (ไร้กระดาษ/Paperless เชื่อม Google Drive เจาะโฟลเดอร์ย่อย + ค้นหา + เรียงธรรมชาติภาษาไทย)
- **อัปเกรดระบบสไลด์ (Slideshow 6 Effects + Mobile Overlay + Smart Gradient)**:
  - 6 เอฟเฟกต์ GPU (`slide`, `fade`, `kenburns`, `curtain`, `depth`, `blur`), 5 ตำแหน่งข้อความ/ปุ่ม (ตั้งทั้งชุด + override รายสไลด์), ความเข้มเงา 4 ระดับแบบ Smart Gradient ทแยงตามมุมข้อความ, ความเร็วรายชุดรวมโหมดกดเอง (`0` วิ), Progress Bar, Staggered Entrance, โหมดมือถือซ้อนบนภาพ (`min-h-[250px]`), Live Preview ในหลังบ้าน
- **ต้นแบบเว็บเขตพื้นที่การศึกษา (District Network & News Syndication)**:
  - Migration `20261206192300_district_hierarchy_news`: เพิ่ม `schools.parent_site_id` และ `posts.district_share_status` (`NONE | PENDING | APPROVED | REJECTED`)
  - สร้างเว็บเขตพื้นที่ตัวอย่าง `/sao-demo1` (`สพป.ตัวอย่าง เขต 1`) ผูกโรงเรียน `1000000001` เข้าสังกัด
  - หลังบ้านเขตฯ แยกหน้าตา/เมนูตาม `siteType` (ซ่อนเมนูนักเรียน/DMC, โชว์เมนู `โรงเรียนในสังกัด` และ `ข่าวจากโรงเรียน` พร้อมคิวอนุมัติ)
  - ฝั่งโรงเรียนมีช่องติ๊ก *"ส่งข่าวนี้ขึ้นเว็บไซต์เขตพื้นที่"* ในหน้าเขียน/แก้ไขข่าว และหน้าเว็บเขตฯ แสดงข่าวจากโรงเรียนในสังกัด + ทำเนียบโรงเรียน (`/sao-demo1`, `/sao-demo1/schools`, `/sao-demo1/school-news`)
- **หน้าแกนหลักโฆษณาและสมัครใช้งาน (`/` — `EduNexus`)**: Landing Page พร้อม Fixed-Background Parallax + ภาพประกอบ 3 ภาพ (`public/landing/`) + เครือข่ายวงกลมตามเมาส์ + ฟอร์ม Register
- **ระบบค้นหาคำสั่งโรงเรียน (`orders`) + มอบหมายสิทธิ์ครู (`delegatedModules`) + ผูกบัญชีบุคลากร**:
  - ตาราง `school_orders` (RLS `app_tenant_allowed(school_id)`), รองรับเลขไทยทั้งระดับโรงเรียนและรายคำสั่ง, เลือกวางลิงก์ Google Drive หรืออัปโหลด PDF (เปิดแท็บใหม่เต็มไฟล์เหมือนกัน), ค้นหาเลขไทย/อารบิก + กรองปี พ.ศ./กลุ่มงาน + Responsive การ์ดบนมือถือ (`/[schoolCode]/orders` & `/[schoolCode]/manage/orders`)
  - มอบหมายสิทธิ์จัดการคำสั่งให้ครู (`Membership.delegatedModules`), แสดงสถานะ *"ผูกบัญชีแล้ว / ยังไม่มีบัญชี"*, และเลือกผูกบุคลากรในทำเนียบตอนสร้างบัญชีที่ `/[schoolCode]/manage/users`
- **สารสนเทศบุคลากรปัจจุบัน (`StaffStatsSection`) + Safe Staff Offboarding & Smart Delete Guard**:
  - เซกชันหน้าแรก `staffStats` (Bento การ์ดสรุปยอดรวม ชาย/หญิง แยกตามตำแหน่ง/วิทยฐานะ นับเฉพาะ `ACTIVE`)
  - เปลี่ยนสถานะบุคลากรเป็น `INACTIVE` → ตัดสิทธิ์ล็อกอิน (`membership` + `session`) อัตโนมัติโดยเก็บประวัติไว้ครบ + **Smart Delete Guard** ป้องกันการลบถาวรบุคลากรที่ผูกบัญชีแล้ว

## งานที่ดำเนินการแล้วและงานถัดไป
- [x] **เฟส 1**: แพ็กเกจและสิทธิ์ (`Plan`, `SchoolSubscription`, `SchoolEntitlement`) + `/admin/plans`
- [x] **เฟส 2**: คลังสื่อส่วนกลาง (`CentralMediaCollection`, `CentralMediaItem`) + `/admin/media-library`
- [x] **เฟส 3**: คลังสื่อฝั่งโรงเรียน (`SchoolMediaItem`, `SchoolCentralMediaPick` + RLS) + `/[schoolCode]/resources` (DataTable, views/likes, approval, pinning, ticker)
- [x] **เฟส 4**: Multi-Site (`SiteType`: `SCHOOL | EDUCATION_AREA | ORGANIZATION | PERSONAL` + `slug`) + Topic Hub (Google Drive) + Slideshow 6 Effects
- [x] **เฟส 5 (ระยะแรก)**: เว็บเขตพื้นที่ (`/sao-demo1`) + ผูกโรงเรียนเข้าเขตฯ (`parentSiteId`) + เชื่อมข่าวโรงเรียน → เขตฯ (พร้อมอนุมัติ) + หน้าทำเนียบโรงเรียน
- [ ] **เฟส 5 (ต่อยอด)**: กระจายประกาศเขตฯ → โรงเรียน (District Broadcast), UI เลือกเขตฯ สังกัดใน `/admin/schools/[schoolId]`, แดชบอร์ดสถิติเขตฯ
- [ ] **เฟส 6**: ระบบเช็คชื่อนักเรียน + งานทะเบียน/วัดผล + ออก ปพ.1/ปพ.6/ปพ.7 (PDF + Audit Log)
- [ ] **เฟส 7**: โมดูล LMS (`src/core/lms/`) + เชื่อมคลังสื่อ + ระบบสมัครใช้งานจริง (Self-service Registration Inquiry)

## ผลการตรวจล่าสุด
- `npm run check` ผ่านทั้งหมด: `typecheck` ✓ · `eslint` ✓ · `labels:check` (206/206) ✓ · `rls:check-tables` (37 tenant / 15 platform) ✓ · `db:rls-check` (4/4 PASS) ✓

## ข้อควรจำก่อน Commit
- รัน `npm run check` (`typecheck` + `lint` + `labels:check` + `rls:check-tables` + `db:rls-check`)
