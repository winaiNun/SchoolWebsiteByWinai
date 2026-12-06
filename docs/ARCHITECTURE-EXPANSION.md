# สถาปัตยกรรมขยายแพลตฟอร์ม: คลังสื่อ, แพ็กเกจและสิทธิ์การใช้งาน, Multi-Site และ LMS

> เอกสารฉบับนี้ต่อยอดจาก [docs/PLAN.md](./PLAN.md) (§7.6, §8, §9, §14, §18) โดยยึดหลัก **ฐานข้อมูลเดียว (Single PostgreSQL + Prisma + RLS)** เพื่อให้อัปเดตง่ายและดูแลจากจุดเดียว
>
> **การตัดสินใจเรื่องการชำระเงิน**: ไม่ทำระบบ Payment Gateway และไม่ทำระบบรับชำระเงิน/อัปโหลดสลิปในเว็บ — เจ้าของแพลตฟอร์มติดต่อและประสานงานกับโรงเรียนโดยตรง (และใช้ระบบ **ประกาศ/แนะนำระบบ** ที่มีอยู่แล้วใน `/admin/announcements` ตาม PLAN §18.6 เพื่อนำเสนอฟีเจอร์/แพ็กเกจ) จากนั้นแอดมินใหญ่เป็นผู้กดเปิดสิทธิ์/กำหนดแพ็กเกจให้โรงเรียนใน `/admin` โดยตรง

---

## 1. สถาปัตยกรรมฐานข้อมูลเดียว: โรงเรียน / สพท. / องค์กร / เว็บส่วนตัว / LMS

### แนวคิดหลัก: Modular Monolith (โปรเจกต์เดียว + ฐานข้อมูลเดียว)
เว็บโรงเรียน, สำนักงานเขตพื้นที่การศึกษา (สพท.), องค์กร และเว็บส่วนตัว ใช้โครงสร้างพื้นฐานเหมือนกันกว่า 75% (ข่าว, หน้าเว็บ, แกลเลอรี, สไลด์โชว์, เมนู, ธีม, Labels, ไฟล์/S3, Auth, Custom Domain, RLS) จึง **ไม่ควรแยกโปรเจกต์**

| ประเภท Tenant (`siteType`) | ตัวอย่างการใช้งาน | โมดูลที่เปิดเป็นค่าเริ่มต้น (ผ่าน `SchoolModule`) |
|---|---|---|
| `SCHOOL` | โรงเรียน (ระบบหลักในปัจจุบัน) | ข่าว, แกลเลอรี, บุคลากร, นักเรียน/DMC, คลังสื่อ, หน้าเว็บ, สไลด์โชว์, (อนาคต: LMS) |
| `EDUCATION_AREA` | สำนักงานเขตพื้นที่การศึกษา (สพท.) | ข่าว, ประกาศถึงโรงเรียนในสังกัด, โครงสร้างหน่วยงาน (`OrgUnit`/`Staff`), ไฟล์ดาวน์โหลด, คลังสื่อ, รายชื่อโรงเรียนในเขต |
| `ORGANIZATION` | หน่วยงาน / มูลนิธิ / ชมรม | ข่าว, หน้าเว็บ, แกลเลอรี, บุคลากร, ไฟล์ดาวน์โหลด, ติดต่อเรา |
| `PERSONAL` | เว็บส่วนตัว / พอร์ตโฟลิโอ | หน้าเว็บ, บทความ/ข่าว, แกลเลอรี, คลังสื่อ/ผลงาน, ติดต่อเรา |

### การปรับโครงสร้าง Tenant (ทำได้โดยไม่กระทบโรงเรียนเดิม)
1. **เพิ่มคอลัมน์ใน `School`** (คงชื่อตาราง `schools` และ `school_id` เดิมไว้เพื่อไม่ให้กระทบ RLS ที่ทำไว้แล้ว):
   - `siteType`: `SCHOOL | EDUCATION_AREA | ORGANIZATION | PERSONAL` (default `SCHOOL`)
   - `slug`: `String? @unique` — รองรับ URL สั้นสำหรับองค์กร/สพท./เว็บส่วนตัว เช่น `/spt-bkk1`, `/winai` (โรงเรียนยังใช้ `code` 10 หลักเดิมได้ตามปกติ และรองรับ Custom Domain ผ่าน `Domain`)
