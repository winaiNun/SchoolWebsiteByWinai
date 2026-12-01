# แผนพัฒนาแพลตฟอร์มเว็บไซต์และระบบบริหารโรงเรียน (Multi-tenant)

> สถานะ: **v0.5 — ระยะ 2 เสร็จ** · ปรับปรุงล่าสุด 1 ธ.ค. 2569 · ผู้พัฒนา: 1 คน
> เอกสารนี้แก้ไขต่อเนื่องผ่านการคุยกับ Claude — ประวัติการเปลี่ยนแปลงดูได้จาก `git log docs/PLAN.md`

---

## 1. ภาพรวม

แพลตฟอร์มกลางที่ให้บริการเว็บไซต์ (และในอนาคตระบบบริหาร) แก่โรงเรียน **หลายร้อยโรง** บนระบบเดียว

- แยกโรงเรียนด้วย **รหัสโรงเรียนใน URL**: `platform.com/{schoolCode}`
- แต่ละโรงเรียนมี **แอดมินโรงเรียน** เลือกธีม จัดหน้าแบบลากวาง และเปิด/ปิดระบบย่อยได้เอง
- มี **แอดมินใหญ่ (เจ้าของแพลตฟอร์ม)** จัดการโรงเรียน แพ็กเกจ การชำระเงิน โดเมน ที่เก็บไฟล์ และการสำรองข้อมูล
- เจ้าของแพลตฟอร์มติดต่อและเก็บเงินโรงเรียนเอง (ไม่มี payment gateway) แต่บันทึก/ควบคุมผ่านหน้าแอดมินใหญ่

## 2. เทคโนโลยี (ล็อกเวอร์ชัน ไม่ใช้ `^`)

| ส่วน | เลือกใช้ | หมายเหตุ |
|---|---|---|
| Framework | **Next.js 16.4.x** + **TypeScript** | App Router, build แบบ `standalone` |
| UI | React 19 (ตาม Next 16), Tailwind CSS | |
| ORM | **Prisma 7.10.1** | ⚠️ `npm i prisma` ปัจจุบันได้ 8.0.0-rc — ต้องระบุ `prisma@7.10.1 @prisma/client@7.10.1` |
| Database | **PostgreSQL 18** | ฐานเดียว แยกด้วย `school_id` + Row Level Security |
| Auth | **Better Auth 1.7.29** (+ username plugin) | ปิด sign-up สาธารณะ; สร้างบัญชีผ่านแอดมินเท่านั้น |
| Page builder | **Puck** (`@puckeditor/core`, MIT) | ตรวจเวอร์ชันตอนเริ่มระยะที่ใช้ |
| ไฟล์/รูป | Storage Adapter: local / S3 (R2, SeaweedFS ตอนพัฒนา) / Google Drive | ดูข้อ 8 |
| Reverse proxy | **Caddy** | HTTPS อัตโนมัติ + redirect โดเมนโรงเรียน |
| Package manager | npm | pnpm ไม่ได้ติดตั้งในเครื่อง ใช้ npm ไปก่อน |
| Version control | Git + GitHub (private) | |

ทุกเวอร์ชันตรวจจาก npm เมื่อ 1 ธ.ค. 2569 — ตรวจซ้ำก่อนเริ่มสร้างจริง

## 3. สถาปัตยกรรม

**Modular Monolith** — แอปเดียว ฐานข้อมูลเดียว deploy ที่เดียว แต่แยกโค้ดเป็นโมดูล เหมาะกับผู้พัฒนาคนเดียว

```mermaid
flowchart LR
  V[ผู้เยี่ยมชม] -->|platform.com/1033530001| C
  D[www.school.ac.th] -->|301 redirect| C
  U[แอดมินโรงเรียน / ครู / นักเรียน] --> C
  SA[แอดมินใหญ่] -->|platform.com/admin| C
  C[Caddy<br/>HTTPS] --> APP
  subgraph APP[Next.js 16 แอปเดียว]
    MW[Middleware<br/>ระบุโรงเรียนจาก URL] --> M1[website]
    MW --> M2[registry ทะเบียน/ปพ.]
    MW --> M3[งาน 4 ฝ่าย]
    MW --> M4[platform-admin]
  end
  APP -->|Prisma + RLS| PG[(PostgreSQL 18)]
  APP --> ST{Storage Adapter}
  ST --> L[VPS local]
  ST --> R2[Cloudflare R2<br/>ของแพลตฟอร์ม/ของโรงเรียน]
  ST --> GD[Google Drive<br/>ของโรงเรียน]
  BK[backup container<br/>rclone] -->|เข้ารหัส| GDR[Google Drive<br/>ของเจ้าของแพลตฟอร์ม]
  PG --> BK
```

### โครงสร้างโค้ด (ร่าง)

```
src/
  app/
    (platform)/admin/...        # แอดมินใหญ่
    [schoolCode]/...            # เว็บสาธารณะของโรงเรียน
    [schoolCode]/login
    [schoolCode]/manage/...     # หลังบ้านโรงเรียน
  modules/
    website/  registry/  academic/  budget/  personnel/  general/
  core/
    tenant/   auth/   storage/   db/   audit/
```

## 4. Multi-tenancy

- **ฐานข้อมูลเดียว ทุกตารางข้อมูลโรงเรียนมี `school_id`**
- ป้องกัน 2 ชั้น:
  1. **Prisma Client Extension** เติม `schoolId` ให้ทุก query อัตโนมัติ
  2. **PostgreSQL Row Level Security** — ตั้งค่า `app.school_id` ต่อ transaction เป็นด่านสุดท้าย
