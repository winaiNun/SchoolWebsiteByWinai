import { headers } from "next/headers";
import { getSession } from "@/core/auth/session";
import { tenantDb, tenantTx } from "@/core/tenant/db";
import { getSchoolByCode } from "@/core/tenant/school";
import { DmcFileError, parseDmc } from "@/core/students/dmc-parse";
import { roundDate } from "@/core/students/dmc-import";
import { Prisma } from "@/generated/prisma/client";

const MAX_BYTES = 15 * 1024 * 1024;

// POST multipart { file } — parse a DMC export into a DRAFT import (school admins only). → { id }
export async function POST(req: Request, ctx: RouteContext<"/[schoolCode]/manage/students/import/upload">) {
  const h = await headers();
  const origin = h.get("origin");
  if (!origin || new URL(origin).host !== h.get("host")) return Response.json({ error: "forbidden" }, { status: 403 });

  const school = await getSchoolByCode((await ctx.params).schoolCode);
  const session = await getSession();
  if (!school || !session) return Response.json({ error: "กรุณาเข้าสู่ระบบใหม่" }, { status: 401 });
  const tdb = tenantDb(school.id);
  const member = await tdb.membership.findUnique({ where: { userId_schoolId: { userId: session.user.id, schoolId: school.id } }, select: { role: true } });
  if (member?.role !== "SCHOOL_ADMIN") return Response.json({ error: "เฉพาะแอดมินโรงเรียน" }, { status: 403 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "ไม่พบไฟล์" }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "ไฟล์ใหญ่เกิน 15 MB" }, { status: 400 });
  if (!/\.xlsx$/i.test(file.name)) return Response.json({ error: "ต้องเป็นไฟล์ .xlsx ที่ส่งออกจาก DMC" }, { status: 400 });

  try {
    const parsed = await parseDmc(Buffer.from(await file.arrayBuffer()), file.name);
    if (parsed.rows.length === 0) return Response.json({ error: "ไม่พบรายชื่อนักเรียนที่อ่านได้ในไฟล์" }, { status: 400 });
    const year = parsed.year ?? (parsed.reportDate ? Number(parsed.reportDate.slice(0, 4)) + 543 : 0);
    const round = parsed.round ?? 1;
    const id = await tenantTx(school.id, async (tx) => {
      // one draft at a time
      await tx.dmcImport.updateMany({ where: { status: "DRAFT" }, data: { status: "CANCELLED", rows: Prisma.DbNull } });
      const imp = await tx.dmcImport.create({
        data: {
          schoolId: school.id,
          year: year || 2500,
          round,
          dataDate: roundDate(year || 2500, round, parsed.reportDate),
          fileName: file.name.slice(0, 200),
          rows: parsed.rows,
          errors: parsed.errors,
          summary: { fileSchoolCode: parsed.fileSchoolCode, reportDate: parsed.reportDate, guessed: Boolean(parsed.year) },
          createdById: session.user.id,
        },
        select: { id: true },
      });
      return imp.id;
    });
    return Response.json({ id });
  } catch (e) {
    if (e instanceof DmcFileError) return Response.json({ error: e.message }, { status: 400 });
    console.error("dmc upload", e);
    return Response.json({ error: "อ่านไฟล์ไม่สำเร็จ" }, { status: 500 });
  }
}
