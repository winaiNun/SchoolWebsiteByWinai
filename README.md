# แพลตฟอร์มเว็บไซต์และระบบบริหารโรงเรียน (Multi-tenant)

แผนงานทั้งหมดอยู่ที่ [docs/PLAN.md](docs/PLAN.md)

## เทคโนโลยี

Next.js 16.4 · React 19 · TypeScript · Tailwind CSS 4 · Prisma 7.10.1 (`@prisma/adapter-pg`) · PostgreSQL 18 · S3-compatible storage (SeaweedFS ตอนพัฒนา / Cloudflare R2 ตอนใช้งานจริง)

## เริ่มพัฒนา (ครั้งแรก)

ต้องมี Node.js 24+ และ Docker Desktop

```powershell
npm install
copy .env.example .env      # แล้วใส่ APP_ENCRYPTION_KEY, BETTER_AUTH_SECRET, SEED_*_PASSWORD (คำสั่งสร้างอยู่ใน .env.example)
npm run db:up               # เปิด PostgreSQL (พอร์ต 5433) + SeaweedFS (พอร์ต 8333)
npm run db:migrate          # สร้างตาราง
npm run db:seed             # โรงเรียนทดสอบ 1000000001 + แอดมินใหญ่ + แอดมินโรงเรียน (ค่าจาก SEED_* ใน .env)
npm run storage:init        # สร้าง bucket
npm run dev                 # http://localhost:3000
```

ตรวจสถานะ: http://localhost:3000/api/health ต้องได้ `"status":"ok"`

## หน้าที่ใช้ทดสอบ

| URL | ใคร | ล็อกอินด้วย |
|---|---|---|
| `/admin` | แอดมินใหญ่ | `SEED_SUPERADMIN_EMAIL` / `SEED_SUPERADMIN_PASSWORD` |
| `/1000000001` | หน้าเว็บโรงเรียน (สาธารณะ) | – |
| `/1000000001/login` → `/manage` | แอดมินโรงเรียน | ชื่อผู้ใช้ `admin` / `SEED_SCHOOL_ADMIN_PASSWORD` |
| `/1000000001/manage/users` | แอดมินโรงเรียนเพิ่มบัญชีครู | – |

หลังบ้านโรงเรียน: ภาพรวม · ข่าว (ครูส่งขออนุมัติ → แอดมินอนุมัติ/ส่งกลับ) · ตั้งค่าเว็บไซต์ (ธีม สี โลโก้ เรียงส่วนหน้าแรก ข้อมูลติดต่อ) · ระบบย่อย · ผู้ใช้

PWA: แต่ละโรงเรียนมี `/{code}/manifest.webmanifest`, ไอคอน `/{code}/app-icon/192|512|maskable` และ service worker `/sw.js` (scope `/{code}`) — ทดสอบการติดตั้งบนมือถือจริงต้องใช้ HTTPS

ชื่อผู้ใช้ในโรงเรียนเก็บจริงเป็น `{รหัสโรงเรียน}_{ชื่อผู้ใช้}` หน้าล็อกอินเติมรหัสโรงเรียนจาก URL ให้ ผู้ใช้จึงพิมพ์แค่ชื่อผู้ใช้

### ปุ่มทดสอบ (ชั่วคราว)

ตั้ง `DEV_QUICK_LOGIN=1` ใน `.env` แล้วรัน `npm run dev` → หน้าเข้าสู่ระบบมีปุ่ม "เข้าระบบด่วน" (แอดมินโรงเรียน / ครู / แอดมินใหญ่) และเว็บโรงเรียนมีปุ่มลอย "ทดสอบ: เข้าหลังบ้าน" — ใช้บัญชีจาก `SEED_*` และ **ไม่ทำงานใน production build** · วิธีลบออกเขียนไว้ใน `src/core/auth/dev.ts`

### ไอคอน

ใช้คลังไอคอนที่คัดไว้ (Lucide): `<AppIcon name="news" />`, ให้ผู้ใช้เลือกด้วย `<IconPicker />` · ดูทั้งหมดที่ `/admin/icons` · โลโก้แบรนด์อยู่ใน `src/components/icons/brand-icons.tsx`

## คำสั่งที่ใช้บ่อย

| คำสั่ง | ทำอะไร |
|---|---|
| `npm run dev` | รันเว็บโหมดพัฒนา |
| `npm run db:up` / `db:down` | เปิด/ปิด container |
| `npm run db:migrate` | สร้าง migration จาก `prisma/schema.prisma` |
| `npm run db:studio` | ดูข้อมูลในฐานข้อมูลผ่านเบราว์เซอร์ |
| `npm run db:rls-check` | ทดสอบว่า RLS กันข้อมูลข้ามโรงเรียนได้ |
| `npm run storage:cleanup` | หารูปในเนื้อหาข่าวที่ไม่มีข่าวไหนใช้ (dry run) — เพิ่ม `-- --apply` เพื่อลบ |
| `npm run db:seed:news` | ข่าวตัวอย่าง 8 ข่าวพร้อมรูปปกกราฟิก ให้โรงเรียนทดสอบ 1000000001 (รันซ้ำได้) |
| `npm run labels:check` | ตรวจว่า key ข้อความที่ใช้ในโค้ดตรงกับ registry (`src/core/site/labels.ts`) |
| `npm run typecheck` / `lint` / `build` | ตรวจโค้ดและ build |
| `docker compose --profile mail up -d` | เปิด Mailpit (http://localhost:8025) |

## โครงสร้าง

```
docker-compose.yml        บริการตอนพัฒนา
docker/seaweedfs/         ค่า S3 สำหรับพัฒนา (คีย์ทดสอบเท่านั้น)
prisma/                   schema, migrations, seed
prisma.config.ts          ค่า Prisma 7 (URL ฐานข้อมูลอ่านจาก .env)
src/app/                  หน้าเว็บและ API (App Router)
src/lib/                  db, s3 client
src/generated/prisma/     Prisma Client (สร้างอัตโนมัติ ไม่ commit)
scripts/                  สคริปต์ช่วยงาน
docs/                     แผนและเอกสาร
```

## ข้อควรระวัง

- แอปต่อฐานข้อมูลด้วย `app_user` (โดน RLS) ส่วน migrate/seed ใช้ `MIGRATE_DATABASE_URL` (เจ้าของตาราง) — ถ้าลบ volume ของ postgres ต้องรัน migrate, seed และ `storage:init` ใหม่
- หลังแก้ `schema.prisma` + `db:generate` ให้รีสตาร์ท `npm run dev` (Prisma client เก่าค้างอยู่ในหน่วยความจำ)
- ห้าม commit `.env` และข้อมูลนักเรียนจริง (ดู `.gitignore`)
- ล็อกเวอร์ชันแพ็กเกจหลักไว้แบบตายตัว `npm i prisma` ตอนนี้จะได้ 8.0 RC ต้องระบุ `@7.10.1`
- Next.js 16 เปิด `cacheComponents` ไว้ ก่อนเขียนโค้ดส่วนดึงข้อมูลให้อ่าน `node_modules/next/dist/docs/`