- **Routing**: middleware อ่าน `{schoolCode}` จาก path → หา `school` → ตรวจสถานะ (active / grace / suspended)
- **โดเมนของโรงเรียน**: ตาราง `domains` → Caddy/แอป redirect 301 ไป `platform.com/{schoolCode}` (อนาคตเปลี่ยนเป็น proxy ได้โดยไม่รื้อระบบ)

### สิ่งที่ทำแล้วในระยะ 1

- ฐานข้อมูลมี 2 role: `school` (เจ้าของตาราง ใช้ migrate/seed) และ `app_user` (แอปใช้ ไม่ใช่ superuser จึงโดน RLS) — สร้างโดย `docker/postgres/init/01-app-role.sh`
- RLS + `FORCE` บน `memberships`, `domains`, `school_modules`; ถ้าไม่ตั้ง context จะ **ไม่เห็นข้อมูลเลย** (fail closed) — ตรวจด้วย `npm run db:rls-check`
- `tenantDb(schoolId)` / `platformDb()` ใน `src/core/tenant/db.ts`
- ยังไม่ทำ: Prisma extension เติม `schoolId` อัตโนมัติตอน create (ตอนนี้ RLS `WITH CHECK` กันไว้แทน)

## 5. ผู้ใช้และสิทธิ์

| บทบาท | ขอบเขต | ล็อกอินที่ |
|---|---|---|
| แอดมินใหญ่ | ทั้งแพลตฟอร์ม | `/admin` |
| แอดมินโรงเรียน | โรงเรียนตัวเอง: ธีม หน้าเว็บ เปิด/ปิดโมดูล ผู้ใช้ นำเข้า DMC | `/{schoolCode}/login` |
| หัวหน้าฝ่าย (อนาคต) | โมดูลของฝ่ายตน | `/{schoolCode}/login` |
| ครู | ข่าว เอกสาร ตามโมดูลที่เปิด | `/{schoolCode}/login` |
| นักเรียน | ข้อมูลตัวเอง ผลการเรียน | `/{schoolCode}/login` |
| ผู้ปกครอง (อนาคต) | ข้อมูลบุตร | — |

- **ไม่ต้องเลือกโรงเรียนตอนล็อกอิน** — โรงเรียนมาจาก URL ผู้ใช้กรอกแค่ **เลขประจำตัว + รหัสผ่าน**
- Unique: `(school_id, username)` — เลขซ้ำข้ามโรงเรียนได้
- ตาราง `memberships` ผูก user ↔ school ↔ role; ทุก request ตรวจว่า schoolCode ใน URL ตรงกับ membership
- แอดมินใหญ่ "สวมสิทธิ์" เข้าโรงเรียนเพื่อช่วยเหลือได้ (บันทึก audit log)

## 6. โมดูล

| โมดูล | ระยะ | รายละเอียด |
|---|---|---|
| website | 2 | หน้าแรก ข่าว (draft → pending → published) เกี่ยวกับ บุคลากร ติดต่อ |
| pwa | 2 | manifest/ไอคอนรายโรงเรียน, service worker, ออฟไลน์; Web Push ภายหลัง |
| ita | 2 | หัวข้อ O1–O45 แยกปีงบประมาณ แนบไฟล์/ลิงก์ |
| documents / gallery / calendar | 2 | คลังเอกสาร อัลบั้มรูป ปฏิทิน |
| page-builder | 3 | Puck ลากวางบล็อก |
| core-school-data | 4 | ปีการศึกษา ภาคเรียน ชั้น/ห้อง นักเรียน บุคลากร รายวิชา |
| dmc-import + student users | 4 | นำเข้า Excel จาก DMC สร้างบัญชีนักเรียน |
| registry (ทะเบียน/ปพ.) | 5 | ปพ.1 ใบรับรอง PDF, audit log, เข้ารหัสเลขบัตร |
| งาน 4 ฝ่าย | 6+ | วิชาการ งบประมาณ บุคคล บริหารทั่วไป ทีละฝ่าย |

ทุกโมดูลเปิด/ปิดรายโรงเรียนผ่าน `school_modules` และถูกจำกัดด้วยแพ็กเกจ

## 7. ธีมและหน้าเว็บแบบลากวาง

- **ธีม** (3–5 แบบ) = สี ฟอนต์ มุมโค้ง header/footer — แอดมินโรงเรียนปรับสีและโลโก้ได้
- **บล็อก** = React component ที่เปลี่ยนหน้าตาตามธีม: แบนเนอร์/สไลด์ ข่าวล่าสุด ประกาศด่วน ทำเนียบผู้บริหาร ลิงก์ ITA แกลเลอรี ปฏิทิน ข้อความ/รูป ปุ่ม แผนที่ YouTube Facebook Page คอลัมน์ 2–3 ช่อง
- บล็อกของโมดูลที่ปิดอยู่จะไม่แสดงในตัวเลือก
- เก็บเป็น JSON ใน `pages.content` แยก **draft / published** + ประวัติย้อนกลับ
- โรงเรียนใหม่ได้ **หน้าแรกจากแม่แบบ** ใช้ได้ทันที
- MVP: ธีม + แม่แบบ + เปิด/ปิด/เรียงลำดับส่วน → ระยะ 3: Puck เต็มรูปแบบ (บล็อกชุดเดียวกัน)

### 7.1 PWA รายโรงเรียน