2. **ใช้ `labels` (§7.6)** ปรับคำเรียกอัตโนมัติตาม `siteType` (เช่น “ข้อมูลโรงเรียน” → “ข้อมูลหน่วยงาน” / “เกี่ยวกับฉัน”)
3. **ระบบ LMS ในอนาคต**:
   - **ระยะที่ 1**: สร้างเป็นโมดูลอิสระในโปรเจกต์เดียวกัน (`src/core/lms/` และ `src/app/[schoolCode]/lms/...`) เปิด-ปิดได้ผ่าน `SchoolModule` ใช้ `User`, `Student`, `Staff`, `AcademicYear`, `Classroom` ที่มีอยู่แล้วในฐานข้อมูลทันที
   - **ระยะที่ 2 (เมื่อโหลดสูง)**: แยกเป็น Monorepo (`packages/db` + `apps/site` + `apps/lms`) โดยยังคงใช้ Prisma Schema และ PostgreSQL ก้อนเดียวกัน

---

## 2. ระบบคลังสื่อการเรียนรู้ (Media / Resource Library)

ออกแบบเป็น **2 ชั้น (Two-Tier Library)** เพื่อให้โรงเรียนสร้างสื่อของตนเองได้ และเลือกดึงสื่อคุณภาพจากส่วนกลางมาให้บริการบนเว็บโรงเรียนได้ทันที

### 2.1 ฝั่งส่วนกลาง (`/admin/media-library`) — แพลตฟอร์มเป็นเจ้าของสื่อ
- แอดมินใหญ่สร้าง/จัดการสื่อกลาง (`CentralMediaItem`) และจัดชุด/หมวดหมู่ (`CentralMediaCollection`)
- รองรับสื่อหลากหลายชนิด (`kind`):
  - `DOCUMENT` (PDF, ใบงาน, แผนการสอน, หนังสืออิเล็กทรอนิกส์)
  - `VIDEO` (MP4/WebM บน S3/R2 หรือลิงก์ YouTube/Vimeo)
  - `INTERACTIVE` (ลิงก์สื่ออินเทอร์แอกทีฟ, เกมการศึกษา, HTML5/Embed)
  - `IMAGE` / `AUDIO` / `LINK`
- ติดเมตาดาตาสำหรับการค้นหา: กลุ่มสาระการเรียนรู้, ระดับชั้น (ป.1–ม.6 / ปฐมวัย), แท็ก, ภาพปก (preset `cover`)
- **กำหนดระดับการเข้าถึง (`accessTier`)**:
  - `FREE` — ทุกโรงเรียนเลือกนำไปแสดงได้ฟรี
  - `PLAN` — เฉพาะโรงเรียนที่มีแพ็กเกจถึงระดับที่กำหนด (เช่น `PRO`)
  - `PAID` — สื่อ/ชุดสื่อพรีเมียมที่ต้องซื้อปลดล็อกเพิ่ม (Per-Item / Bundle)

### 2.2 ฝั่งโรงเรียน (`/[schoolCode]/manage/media-library` และ `/[schoolCode]/resources`)
1. **คลังสื่อของโรงเรียนเอง (`SchoolMediaItem`)**:
   - ครู/แอดมินโรงเรียนอัปโหลดไฟล์ (PDF, เอกสาร, ภาพ, วิดีโอ) หรือแปะลิงก์สื่อภายนอก
   - จัดหมวดหมู่ ระดับชั้น กลุ่มสาระ และเลือกได้ว่าจะเผยแพร่สาธารณะหรือเฉพาะผู้ล็อกอิน
   - ข้อมูลแยกตามโรงเรียนด้วย **PostgreSQL RLS (`school_id`)**
2. **เลือกดึงสื่อจากคลังส่วนกลาง (`SchoolCentralMediaPick`)**:
   - ในหน้าหลังบ้านโรงเรียน มีแท็บ **“คลังสื่อจากส่วนกลาง”**
   - โรงเรียนค้นหา/กรองสื่อจากส่วนกลางได้ เห็นป้ายสถานะชัดเจน:
     - **ฟรี** → กด “เพิ่มลงเว็บโรงเรียน” ได้ทันที
     - **รวมในแพ็กเกจ Pro** → ถ้าโรงเรียนอยู่แพ็กเกจ Pro กดเพิ่มได้ทันที; ถ้ายังไม่ใช่ แสดงปุ่ม/ข้อความ “ติดต่อผู้ดูแลระบบเพื่อเปิดใช้งาน”
     - **สื่อพรีเมียม (ต้องเปิดสิทธิ์)** → แสดงตัวอย่าง (Preview) + ป้ายสถานะ + ช่องทางติดต่อผู้ดูแลระบบเพื่อขอเปิดสิทธิ์
   - โรงเรียนเลือกจัดลำดับ ปักหมุด หรือจัดกลุ่มแสดงบนหน้าเว็บโรงเรียนได้เอง และสามารถแทรกเป็น **Section บนหน้าแรก** ผ่าน `pageSections` (§7.4)
