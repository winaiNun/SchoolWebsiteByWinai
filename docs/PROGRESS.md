# สถานะงานล่าสุด (Handoff Log สำหรับสลับโมเดล Gemini ↔ Claude)

> อัปเดตไฟล์นี้ทุกครั้งก่อนสลับโมเดลหรือจบช่วงงาน เพื่อให้โมเดลถัดไปเข้าใจบริบททันที

## บริบทสำคัญของโปรเจกต์
- กฎบังคับของโปรเจกต์: [CLAUDE.md](../CLAUDE.md) และ [AGENTS.md](../AGENTS.md)
- แผนหลักของระบบ: [docs/PLAN.md](./PLAN.md)
- แผนขยายระบบ (คลังสื่อ, Billing/Entitlements, Multi-Site, District, Academic/ปพ., LMS, และ **§7 พิมพ์เขียว ThaID + บุคลากร 2 ชั้น + Dynamic Custom Fields**): [docs/ARCHITECTURE-EXPANSION.md](./ARCHITECTURE-EXPANSION.md)

## สิ่งที่ทำล่าสุด (7 ธ.ค. 2569)
- **PostgreSQL 61 migrations ครบ** (ปิดบริการ Next.js + Docker หลังจบงาน — เปิดใหม่ด้วย `docker compose up -d` และ `npm run dev`)
- **ระบบบล็อกตกแต่งหน้าเว็บ 3 ระดับ (`ContentBlock` + `CentralContentBlock`)**: 4 ประเภท (`IMAGE_LINKS`, `PROMO_BUTTONS`, `ANIMATED_TEXT`, `YOUTUBE_GRID`), แชร์จากส่วนกลาง (`/admin/blocks`) → เขตพื้นที่ (`shareWithChildren`) → โรงเรียน (`/manage/blocks`), แก้ปัญหาสระ/วรรณยุกต์ไทยโดนตัดใน `background-clip: text`
- **เชื่อมโยงข้อมูลข้ามระดับ 3 ชั้น (Platform ↔ District ↔ School) ครบทุกโมดูลหลัก**:
  - **สไลด์โชว์ 3 ระดับ** (`/admin/slideshows` + District `shareWithChildren` + ปรับฟอนต์พาดหัวรายสไลด์ `titleFont` 7 ฟอนต์ไทยพร้อม Live Preview)
  - **E-Service 3 ระดับ** (+ Pagination & ค้นหาใน `/manage/e-services` + แท็บดึงจากเขตพื้นที่)
  - **คลังสื่อ & คำสั่งโรงเรียน 3 ระดับ** (District `shareWithChildren` + ดึงใช้งานในคลิกเดียว)
  - **ข่าวสาร 3 ระดับแบบ Zero-Copy** (`CentralPost` + `SchoolCentralPostPick` + `SchoolDistrictPostPick`, `/admin/news`, `/central-news/[postId]` + `/go` redirect)
- **อัปเกรดแบนเนอร์หัวเว็บ (`SiteHero`) + ธีมไล่สี 2 โทน + ฟอนต์ไทย**:
  - 4 สไตล์แบนเนอร์ (`classic`, `glass-card`, `glass-tint`, `clean-white`) + ปรับความโปร่งฟิล์มสี 5 ระดับ (`0%–85%`), 4 การจัดวาง, วางได้ทุกหน้าสาธารณะ, เอฟเฟกต์เมาส์ Canvas 2D 5 แบบ (`HeroFxCanvas`)
  - ธีมไล่สี 2 โทน (`secondaryColor` + 8 พรีเซต) + เพิ่ม 4 ฟอนต์ Google ภาษาไทย (`Anuphan`, `Mitr`, `Mali`, `Sriracha`) + แก้ `public/sw.js` (synchronous `res.clone()` + ปิด static cache บน `localhost`)