แต่ละโรงเรียนติดตั้งเป็นแอปแยกบนมือถือได้ (ชื่อ ไอคอน สีของโรงเรียนเอง) แม้อยู่โดเมนเดียวกัน

| ส่วน | วิธีทำ |
|---|---|
| Manifest | route `/{code}/manifest.webmanifest` จากฐานข้อมูล — `id`/`start_url`/`scope` = `/{code}/` |
| ไอคอน | `/{code}/icon/{192\|512\|maskable}` ย่อจากโลโก้ด้วย sharp; ไม่มีโลโก้ → ไอคอนอักษรย่อบนสีธีม |
| Service worker | `/sw.js` ไฟล์เดียว ลงทะเบียน scope `/{code}/` แยกแคชรายโรงเรียน; network-first สำหรับหน้าสาธารณะ |
| ออฟไลน์ | แคชเฉพาะหน้าสาธารณะ — **ไม่แคช** `/manage`, `/login`, `/api`; ล้างแคชเมื่อออกจากระบบ |
| ติดตั้ง | Android: ปุ่มติดตั้ง (`beforeinstallprompt`); iOS: คำแนะนำ "แชร์ → เพิ่มลงหน้าจอโฮม" |
| เปิด/ปิด | โมดูล `pwa` ใน `school_modules`; ตั้งชื่อสั้นและสีในตั้งค่าเว็บ |

ต่อยอด: **Web Push (VAPID)** + ตาราง `push_subscriptions` (มี `school_id`, RLS) — แจ้งข่าว/ประกาศด่วน (หลังระบบข่าว), แจ้งเฉพาะบุคคลเช่นผลการเรียน (ระยะทะเบียน)
ข้อจำกัด: iPhone รับแจ้งเตือนได้เมื่อติดตั้งลงหน้าจอโฮมแล้ว (iOS 16.4+); โดเมนโรงเรียนแบบ redirect → แอปอยู่บนโดเมนแพลตฟอร์ม; ร้านแอปค่อยห่อด้วย Capacitor/TWA ภายหลัง

### 7.2 สิ่งที่ทำแล้วในระยะ 2 และข้อจำกัด

- ธีม: `classic` / `modern` / `friendly` + สีประจำโรงเรียน (CSS variables `--brand`, `--brand-fg` คำนวณสีตัวอักษรให้อ่านง่าย)
- เนื้อหาข่าว/เกี่ยวกับ เป็น **ข้อความล้วน** (เว้นบรรทัด = ย่อหน้าใหม่) — rich-text editor (Tiptap) ค่อยเพิ่ม
- รูปหน้าปกข่าว/โลโก้ ย่อด้วย sharp (WebP ≤1600px, โลโก้ PNG 512px) เก็บใน bucket ของแพลตฟอร์ม เสิร์ฟผ่าน `/{code}/media/...`
- หน้าเว็บสาธารณะยังดึงฐานข้อมูลทุกครั้ง — ใส่ `use cache` + tag ต่อโรงเรียนเมื่อเริ่มมีผู้ใช้จริงมาก
- Theme color ใช้ `<meta>` ใน body (React ย้ายขึ้น head) เพราะ `generateViewport` ที่อ่านฐานข้อมูลจะบล็อกการ stream

### 7.3 ปรับหน้าเว็บ (หลังระยะ 2)

- Header: โลโก้ + ชื่อ + เมนู แถวเดียว (sticky); มือถือ = ปุ่มแฮมเบอร์เกอร์ → แผงเมนูเต็มความกว้าง ไอคอน + ไฮไลต์หน้าปัจจุบัน
- ฟอนต์เลือกได้ 5 แบบ (Google Fonts): **Sarabun (ค่าเริ่มต้น)**, Prompt, Kanit, Noto Sans Thai, IBM Plex Sans Thai — preload เฉพาะ Sarabun
- ภาพข่าวกดดูแบบป๊อปอัป (`<dialog>`) รองรับหลายภาพ/ปัดซ้ายขวา — ใช้ซ้ำกับแกลเลอรีได้
- ยอดดู (นับครั้งเดียวต่อเซสชันเบราว์เซอร์) + ถูกใจ (1 ครั้งต่อเบราว์เซอร์ด้วย cookie สุ่ม `vid`, ตาราง `post_likes` มี RLS)
- ข้อจำกัด: ยอดดู/ถูกใจกันการปั่นได้ระดับพื้นฐาน (เปลี่ยนเบราว์เซอร์/ล้าง cookie ก็นับใหม่) — ถ้าต้องการแม่นยำขึ้นค่อยเพิ่ม rate limit ต่อ IP

### 7.4 การกำหนด section การแสดงผลต่อโรงเรียน (แผน — ยังไม่สร้าง)

เป้าหมาย: ทุกระบบ (ข่าว, ITA, แกลเลอรี, ปฏิทิน, ทะเบียน ฯลฯ) ใส่ "ส่วนแสดงผล" ของตัวเองลงในหน้าใดก็ได้ และแต่ละโรงเรียนสลับรูปแบบ/ลำดับได้เอง โดยไม่ต้องแก้โค้ดต่อโรงเรียน

**1. Section registry (โค้ด)** — แต่ละโมดูลประกาศ section ของตัวเองในที่เดียว

| ฟิลด์ | ตัวอย่าง (ข่าว) |
|---|---|
| `type` | `news.latest` |
| `module` | `news` (ปิดโมดูล = section หายเอง) |
| `variants` | `grid` (การ์ด 3 คอลัมน์) · `list` (แถว) · `featured` (ข่าวเด่น 1 + รายการ) · `carousel` (เลื่อนได้) |
| `options` (zod schema) | จำนวนข่าว 3/6/9, หัวข้อ section, แสดงยอดดู ใช่/ไม่ |
| `component` | React Server Component ดึงข้อมูลเอง ห่อด้วย `<Suspense>` แยกต่อ section (section ช้าไม่ถ่วงทั้งหน้า) |