3. **เชื่อมระบบข้อความหัวข้อ (`labels`, §7.6)**:
   - ทุกข้อความหน้าเว็บสาธารณะของคลังสื่อ (ชื่อเมนู, หัวข้อ, ปุ่มค้นหา/ดาวน์โหลด, ข้อความว่าง) ต้องลงทะเบียนใน `src/core/site/labels.ts` และผ่าน `npm run labels:check`

---

## 3. การออกแบบระบบ Admin หลัก: แพ็กเกจและสิทธิ์การใช้งาน (Plans & Entitlements)

ต่อยอดจาก [docs/PLAN.md §9 และ §18.6](./PLAN.md) โดยตัดระบบรับชำระเงิน/Payment Gateway ออกทั้งหมด ให้โฟกัสที่ **การกำหนดแพ็กเกจและการเปิด-ปิดสิทธิ์โดยแอดมินใหญ่** ส่วนการนำเสนอฟีเจอร์/สื่อพรีเมียมให้โรงเรียนใช้ระบบ **ประกาศ/แนะนำระบบ (`/admin/announcements`)** ที่มีอยู่แล้ว

### 3.1 องค์ประกอบใน `/admin` ที่ควรมี

| หน้าใน `/admin` | หน้าที่หลัก |
|---|---|
| `/admin/media-library` | จัดการคลังสื่อส่วนกลาง, ชุดสื่อ (Collection), หมวดหมู่, กำหนดระดับ `FREE / PLAN / PAID` (สื่อพรีเมียมที่ต้องเปิดสิทธิ์) และดูสถิติว่ากี่โรงเรียนนำไปใช้ |
| `/admin/plans` | จัดการแพ็กเกจ (`FREE`, `STANDARD`, `PRO`): โควตาพื้นที่เก็บไฟล์ (MB/GB), รายการโมดูลที่รวม (เช่น `media_central_pro`, `lms`, `custom_domain`) |
| `/admin/schools/[id]` (แท็บแพ็กเกจ & สิทธิ์) | เลือก/เปลี่ยนแพ็กเกจให้โรงเรียน, กำหนดวันเริ่ม-วันหมดอายุ (และช่วงผ่อนผัน Grace 15 วัน), **เปิด/ปิดสิทธิ์รายรายการ (`SchoolEntitlement`)** สำหรับสื่อพรีเมียมหรือโมดูลเฉพาะโรงเรียน พร้อมช่องบันทึกหมายเหตุภายในสำหรับแอดมิน |
| `/admin/announcements` *(มีอยู่แล้ว)* | ใช้นำเสนอแพ็กเกจ ฟีเจอร์ใหม่ หรือคลังสื่อพรีเมียมบนแดชบอร์ดหลังบ้านของโรงเรียน พร้อมช่องทางติดต่อผู้ดูแลระบบ |

### 3.2 หลักการเช็กสิทธิ์กลาง (`src/core/entitlements/index.ts`)
สร้างฟังก์ชันกลางเพียงจุดเดียวที่ทุกโมดูลเรียกใช้:
- `canUseModule(schoolId, moduleKey)` → ตรวจว่า `SchoolModule` เปิดอยู่ **และ** แพ็กเกจหรือสิทธิ์พิเศษ (`SchoolEntitlement`) ของโรงเรียนรองรับ
- `canAccessCentralMedia(schoolId, mediaItem)` → ตรวจตามลำดับ:
  1. `accessTier === "FREE"` → อนุญาต
  2. `accessTier === "PLAN"` → ตรวจว่า `SchoolSubscription` ยัง Active (หรืออยู่ในช่วง Grace 15 วัน) และ `plan.rank >= mediaItem.minPlanRank`
  3. `accessTier === "PAID"` → ตรวจว่ามีเรคอร์ดใน `SchoolEntitlement` (ที่ยังไม่หมดอายุ) สำหรับ `itemId` หรือ `collectionId` นั้น
- **นโยบายเมื่อหมดอายุ (ตาม PLAN §9)**: หลังหมดอายุให้ช่วงผ่อนผัน (Grace) 15 วัน → จากนั้นหลังบ้านอ่านอย่างเดียว แต่ **เว็บสาธารณะของโรงเรียนยังคงเปิดได้** (ส่วนสื่อพรีเมียมที่หมดสิทธิ์จะซ่อนอัตโนมัติ)

---

## 4. ร่างโครงสร้างฐานข้อมูล (Prisma Schema & RLS)

