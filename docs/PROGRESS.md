# สถานะงานล่าสุด (Handoff Log สำหรับสลับโมเดล Gemini ↔ Claude)

> อัปเดตไฟล์นี้ทุกครั้งก่อนสลับโมเดลหรือจบช่วงงาน เพื่อให้โมเดลถัดไปเข้าใจบริบททันที

## บริบทสำคัญของโปรเจกต์
- กฎบังคับของโปรเจกต์: [CLAUDE.md](../CLAUDE.md) และ [AGENTS.md](../AGENTS.md)
- แผนหลักของระบบ: [docs/PLAN.md](./PLAN.md)
- แผนขยายระบบ (คลังสื่อ, Billing/Entitlements, Multi-Site, LMS): [docs/ARCHITECTURE-EXPANSION.md](./ARCHITECTURE-EXPANSION.md)

## สิ่งที่ทำล่าสุด (6 ธ.ค. 2569)
- รันสภาพแวดล้อมพัฒนาเรียบร้อย: Next.js (`http://localhost:3000`), PostgreSQL (`localhost:5433`, 31 migrations ครบ), SeaweedFS (`localhost:8333`)
- สร้างและแทรก **ภาพปกแบนเนอร์หัวเว็บ** แนวโรงเรียนแห่งเทคโนโลยีให้โรงเรียนตัวอย่าง (`1000000001`) และเปิด section `hero` ใน `page_sections.home`
- สร้างและแทรกสื่อครบทั้ง 4 สไลด์ในสไลด์โชว์หน้าแรกของโรงเรียนตัวอย่าง:
  1. กีฬาสีประจำปี 2569 (ภาพนิ่ง WebP)
  2. เปิดรับสมัครนักเรียน ปีการศึกษา 2570 (Animated WebP 60 เฟรม วนลูป)
  3. บรรยากาศวันเด็กแห่งชาติ (ภาพปก WebP + วิดีโอ HD 8 วินาที MP4)
  4. ข่าวสารจาก สพฐ. (ภาพนิ่ง WebP)
- จัดทำเอกสารสถาปัตยกรรมขยายแพลตฟอร์ม [docs/ARCHITECTURE-EXPANSION.md](./ARCHITECTURE-EXPANSION.md) และเชื่อม `AGENTS.md` → `CLAUDE.md` เพื่อให้ทุกโมเดลใช้กฎเดียวกัน

## งานที่ดำเนินการแล้วและงานถัดไป
- [x] **เฟส 1**: สร้างแกนแพ็กเกจและสิทธิ์ (`Plan`, `SchoolSubscription`, `SchoolEntitlement`, `src/core/entitlements/`) + หน้า `/admin/plans` และส่วนเปิดสิทธิ์ใน `/admin/schools/[schoolId]`
- [x] **เฟส 2**: สร้างระบบคลังสื่อส่วนกลาง (`CentralMediaCollection`, `CentralMediaItem`) + หน้า `/admin/media-library` (พร้อมอัปโหลดภาพปก `centralMediaCover` บน `/platform-media/medialib/...`)
- [x] **เฟส 3**: สร้างระบบคลังสื่อฝั่งโรงเรียน (`SchoolMediaItem`, `SchoolCentralMediaPick` + RLS) + โมดูล `mediaLibrary` + หน้า `/[schoolCode]/manage/media-library` และหน้าสาธารณะ `/[schoolCode]/resources` (ลงทะเบียน `labels` ครบ 174 keys)
- [x] **เฟส 4**: ขยาย Multi-Site (`SiteType`: `SCHOOL | EDUCATION_AREA | ORGANIZATION | PERSONAL` + `slug` รองรับทั้ง `/1000000001` และ `/<slug>` พร้อม module preset ตามประเภทเว็บ)
- [ ] **เฟส 5**: สร้างโมดูล LMS (`src/core/lms/`) ต่อยอดจาก `Student`, `Staff`, `Classroom`, `AcademicYear` และเชื่อมคลังสื่อ

## ผลการตรวจล่าสุด
- `npm run check` ผ่านทั้งหมด: `typecheck` ✓ · `eslint` ✓ · `labels:check` (174/174) ✓ · `rls:check-tables` (33 tenant / 14 platform) ✓ · `db:rls-check` (4/4 PASS) ✓

## ข้อควรจำก่อน Commit
- รัน `npm run check` (`typecheck` + `lint` + `labels:check` + `rls:check-tables` + `db:rls-check`)