**2. Layout ต่อหน้า (ฐานข้อมูล)** — ตาราง `page_layouts` (มี `school_id` + RLS)

- `page`: `home`, `news`, `about`, … (เพิ่มหน้าได้ภายหลัง)
- `sections`: `[{ id, type, variant, options, enabled }]` แยก **draft / published** + เก็บประวัติย้อนกลับ
- ย้าย `school_settings.home_sections` ปัจจุบันเข้าตารางนี้ (migration อัตโนมัติ)
- ตั้งค่าหน้าคลังข่าว: จำนวนต่อหน้า 9 / **12 (ค่าเริ่มต้น)** / 24, รูปแบบการ์ด/แถว

**3. หน้าจัดการ** — ระยะแรก: รายการ section + ปุ่มขึ้น/ลง + dropdown รูปแบบ + ฟอร์มตัวเลือก + ปุ่มดูตัวอย่าง
ระยะ 5: เปิด **Puck** ลากวาง โดยสร้าง config ของ Puck จาก registry เดียวกัน → ไม่ต้องเขียน section ใหม่

### 7.5 ตัวเขียนข่าวแบบบล็อก แทรกเนื้อหาได้หลายแบบ (แผน — ยังไม่สร้าง)

**เครื่องมือที่แนะนำ: Tiptap** (ProseMirror, แกนหลัก MIT, React) — ปรับแต่งได้เต็มที่ พิมพ์ภาษาไทยเสถียร เพิ่มบล็อกเองได้ (custom node)

| ตัวเลือก | ข้อดี | ข้อเสีย |
|---|---|---|
| **Tiptap** ✅ | ยืดหยุ่นสุด, ชุมชนใหญ่, เก็บเป็น JSON | ต้องทำ UI (toolbar/เมนู `/`) เอง |
| BlockNote | UI แบบ Notion พร้อมใช้ (ลากบล็อก, เมนู `/`) สร้างบน Tiptap | บางแพ็กเกจเสริมเป็น GPL/เชิงพาณิชย์, ปรับแต่งลึกยากกว่า |
| Editor.js | บล็อก JSON เรียบง่าย | พัฒนาช้าลง, ปลั๊กอินคุณภาพไม่สม่ำเสมอ |
| Lexical (Meta) | เร็ว ทันสมัย | ต้องสร้างเองมากที่สุด |

**บล็อกที่รองรับ** — หลักการ: **รับเป็นลิงก์ ไม่รับโค้ดฝังตรง ๆ** ระบบแยก ID แล้วสร้าง iframe จากโดเมนที่อนุญาตเท่านั้น (ถ้าวางโค้ดฝังจาก Facebook มา ระบบดึงลิงก์ออกมาให้เอง)

| บล็อก | ผู้ใช้ใส่ | แสดงผล (responsive) |
|---|---|---|
| ข้อความ หัวข้อ รายการ ตาราง ลิงก์ | พิมพ์ | ตามธีม/ฟอนต์โรงเรียน |
| รูปภาพ | อัปโหลด หรือวางลิงก์รูป | ย่อเป็น WebP, คำอธิบายภาพ, กดดูป๊อปอัป |
| แกลเลอรี | หลายรูป / โฟลเดอร์ Drive | กริด + ป๊อปอัปเลื่อนซ้ายขวา (ใช้ `ImageLightbox` ที่มีแล้ว) |
| PDF จาก Google Drive | ลิงก์แชร์ | iframe `drive.google.com/file/d/{id}/preview` สัดส่วน A4 + ปุ่ม "เปิด/ดาวน์โหลด" — ตรวจว่าแชร์สาธารณะด้วย Drive API (§8) |
| PDF อัปโหลด | ไฟล์ | ตัวแสดง PDF ของเบราว์เซอร์ + ปุ่มดาวน์โหลด (นับโควตา) |
| Facebook โพสต์/วิดีโอ | ลิงก์โพสต์ | iframe `facebook.com/plugins/post.php?href=…` (ไม่โหลด SDK) **แสดงเมื่อผู้ชมกดโหลด** (PDPA: Facebook ติดตามผู้ชม) |
| YouTube | ลิงก์ | `youtube-nocookie.com` 16:9 โหลดเมื่อเลื่อนถึง |
| Google Maps / Slides / Forms | ลิงก์ | iframe จาก allowlist |
| ไฟล์แนบ | อัปโหลด | รายการไฟล์ + ขนาด + ปุ่มดาวน์โหลด |
| **HTML เต็ม** ⚠️ | โค้ด | เฉพาะ**แอดมินโรงเรียน**; แสดงใน `<iframe sandbox srcdoc>` แยก origin (สคริปต์เข้าถึง cookie/หน้าเว็บเราไม่ได้) ปรับความสูงอัตโนมัติผ่าน `postMessage`; ครูใช้ไม่ได้ |

**การเก็บข้อมูล:** `posts.content` (JSON ของ Tiptap) + `posts.body` (ข้อความล้วนที่สร้างอัตโนมัติ ใช้ทำ excerpt/ค้นหา/แชร์) — ข่าวเดิมที่เป็นข้อความล้วนยังแสดงได้