- **สถิติผู้เข้าชมท้ายเว็บ (`SiteDailyVisit`)**: Daily rollup 1 แถว/วัน/เว็บ (RLS), PDPA-safe beacon `POST /[schoolCode]/visit`, 4 สไตล์ × 3 ตำแหน่ง + ตั้งวันเริ่มนับ/ยอดยกมา
- **4 ระบบใหม่ล่าสุด**:
  1. **แถบความคืบหน้าการอ่าน (`ScrollProgress`)**: 5 สไตล์ + ปุ่มวงกลมบอก % กลับขึ้นบนสุด
  2. **ธีมไว้ทุกข์และริบบิ้นดำมุมซ้ายบน (`MourningOverlay`)**: 4 ระดับ + **ริบบิ้น SVG 4 แบบพร้อมตัวอย่างจำลองในหลังบ้าน** (`badge-sash`, `classic-sash`, `minimal-bow`, `folded-sash`) + กำหนดวันเปิด–ปิดอัตโนมัติ (เวลาไทย) + เขตพื้นที่สั่งเปิดลงโรงเรียนในสังกัดได้
  3. **ป๊อปอัปแนะนำตอนเปิดหน้าเว็บ (`SchoolPopup`)**: `/manage/popups` รองรับภาพ, วิดีโอสั้น MP4/WebM, YouTube/Shorts (Lite Embed), 5 สัดส่วน (`4:5`, `1:1`, `16:9`, `9:16`, `auto`), ตั้งความถี่ + วันเปิด–ปิด + แชร์จากเขตพื้นที่
  4. **ระบบถาม-ตอบ Q&A / FAQ (`SchoolFaq`)**: `/[schoolCode]/faq` + Section หน้าแรก + `/manage/faq`, กล่องส่งคำถามแบบแอดมินอนุมัติก่อนเผยแพร่ (Honeypot + Rate-limit + PDPA) + เขตพื้นที่แชร์ FAQ มาตรฐานให้โรงเรียนในสังกัดได้
- **บันทึกพิมพ์เขียวอนาคตลง `docs/ARCHITECTURE-EXPANSION.md` (§7) และเพิ่มกฎเตือนใน `CLAUDE.md`**: ThaID (DOPA OIDC + PDPA Hash), ระบบบุคลากร 2 ชั้น (เขต Master ↔ โรงเรียน Display & Change Request), Bottom-Up Merge, และ Dynamic Custom Fields ตอบ สพฐ.

## งานที่ดำเนินการแล้วและงานถัดไป
- [x] **เฟส 1–5**: แพ็กเกจ/สิทธิ์, คลังสื่อ, Multi-Site, Topic Hub, Slideshow, District Network 3 ระดับครบชุด (ข่าว/สไลด์/บล็อก/สื่อ/คำสั่ง/E-Service/ป๊อปอัป/FAQ/ธีมไว้ทุกข์)
- [x] **UX & ดีไซน์เว็บ**: Hero 4 สไตล์ + FX, ธีมไล่สี 2 โทน, 9 ฟอนต์ไทย, สถิติผู้เข้าชม, Scroll Progress, ธีมไว้ทุกข์ + ริบบิ้น 4 แบบ, ป๊อปอัปต้อนรับ, ระบบถาม-ตอบ Q&A
- [ ] **เฟส 5.5 (ต่อยอดเขตพื้นที่)**: UI เลือกเขตฯ สังกัดใน `/admin/schools/[schoolId]`, ระบบบุคลากร 2 ชั้น + Excel Bulk Import + ทำเนียบบุคลากรรวมระดับเขต (อ้างอิง `docs/ARCHITECTURE-EXPANSION.md §7.2–7.4`)
- [ ] **เฟส 6**: ระบบเช็คชื่อนักเรียน + งานทะเบียน/วัดผล + ออก ปพ.1/ปพ.6/ปพ.7 (PDF + Audit Log) + หน้า Audit Log รายโรงเรียน
- [ ] **เฟส 7**: โมดูล LMS (`src/core/lms/`) + ThaID OIDC (`§7.1`) + Production Deployment (Docker/CI/Health Check/Auto-Backup)

## ผลการตรวจล่าสุด
- `npm run check` ผ่านทั้งหมด: `typecheck` ✓ · `eslint` (0 errors) ✓ · `labels:check` (276/276) ✓ · `rls:check-tables` (45 tenant / 20 platform) ✓ · `db:rls-check` (4/4 PASS) ✓

## วิธีเปิดโปรเจกต์กลับมาทำงานรอบหน้า
1. เปิดฐานข้อมูล + SeaweedFS: `docker compose up -d`
2. เปิดเว็บพัฒนา: `npm run dev` (เข้าใช้งานที่ `http://localhost:3000`, โรงเรียนตัวอย่าง `/1000000001`, เขตพื้นที่ตัวอย่าง `/sao-demo1`, แอดมินกลาง `/admin`)