### ตารางระดับแพลตฟอร์ม (เพิ่มชื่อใน `PLATFORM_TABLES` ของ `scripts/rls-check-tables.ts`)
- **`Plan`**: `id`, `code` (`free` / `standard` / `pro`), `name`, `rank`, `storageQuotaMb`, `includedModules` (`String[]`), `active`
- **`CentralMediaCollection`**: `id`, `slug`, `title`, `description`, `coverKey`, `accessTier` (`FREE | PLAN | PAID`), `minPlanRank`, `published`
- **`CentralMediaItem`**: `id`, `collectionId?`, `title`, `summary`, `kind` (`DOCUMENT | VIDEO | INTERACTIVE | IMAGE | AUDIO | LINK`), `category`, `subjectGroup`, `gradeLevels` (`String[]`), `tags` (`String[]`), `coverKey`, `fileKey?`, `externalUrl?`, `previewUrl?`, `accessTier`, `minPlanRank`, `published`, `createdAt`

### ตารางระดับโรงเรียน (ทุกตารางมี `school_id NOT NULL` + PostgreSQL RLS `FORCE` + policy `tenant_isolation`)
- **`SchoolSubscription`**: `id`, `schoolId`, `planId`, `status` (`ACTIVE | GRACE | EXPIRED | CANCELED`), `startsAt`, `endsAt`, `graceEndsAt`, `note?`, `updatedByUserId?`
- **`SchoolEntitlement`**: `id`, `schoolId`, `kind` (`MODULE | MEDIA_ITEM | MEDIA_COLLECTION`), `targetId`, `grantedByUserId?`, `startsAt`, `endsAt?`, `note?`
- **`SchoolMediaItem`**: `id`, `schoolId`, `title`, `summary`, `kind`, `category`, `subjectGroup`, `gradeLevels` (`String[]`), `coverKey?`, `fileKey?`, `externalUrl?`, `visibility` (`PUBLIC | MEMBERS`), `published`, `createdByUserId`, `createdAt`
- **`SchoolCentralMediaPick`**: `id`, `schoolId`, `centralMediaId`, `sortOrder`, `pinned`, `customLabel?`, `enabled`, `createdAt` (unique `[schoolId, centralMediaId]`)

---

## 5. ลำดับการพัฒนาที่แนะนำ (Roadmap — เริ่มจากระบบโรงเรียนก่อน)

เรียงลำดับเพื่อให้ได้ของจริงที่ใช้งานได้เร็วและไม่ต้องรื้อโค้ดทีหลัง:

1. **เฟส 1 — แกนแพ็กเกจและสิทธิ์ (`Plan` & `Entitlement`)**
   - สร้างตาราง `Plan`, `SchoolSubscription`, `SchoolEntitlement` + helper `src/core/entitlements/`
   - หน้า `/admin/plans` และแท็บกำหนดแพ็กเกจ/เปิดสิทธิ์ใน `/admin/schools/[id]` (กำหนดค่าเริ่มต้นให้ทุกโรงเรียนอยู่ `FREE` ก่อน และมีตัวกรองโรงเรียนใกล้หมดอายุ 30 วัน)
2. **เฟส 2 — ระบบคลังสื่อส่วนกลาง (`/admin/media-library`)**
   - สร้างตาราง `CentralMediaCollection`, `CentralMediaItem` + อัปโหลดไฟล์ผ่านระบบ storage กลาง (`platform/media-library/...`)
   - แอดมินใหญ่เพิ่มสื่อ จัดหมวดหมู่ ระดับชั้น กลุ่มสาระ และตั้งสถานะ `FREE / PLAN / PAID` ได้
3. **เฟส 3 — ระบบคลังสื่อฝั่งโรงเรียน (`/[schoolCode]/manage/media-library` + `/[schoolCode]/resources`)**
   - สร้าง `SchoolMediaItem` + `SchoolCentralMediaPick` (พร้อม RLS)
   - โรงเรียนเพิ่มสื่อของตนเอง + เลือกดึง/ปักหมุดสื่อจากส่วนกลางมาแสดงบนหน้าเว็บโรงเรียน (เชื่อม `labels` และ `pageSections`) พร้อมแสดงสถานะสิทธิ์และช่องทางติดต่อแอดมินสำหรับสื่อที่ยังไม่เปิดสิทธิ์
4. **เฟส 4 — ขยาย Multi-Site (`siteType` + `slug`)**
   - เพิ่ม `siteType` (`SCHOOL | EDUCATION_AREA | ORGANIZATION | PERSONAL`) และ `slug` เพื่อรองรับ สพท., องค์กร และเว็บส่วนตัวบนฐานข้อมูลเดียวกัน