**สถานะ E1 (เสร็จ):** Tiptap 3.33.1 (29 แพ็กเกจ MIT ทั้งหมด) — หัวข้อ H2/H3, ตัวหนา/เอียง/ขีดเส้นใต้/ขีดฆ่า, รายการ, อ้างอิง, เส้นคั่น, ลิงก์, รูปอัปโหลด (`/{code}/manage/upload` → WebP) และรูปจากลิงก์ https; ตัวกรอง `src/core/content/doc.ts` ทั้งตอนบันทึกและตอนแสดง; renderer เป็น React (ไม่ใช้ raw HTML); รูปปก + รูปในเนื้อหาเปิดป๊อปอัปเลื่อนต่อกันได้
เพิ่มแล้ว: สีตัวอักษร (ชุดสี 9 สี — สีอื่นถูกกรองทิ้ง), จัดซ้าย/กลาง/ขวา, ตาราง (เพิ่ม/ลบแถว-คอลัมน์, หัวตาราง, รวม/แยกช่อง; บนมือถือเลื่อนแนวนอนได้), กล่องใส่ลิงก์/รูปจากลิงก์แทน `window.prompt`, คำบรรยายใต้รูป + alt
เก็บกวาดรูป: แก้ไข/ลบข่าวแล้วลบรูปในเนื้อหาที่ไม่มีข่าวไหนใช้ทันที; `npm run storage:cleanup` (dry run) / `-- --apply` ลบรูปที่อัปโหลดแล้วไม่ได้บันทึก (อายุ > 24 ชม.) — ตอนขึ้นเซิร์ฟเวอร์ตั้ง cron รันวันละครั้ง

**สถานะ E2 (เสร็จ):** ปุ่ม "ฝังจากลิงก์" รับลิงก์หรือโค้ดฝัง → `src/core/content/embeds.ts` แยกเป็น YouTube (`youtube-nocookie`, เวลาเริ่ม, Shorts แนวตั้ง) · Google Drive (PDF สัดส่วน 3:4 + เปิด/ดาวน์โหลด) · Google Docs/Sheets/Slides/Forms · Facebook โพสต์/วิดีโอ (กดโหลดก่อน) · Google Maps (โค้ดฝัง/ลิงก์สถานที่/?q=) — เก็บเฉพาะลิงก์มาตรฐาน สร้าง iframe ใหม่ทุกครั้งตอนแสดง; ลิงก์ย่อ `maps.app.goo.gl` ฝังไม่ได้ (แนะนำให้ใช้โค้ดฝัง)
ตรวจการแชร์ Drive: `/{code}/manage/embed-check` ใช้ `GOOGLE_API_KEY` (ไม่บังคับ) — ไม่มีคีย์ = ข้ามการตรวจ

**ลำดับที่แนะนำ:** E1 ข้อความจัดรูปแบบ + รูป (อัปโหลด/ลิงก์) ✅ → E2 ✅ ฝังจากลิงก์ (Drive PDF, YouTube, Facebook, Maps) → E3 แกลเลอรี + ไฟล์แนบ → E4 บล็อก HTML แบบ sandbox

## 8. ที่เก็บไฟล์ (Storage Adapter)

| โหมด | ใช้เมื่อ | นับโควตา |
|---|---|---|
| `platform-local` | ช่วงแรก / ไฟล์น้อย (VPS 100 GB) | ✓ |
| `platform-r2` | ค่าเริ่มต้นที่แนะนำเมื่อโตขึ้น | ✓ |
| `school-r2` | โรงเรียนต้องการความเร็ว สมัคร Cloudflare เอง ใส่คีย์ของโรงเรียน | ✗ |
| `gdrive` | รูป/แกลเลอรีจากไดรฟ์ของโรงเรียน (อ่านอย่างเดียว เก็บแค่ fileId) | ✗ |
| YouTube | วิดีโอทั้งหมด (เก็บแค่ลิงก์) | ✗ |

- ตาราง `school_storage` (โหมด + credentials **เข้ารหัส AES-GCM**) และปุ่ม "ทดสอบการเชื่อมต่อ" ในแอดมินใหญ่
- ตาราง `media` บันทึก `provider` + `key/fileId` ต่อไฟล์ → ใช้ปนกันได้และย้ายภายหลังได้
- ย่อรูปตอนอัปโหลดเป็น WebP ≤ 1600px
- **Google Drive — ข้อควรระวัง**
  - ตรวจสถานะสาธารณะด้วย Drive API `files.get` + API key
  - URL ธัมเนลไม่ใช่ API ทางการ อาจเปลี่ยน → **cache ธัมเนลขนาดเล็กไว้ที่แพลตฟอร์ม**
  - อาจติดลิมิตเมื่อคนดูพร้อมกันมาก
  - ไฟล์หายถ้าบัญชีเจ้าของถูกลบ → แนะนำบัญชีกลางของโรงเรียน
  - เตือน PDPA เมื่อผูกโฟลเดอร์สาธารณะ

### 8.1 ระบบภาพกลาง (ทำแล้ว) — ทุกโมดูลใช้ร่วมกัน

