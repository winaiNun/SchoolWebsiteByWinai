# แพลตฟอร์มเว็บไซต์และระบบบริหารโรงเรียน (Multi-tenant)

แผนงานทั้งหมดอยู่ที่ [docs/PLAN.md](docs/PLAN.md)

## เทคโนโลยี

Next.js 16.4 · React 19 · TypeScript · Tailwind CSS 4 · Prisma 7.10.1 (`@prisma/adapter-pg`) · PostgreSQL 18 · S3-compatible storage (SeaweedFS ตอนพัฒนา / Cloudflare R2 ตอนใช้งานจริง)

## เริ่มพัฒนา (ครั้งแรก)

ต้องมี Node.js 24+ และ Docker Desktop

```powershell
npm install
copy .env.example .env      # แล้วใส่ APP_ENCRYPTION_KEY (คำสั่งสร้างอยู่ใน .env.example)
npm run db:up               # เปิด PostgreSQL (พอร์ต 5433) + SeaweedFS (พอร์ต 8333)
npm run db:migrate          # สร้างตาราง
npm run db:seed             # โรงเรียนทดสอบ 1000000001
npm run storage:init        # สร้าง bucket
npm run dev                 # http://localhost:3000
```

ตรวจสถานะ: http://localhost:3000/api/health ต้องได้ `"status":"ok"`

## คำสั่งที่ใช้บ่อย

| คำสั่ง | ทำอะไร |
|---|---|
| `npm run dev` | รันเว็บโหมดพัฒนา |
| `npm run db:up` / `db:down` | เปิด/ปิด container |
| `npm run db:migrate` | สร้าง migration จาก `prisma/schema.prisma` |
| `npm run db:studio` | ดูข้อมูลในฐานข้อมูลผ่านเบราว์เซอร์ |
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

- ห้าม commit `.env` และข้อมูลนักเรียนจริง (ดู `.gitignore`)
- ล็อกเวอร์ชันแพ็กเกจหลักไว้แบบตายตัว `npm i prisma` ตอนนี้จะได้ 8.0 RC ต้องระบุ `@7.10.1`
- Next.js 16 เปิด `cacheComponents` ไว้ ก่อนเขียนโค้ดส่วนดึงข้อมูลให้อ่าน `node_modules/next/dist/docs/`
