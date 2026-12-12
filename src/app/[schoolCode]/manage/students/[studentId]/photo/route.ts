import { deleteSchoolFile, QuotaError } from "@/core/files";
import { ImageError, parseCrop } from "@/core/media/images";
import { studentPhotoUrl, studentRouteAccess } from "@/core/students/access";
import { photoResponse, sameOrigin, saveStudentPhoto } from "@/core/students/photo";
import type { tenantDb } from "@/core/tenant/db";

// Student photo (PDPA §14/§19.7): private storage, served only to signed-in staff of the school.
// GET → image · POST multipart file+crop (admin) → { url, key, … } · DELETE (admin)

const UUID = /^[0-9a-f-]{36}$/i;

function findPerson(a: { tdb: ReturnType<typeof tenantDb> }, studentId: string) {
  if (!UUID.test(studentId)) return null;
  return a.tdb.student.findUnique({ where: { id: studentId }, select: { person: { select: { id: true, photoKey: true } } } });
}

export async function GET(_req: Request, ctx: RouteContext<"/[schoolCode]/manage/students/[studentId]/photo">) {
  const { schoolCode, studentId } = await ctx.params;
  const a = await studentRouteAccess(schoolCode, ["SCHOOL_ADMIN", "TEACHER"]);
  if ("error" in a) return a.error;
  const s = await findPerson(a, studentId);
  if (!s?.person.photoKey) return new Response("Not found", { status: 404 });
  return photoResponse(a.school.id, s.person.photoKey);
}

export async function POST(req: Request, ctx: RouteContext<"/[schoolCode]/manage/students/[studentId]/photo">) {
  if (!(await sameOrigin())) return Response.json({ error: "forbidden" }, { status: 403 });
  const { schoolCode, studentId } = await ctx.params;
  const a = await studentRouteAccess(schoolCode, ["SCHOOL_ADMIN"]);
  if ("error" in a) return a.error;
  const s = await findPerson(a, studentId);
  if (!s) return Response.json({ error: "ไม่พบนักเรียน" }, { status: 404 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "ไม่พบไฟล์" }, { status: 400 });
  try {
    const { key, img } = await saveStudentPhoto({
      tdb: a.tdb,
      schoolId: a.school.id,
      userId: a.session.user.id,
      studentId,
      personId: s.person.id,
      oldKey: s.person.photoKey,
      input: Buffer.from(await file.arrayBuffer()),
      crop: parseCrop(form?.get("crop")),
    });
    return Response.json({
      url: studentPhotoUrl(schoolCode, studentId, key),
      key,
      width: img.width,
      height: img.height,
      bytes: img.bytes,
      animated: false,
      originalBytes: file.size,
      sourceFormat: img.sourceFormat,
    });
  } catch (e) {
    return Response.json({ error: e instanceof ImageError || e instanceof QuotaError ? e.message : "ประมวลผลรูปไม่สำเร็จ" }, { status: 400 });
  }
}

export async function DELETE(_req: Request, ctx: RouteContext<"/[schoolCode]/manage/students/[studentId]/photo">) {
  if (!(await sameOrigin())) return Response.json({ error: "forbidden" }, { status: 403 });
  const { schoolCode, studentId } = await ctx.params;
  const a = await studentRouteAccess(schoolCode, ["SCHOOL_ADMIN"]);
  if ("error" in a) return a.error;
  const s = await findPerson(a, studentId);
  if (!s) return Response.json({ error: "ไม่พบนักเรียน" }, { status: 404 });
  if (s.person.photoKey) {
    await a.tdb.person.update({ where: { id: s.person.id }, data: { photoKey: null } });
    await a.tdb.auditLog.create({ data: { schoolId: a.school.id, userId: a.session.user.id, action: "student.photo.delete", detail: { studentId } } });
    await deleteSchoolFile(a.school.id, s.person.photoKey);
  }
  return Response.json({ ok: true });
}