- **Preset** (`src/core/media/presets.ts`): `content` 1600px · `cover` 16:9 · `gallery` 2048px · `logo` 512 PNG จัตุรัส · `avatar` 600px — โมดูลใหม่เลือก preset แทนการกำหนดขนาดเอง
- **Pipeline** (`src/core/media/images.ts`): ตรวจชนิดจากเนื้อไฟล์ · JPG/PNG/WebP/AVIF/TIFF/GIF + **HEIC จาก iPhone** (`heic-decode`, libheif LGPL ใช้แบบไม่แก้ไข) · หมุนตาม EXIF · ครอบ · ย่อ · **ลบ EXIF/GPS** · ออก WebP q80 (โลโก้ PNG) · **GIF เคลื่อนไหว → WebP เคลื่อนไหว** (≤ 8 MB) · ไม่รับ SVG · รับไฟล์ ≤ 20 MB
- **อัปโหลด**: `POST /{code}/manage/upload` (file, preset, crop) → `{ url, key, width, height, bytes }`
- **UI**: `useImageUpload` / `ImageField` / `ImageCropDialog` (react-easy-crop, MIT) — เลือก → ครอบตามสัดส่วนของ preset → อัปโหลด; GIF ข้ามการครอบ (รักษาภาพเคลื่อนไหว); ไฟล์ที่เบราว์เซอร์แสดงไม่ได้ (HEIC บน Chrome) อัปโหลดตรง เซิร์ฟเวอร์แปลงให้
- **เก็บกวาด**: `npm run storage:cleanup` ดูแล `posts/`, `branding/` — โมดูลใหม่ต้องเพิ่ม prefix และแหล่งอ้างอิงในสคริปต์

### 8.2 เก็บ/แสดงภาพจาก Google Drive ของโรงเรียน (แผน — ยังไม่สร้าง)

**สิ่งที่แอดมินใหญ่ตั้งครั้งเดียว (ระดับแพลตฟอร์ม):** Google Cloud project ของแพลตฟอร์ม → เปิด Drive API → API key (โหมดอ่าน) และ OAuth Client (โหมดเขียน) ใส่ใน `.env` แล้วเปิดโหมด `gdrive` รายโรงเรียนในหน้าแอดมินใหญ่ — โรงเรียนไม่ต้องยุ่งกับ Google Cloud

| แบบ | โรงเรียนทำอะไร | ข้อดี | ข้อจำกัด |
|---|---|---|---|
| **A. วางลิงก์โฟลเดอร์ (อ่านอย่างเดียว)** — แนะนำเริ่มก่อน | ตั้งโฟลเดอร์เป็น "ทุกคนที่มีลิงก์ดูได้" → วางลิงก์โฟลเดอร์ในหลังบ้าน (ระบบดึง Folder ID จากลิงก์เอง) | ง่ายสุด ไม่ต้องล็อกอิน Google; ใช้ทำแกลเลอรี/อัลบั้มได้ทันที | อัปโหลดต้องทำใน Drive เอง; โฟลเดอร์เป็นสาธารณะ (เตือน PDPA ไม่ให้มีรูป/เอกสารส่วนตัวปน) |
| **B. เชื่อมบัญชี (OAuth scope `drive.file`)** | แอดมินโรงเรียนกด "เชื่อมต่อ Google Drive" ด้วยบัญชีกลางของโรงเรียน | อัปโหลดจากหลังบ้านเราแล้วไฟล์ไปอยู่ใน Drive โรงเรียน; ระบบเห็นเฉพาะไฟล์ที่ตัวเองสร้าง (ไม่เห็นไฟล์อื่นใน Drive) | ต้องตั้ง OAuth consent screen; เก็บ refresh token แบบเข้ารหัส; ถ้าบัญชีถูกลบไฟล์หาย → ต้องใช้บัญชีกลาง |
| **C. Shared Drive + Service Account** | (เฉพาะ Google Workspace for Education) เพิ่มอีเมล service account เป็นผู้จัดการเนื้อหาของ Shared Drive | ไฟล์เป็นของโรงเรียน ไม่ผูกกับบุคคล | ต้องมี Workspace; Service Account เขียนลง My Drive ธรรมดาไม่ได้ (ไม่มีพื้นที่) |

**การแสดงภาพ (ทุกแบบ):** ไม่ใช้ลิงก์ Drive โดยตรงบนหน้าเว็บ — เซิร์ฟเวอร์ดึงไฟล์ผ่าน Drive API แล้วส่งผ่าน pipeline 8.1 เก็บ **สำเนาย่อ (thumb + ขนาดแสดงผล)** ไว้ที่แพลตฟอร์ม/CDN; ตาราง `media` บันทึก `provider=gdrive, fileId, modifiedTime` เพื่อรีเฟรชเมื่อไฟล์ต้นฉบับเปลี่ยน — หน้าเว็บเร็ว ไม่ติดลิมิต Google และไม่พังถ้า Google เปลี่ยน URL
**ลำดับที่แนะนำ:** A (พร้อมระบบแกลเลอรี E3) → B เมื่อโรงเรียนต้องการอัปโหลดจากหลังบ้าน → C สำหรับโรงเรียนที่มี Workspace

## 9. แอดมินใหญ่: การเงินและการให้บริการ

- **แพ็กเกจ**: ชื่อ ราคา/ปี โมดูลที่รวม โควตาพื้นที่
- **สัญญา**: โรงเรียน × แพ็กเกจ × วันเริ่ม/หมดอายุ × สถานะ
- **การชำระเงิน**: บันทึกเอง (วันที่ ยอด วิธี แนบสลิป) ออกใบเสร็จ PDF
- **แดชบอร์ด**: ใกล้หมดอายุ 30 วัน ค้างชำระ รายได้รายเดือน พื้นที่ที่ใช้ต่อโรงเรียน สถานะ backup
- **หมดอายุ**: grace 15 วัน → หลังบ้านอ่านอย่างเดียว; **เว็บสาธารณะยังเปิด** (ไม่ให้ข้อมูล ITA หาย)
- จัดการโดเมน ที่เก็บไฟล์ และสวมสิทธิ์ช่วยเหลือ