5. **เฟส 5 — เครือข่ายเขตพื้นที่การศึกษา (District Network & Syndication)** *(เริ่มแล้ว)*
   - ผูกความสัมพันธ์ `School.parentSiteId` (โรงเรียน ↔ เขตพื้นที่ `EDUCATION_AREA`)
   - เชื่อมข่าวโรงเรียน → เขตพื้นที่ (`districtShareStatus`: `NONE | PENDING | APPROVED | REJECTED`), หน้าคิวอนุมัติข่าวจากโรงเรียน (`/manage/district-news`), หน้าทำเนียบโรงเรียนในสังกัด (`/schools` + `/manage/district-schools`)
   - งานต่อยอด: กระจายประกาศจากเขตพื้นที่ลงทุกโรงเรียนในสังกัด (District → School Broadcast), UI ผูกโรงเรียนเข้าเขตฯ ใน `/admin/schools/[id]`, และแดชบอร์ดสถิติรวมระดับเขต
6. **เฟส 6 — ระบบวิชาการโรงเรียน (เช็คชื่อ, งานทะเบียน, วัดผล, ออก ปพ.1/ปพ.6/ปพ.7)**
   - ต่อยอดจากฐาน `Student`, `Staff`, `Classroom`, `AcademicYear`, `DmcImport` ที่มีอยู่แล้ว
   - ระยะ 6.1: เช็คชื่อรายวัน/รายคาบ + แจ้งเตือนผู้ปกครอง
   - ระยะ 6.2: วัดผล/คะแนน/เกรด + ล็อกเกรดรายภาคเรียน + Audit Log ตาม PDPA + ออกเอกสาร ปพ.1 / ปพ.6 / ปพ.7 (PDF Batch)
7. **เฟส 7 — โมดูล LMS (`src/core/lms/`) & หน้า Landing Page แพลตฟอร์ม (`EduNexus`)**
   - รายวิชา, บทเรียน, การบ้าน/ใบงาน, แบบทดสอบ และเชื่อมคลังสื่อส่วนกลาง
   - หน้าแกนหลัก (`/` — `EduNexus`) สำหรับประชาสัมพันธ์และลงทะเบียนสมัครใช้งานของโรงเรียน/เขตพื้นที่/องค์กร/พอร์ตโฟลิโอ

---

## 6. วิธีทำงานร่วมกันระหว่างโมเดล Gemini และ Claude

เพื่อให้สลับใช้งานระหว่าง **Gemini** และ **Claude** (ทั้งใน Antigravity และ Claude Code) ได้อย่างต่อเนื่องโดยไม่หลงบริบท:

1. **ไฟล์กฎร่วม (อ่านอัตโนมัติทุกโมเดล)**:
   - [AGENTS.md](../AGENTS.md) ชี้ไปยัง [CLAUDE.md](../CLAUDE.md), [docs/PLAN.md](./PLAN.md), [docs/ARCHITECTURE-EXPANSION.md](./ARCHITECTURE-EXPANSION.md) และ [docs/PROGRESS.md](./PROGRESS.md)
   - ไม่ว่าจะใช้ Gemini หรือ Claude โมเดลจะยึดกฎเดียวกัน (labels, dark mode, RLS, `tenantDb`, `submitWithoutReset`, `npm run check`)
2. **ไฟล์ส่งต่องาน (`docs/PROGRESS.md`)**:
   - ก่อนจบงานหรือก่อนสลับโมเดล ให้สั่งโมเดลปัจจุบันว่า: **“อัปเดต `docs/PROGRESS.md` และ commit”**
   - หลังสลับโมเดลแล้ว ให้สั่งว่า: **“อ่าน `docs/PROGRESS.md` และ `docs/ARCHITECTURE-EXPANSION.md` แล้วทำเฟสถัดไป”**
3. **แบ่งงานตามจุดแข็งของแต่ละโมเดล**:
   - **Claude**: ออกแบบ Schema/RLS, วางตรรกะ Entitlement/Billing, แก้บั๊กซับซ้อน, ตรวจโค้ด (Code Review)
   - **Gemini**: สร้างหน้า UI/ฟอร์มจำนวนมาก, สร้างภาพ/สื่อประกอบ, รันเทสต์และตรวจสอบภาพรวมหน้าเว็บ
4. **Git Commit ทุกครั้งก่อนสลับโมเดล**: เพื่อเก็บจุดย้อนกลับ (checkpoint) ที่สะอาดและตรวจสอบ diff ได้ง่าย