## 10. นำเข้าข้อมูลนักเรียนจาก DMC

1. แอดมินโรงเรียนอัปโหลด Excel ที่ export จาก DMC
2. จับคู่คอลัมน์อัตโนมัติ (แก้ได้)
3. **Preview**: ใหม่ / อัปเดต / มีปัญหา
4. Upsert ด้วยเลขบัตรประชาชน — นำเข้าซ้ำทุกภาคเรียนได้
5. สร้างบัญชีนักเรียน + รหัสผ่านเริ่มต้น พิมพ์ใบแจ้งรายห้อง

> ต้องการ: **ไฟล์ตัวอย่าง DMC (ข้อมูลปลอม)** วางที่ `data/samples/`

## 11. ER (ตารางหลัก)

```mermaid
erDiagram
  schools ||--o{ domains : has
  schools ||--|| school_settings : has
  schools ||--o{ school_modules : enables
  schools ||--|| school_storage : uses
  schools ||--o{ subscriptions : has
  subscriptions }o--|| plans : of
  subscriptions ||--o{ payments : paid_by
  users ||--o{ memberships : has
  schools ||--o{ memberships : has
  schools ||--o{ pages : has
  schools ||--o{ posts : has
  schools ||--o{ media : has
  schools ||--o{ documents : has
  users ||--o{ posts : writes
  schools ||--o{ audit_logs : has

  schools {
    uuid id PK
    string code UK
    string name
    string status
  }
  domains {
    uuid id PK
    uuid school_id FK
    string host UK
  }
  memberships {
    uuid user_id FK
    uuid school_id FK
    string role
    string username
  }
  pages {
    uuid id PK
    uuid school_id FK
    json draft
    json published
  }
  posts {
    uuid id PK
    uuid school_id FK
    string status
    timestamp published_at
  }
  media {
    uuid id PK
    uuid school_id FK
    string provider
    string key
    int bytes
  }
  subscriptions {
    uuid id PK
    uuid school_id FK
    uuid plan_id FK
    date starts
    date ends
  }
```

ตารางข้อมูลโรงเรียน (ระยะ 4+): `academic_years`, `terms`, `classrooms`, `students`, `staff`, `subjects`, `enrollments`, `grades`

## 12. Docker และเซิร์ฟเวอร์

**ช่วงพัฒนา (Windows)** — Next.js รันบนเครื่อง (`npm run dev`), บริการอื่นใน Docker:

- `postgres:18-alpine` (พอร์ต **5433** — 5432 มี PostgreSQL ในเครื่องใช้อยู่) · `seaweedfs` S3 (พอร์ต 8333) · `mailpit` (profile `mail`)
- MinIO เลิกแจก Docker image แล้ว จึงใช้ SeaweedFS แทนตอนพัฒนา

**Production (VPS)** — `docker-compose.prod.yml`:

- `app` (Next.js standalone) · `postgres` · `caddy` · `backup` (rclone)

**VPS**: ยังไม่ได้เลือกผู้ให้บริการ — มีพื้นที่ 100 GB; ขอขั้นต่ำ **4 vCPU / 8 GB RAM / SSD-NVMe / มี snapshot**
100 GB พอสำหรับระบบ + ฐานข้อมูล แต่ **ไม่พอสำหรับไฟล์ของหลายร้อยโรงเรียน** → ใช้ R2/Drive เมื่อโตขึ้น

## 13. สำรองข้อมูล

- `backup` container + **rclone → Google Drive ของเจ้าของแพลตฟอร์ม** (OAuth ของบัญชีส่วนตัว — Service Account ใช้ไม่ได้กับ My Drive)
- **เข้ารหัสก่อนส่ง** (`rclone crypt` หรือ `age`) — เก็บกุญแจถอดรหัสใน password manager แยกอีกที่
- ทุกคืน: `pg_dump` + ไฟล์โหมด local (incremental); R2 sync รายเดือน
- Retention: รายวัน 14 · รายสัปดาห์ 8 · รายเดือน 12
- พื้นที่ Drive ฟรี 15 GB อาจไม่พอ → Google One เมื่อโตขึ้น
- **ทดสอบกู้คืนเดือนละครั้ง**; หน้าแอดมินใหญ่แสดงสถานะ + แจ้งเตือนเมื่อล้มเหลว

## 14. ความปลอดภัยและ PDPA

- RLS + Prisma extension กันข้อมูลข้ามโรงเรียน
- เข้ารหัสข้อมูลอ่อนไหว (เลขบัตรประชาชน, credentials ที่เก็บไฟล์)
- Audit log: การแก้ข้อมูลนักเรียน/เกรด, การสวมสิทธิ์ของแอดมินใหญ่
- 2FA สำหรับแอดมินใหญ่และแอดมินโรงเรียน
- ห้าม commit secrets และข้อมูลนักเรียนจริง (ดู `.gitignore`)
- นโยบายความเป็นส่วนตัว / คุกกี้ ต่อโรงเรียน

## 15. ลำดับการพัฒนา

```mermaid
flowchart TD
  P0[0. ตั้งโปรเจกต์ ✅<br/>Next 16 + Prisma 7 + Docker] --> P1
  P1[1. แกน multi-tenant ✅<br/>routing, auth, RLS, แอดมินใหญ่เพิ่มโรงเรียน] --> P2
  P2[2. เว็บโรงเรียน MVP + PWA ✅<br/>ธีม แม่แบบ ข่าว เกี่ยวกับ ติดต่อ เปิด/ปิดโมดูล<br/>manifest ไอคอน service worker] --> P3
  P3[3. ITA เอกสาร แกลเลอรี<br/>Storage adapter 3 โหมด] --> P4
  P4[4. การเงินแอดมินใหญ่ + โดเมน + backup<br/>→ เปิดให้บริการจริง] --> P5
  P5[5. Page builder Puck] --> P6
  P6[6. ข้อมูลกลาง + DMC import + user นักเรียน] --> P7
  P7[7. ทะเบียน / ปพ.] --> P8[8. งาน 4 ฝ่าย ทีละฝ่าย]
```

## 16. คำถามที่ยังเปิดอยู่

- [ ] ผู้ให้บริการ VPS และสเปก
- [ ] ชื่อโดเมนของแพลตฟอร์ม
- [ ] ไฟล์ตัวอย่าง DMC (ข้อมูลปลอม)
- [ ] ราคาและรายละเอียดแพ็กเกจ
- [ ] เกณฑ์ ITA ปีปัจจุบัน (จำนวนหัวข้อ O)
- [ ] เริ่มด้วย `platform-local` หรือ `platform-r2`

## 17. บันทึกการตัดสินใจ

| วันที่ | การตัดสินใจ |
|---|---|
| 1 ธ.ค. 2569 | v0.1 (Word) เว็บโรงเรียนเดียว — **ยกเลิก**, เก็บไว้ที่ `docs/archive/` |
| 1 ธ.ค. 2569 | เปลี่ยนเป็นแพลตฟอร์ม multi-tenant หลายร้อยโรงเรียน, แยกด้วยรหัสโรงเรียนใน URL, โดเมนใช้ redirect |
| 1 ธ.ค. 2569 | Next.js 16.4 + TS + Prisma 7.10.1 + PostgreSQL 18, Modular Monolith, ผู้พัฒนาคนเดียว |
| 1 ธ.ค. 2569 | เก็บเงินเอง มีหน้าการเงินในแอดมินใหญ่; นำเข้านักเรียนจาก DMC; นักเรียนล็อกอินด้วยเลขประจำตัว |
| 1 ธ.ค. 2569 | ธีม + ลากวาง (Puck) แบบบล็อก; Storage 3 โหมด + YouTube; backup เข้ารหัสไป Google Drive ของเจ้าของ |
| 1 ธ.ค. 2569 | ใช้ Git + GitHub private; แผนเป็น Markdown แทน Word |
| 1 ธ.ค. 2569 | คลังไอคอน Lucide (ISC) 109 แบบ + IconPicker + `/admin/icons`; หน้าเข้าสู่ระบบใหม่ (แบ่ง 2 ฝั่ง, กลับหน้าหลัก, แสดง/ซ่อนรหัส); ปุ่มเข้าระบบด่วนชั่วคราว (dev เท่านั้น) |
| 1 ธ.ค. 2569 | ระบบภาพกลาง (§8.1): ครอบภาพ, HEIC, GIF เคลื่อนไหว, ลบ GPS, preset; วางแผนเก็บภาพใน Drive 3 แบบ (§8.2) |
| 1 ธ.ค. 2569 | E2 เสร็จ: ฝังจากลิงก์ YouTube / Drive / Docs / Facebook (กดโหลด) / Maps |
| 1 ธ.ค. 2569 | ตัวเขียนข่าว: สี, จัดตำแหน่ง, ตาราง, กล่องลิงก์/รูป, คำบรรยายรูป, เก็บกวาดรูปที่ไม่ใช้ |
| 1 ธ.ค. 2569 | เลือก Tiptap (เฉพาะ MIT) — E1 เสร็จ: ตัวเขียนข่าวจัดรูปแบบ + รูปอัปโหลด/ลิงก์ |
| 1 ธ.ค. 2569 | หน้าคลังข่าวเป็นกริดการ์ด + เลขหน้า 12 ข่าว/หน้า; วางแผน section registry (§7.4) และ editor แบบบล็อก Tiptap (§7.5) — รอตัดสินใจ |
| 1 ธ.ค. 2569 | Navbar แถวเดียว + แฮมเบอร์เกอร์, ฟอนต์ 5 แบบ (ค่าเริ่มต้น Sarabun), ภาพป๊อปอัป, ยอดดู + ถูกใจ (§7.3) |
| 1 ธ.ค. 2569 | ระยะ 2 เสร็จ: ธีม 3 แบบ + สีประจำโรงเรียน, หน้าแรกจากส่วนที่เรียง/ซ่อนได้, ข่าว draft→pending→published/rejected, ตั้งค่าเว็บ, เปิด/ปิดระบบย่อย, เพิ่มครู, PWA (manifest/ไอคอน/service worker) |
| 1 ธ.ค. 2569 | เพิ่ม PWA รายโรงเรียนเข้าระยะ 2 (§7.1); Web Push ต่อยอดหลังระบบข่าว |
| 1 ธ.ค. 2569 | ระยะ 1 เสร็จ: Better Auth 1.7.29, username = `{รหัสโรงเรียน}_{ชื่อผู้ใช้}`, แอดมินใหญ่ล็อกอินด้วยอีเมล, RLS ผ่าน role `app_user` |
| 1 ธ.ค. 2569 | ระยะ 0 เสร็จ: Next 16.4.6 + Prisma 7.10.1 (adapter-pg) + Postgres 18 + SeaweedFS; ใช้ npm; `/api/health` ผ่าน |
