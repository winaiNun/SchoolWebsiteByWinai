"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSchoolMember } from "@/core/auth/session";
import { tenantDb, tenantTx } from "@/core/tenant/db";
import { refreshSite } from "@/core/tenant/cache";
import { LEADERSHIP, UNIT_KIND, UNIT_ROLE, newJoinCode, normalizeChart, type LeadershipKey, type UnitKindKey, type UnitRoleKey } from "@/core/staff/meta";
import { deleteSchoolFile } from "@/core/files";

export type StaffState = { ok?: string; error?: string };
const UUID = /^[0-9a-f-]{36}$/i;
const admin = (code: string) => requireSchoolMember(code, ["SCHOOL_ADMIN"]);
const str = (form: FormData, k: string, max: number) => String(form.get(k) ?? "").trim().slice(0, max);
const opt = (form: FormData, k: string, max: number) => str(form, k, max) || null;

async function done(schoolCode: string, path = "") {
  await refreshSite(schoolCode);
  revalidatePath(`/${schoolCode}/manage/staff${path}`);
}

/* ---------- registration approvals ---------- */

export async function decideRegistration(schoolCode: string, form: FormData) {
  const { school, session } = await admin(schoolCode);
  const id = String(form.get("id") ?? "");
  const approve = form.get("decision") === "approve";
  if (!UUID.test(id)) return;
  await tenantTx(school.id, async (tx) => {
    const s = await tx.staff.findFirst({ where: { id, status: "PENDING" }, select: { id: true, personId: true, userId: true } });
    if (!s) return;
    if (approve) {
      await tx.staff.update({ where: { id }, data: { status: "ACTIVE", approvedById: session.user.id } });
      if (s.userId) await tx.membership.upsert({ where: { userId_schoolId: { userId: s.userId, schoolId: school.id } }, create: { userId: s.userId, schoolId: school.id, role: "TEACHER" }, update: {} });
    } else {
      await tx.person.delete({ where: { id: s.personId } }); // cascades the staff row
      // the account was made only for this registration and has no membership anywhere
      if (s.userId && (await tx.membership.count({ where: { userId: s.userId } })) === 0) await tx.user.delete({ where: { id: s.userId } }).catch(() => null);
    }
    await tx.auditLog.create({ data: { schoolId: school.id, userId: session.user.id, action: approve ? "staff.approve" : "staff.reject", detail: { staffId: id } } });
  });
  await done(schoolCode);
}

/* ---------- staff ---------- */

export async function saveStaff(schoolCode: string, _prev: StaffState, form: FormData): Promise<StaffState> {
  const { school, session } = await admin(schoolCode);
  const id = String(form.get("id") ?? "");
  const firstName = str(form, "firstName", 80);
  const lastName = str(form, "lastName", 80);
  const position = str(form, "position", 80);
  if (!firstName || !lastName || !position) return { error: "กรุณากรอกชื่อ นามสกุล และตำแหน่ง" };
  const leadershipRaw = String(form.get("leadership") ?? "NONE");
  const leadership = (leadershipRaw in LEADERSHIP ? leadershipRaw : "NONE") as LeadershipKey;
  const statusRaw = String(form.get("status") ?? "ACTIVE");
  const photoKey = opt(form, "photoKey", 200);
  if (photoKey && !photoKey.startsWith("people/")) return { error: "รูปไม่ถูกต้อง" };
  const sortOrder = Math.max(-9999, Math.min(9999, Math.round(Number(form.get("sortOrder")) || 0)));

  // unit roles: unit_<id> = HEAD | DEPUTY | MEMBER | ""
  const units: { unitId: string; role: UnitRoleKey }[] = [];
  for (const [k, v] of form.entries()) {
    if (!k.startsWith("unit_")) continue;
    const unitId = k.slice(5);
    if (UUID.test(unitId) && typeof v === "string" && v in UNIT_ROLE) units.push({ unitId, role: v as UnitRoleKey });
  }

  const person = { prefix: opt(form, "prefix", 30), firstName, lastName, gender: form.get("gender") === "MALE" ? ("MALE" as const) : form.get("gender") === "FEMALE" ? ("FEMALE" as const) : null };
  const job = {
    position,
    standing: opt(form, "standing", 60),
    leadership,
    leadershipTitle: leadership === "NONE" ? null : opt(form, "leadershipTitle", 120),
    major: opt(form, "major", 80),
    education: opt(form, "education", 120),
    phone: opt(form, "phone", 30),
    email: opt(form, "email", 120),
    showContact: form.get("showContact") === "on",
    showInDirectory: form.get("showInDirectory") === "on",
    photoKey,
    sortOrder,
  };

  let oldPhoto: string | null = null;
  const savedId = await tenantTx(school.id, async (tx) => {
    let staffId = id;
    if (UUID.test(id)) {
      const s = await tx.staff.findUnique({ where: { id }, select: { personId: true, userId: true, status: true, photoKey: true } });
      if (!s) return null;
      oldPhoto = s.photoKey !== photoKey ? s.photoKey : null;
      const status = s.status === "PENDING" ? "PENDING" : statusRaw === "INACTIVE" ? "INACTIVE" : "ACTIVE";
      await tx.person.update({ where: { id: s.personId }, data: person });
      await tx.staff.update({ where: { id }, data: { ...job, status } });

      // Safe offboarding: keep staff & person history (for news/audit/ปพ.), revoke school login access
      if (s.userId && status === "INACTIVE" && s.status !== "INACTIVE") {
        const revoked = await tx.membership.deleteMany({
          where: { userId: s.userId, schoolId: school.id, role: "TEACHER" },
        });
        if (revoked.count > 0) {
          await tx.session.deleteMany({ where: { userId: s.userId } });
          await tx.auditLog.create({
            data: { schoolId: school.id, userId: session.user.id, action: "staff.deactivate", detail: { staffId: id, revokedLogin: true } },
          });
        }
      } else if (s.userId && status === "ACTIVE" && s.status === "INACTIVE") {
        await tx.membership.upsert({
          where: { userId_schoolId: { userId: s.userId, schoolId: school.id } },
          create: { userId: s.userId, schoolId: school.id, role: "TEACHER" },
          update: {},
        });
        await tx.auditLog.create({
          data: { schoolId: school.id, userId: session.user.id, action: "staff.reactivate", detail: { staffId: id } },
        });
      }
    } else {
      const p = await tx.person.create({ data: { schoolId: school.id, ...person } });
      staffId = (await tx.staff.create({ data: { schoolId: school.id, personId: p.id, ...job, status: "ACTIVE" } })).id;
    }
    const validUnits = new Set((await tx.orgUnit.findMany({ select: { id: true } })).map((u) => u.id));
    const keep = units.filter((u) => validUnits.has(u.unitId));
    await tx.staffAssignment.deleteMany({ where: { staffId, unitId: { notIn: keep.map((u) => u.unitId) } } });
    for (const u of keep)
      await tx.staffAssignment.upsert({
        where: { staffId_unitId: { staffId, unitId: u.unitId } },
        create: { schoolId: school.id, staffId, unitId: u.unitId, role: u.role },
        update: { role: u.role },
      });
    await tx.auditLog.create({ data: { schoolId: school.id, userId: session.user.id, action: id ? "staff.update" : "staff.create", detail: { staffId } } });
    return staffId;
  });
  if (!savedId) return { error: "ไม่พบบุคลากร" };
  if (oldPhoto) await deleteSchoolFile(school.id, oldPhoto);
  await done(schoolCode);
  if (!UUID.test(id)) redirect(`/${schoolCode}/manage/staff/${savedId}?created=1`);
  return { ok: "บันทึกแล้ว" };
}

export async function deleteStaff(schoolCode: string, form: FormData) {
  const { school, session } = await admin(schoolCode);
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  const result = await tenantTx(school.id, async (tx) => {
    const s = await tx.staff.findUnique({ where: { id }, select: { personId: true, userId: true, photoKey: true } });
    if (!s) return { status: "missing" as const };
    // Smart Delete Guard: protect staff linked to an account so news/orders/audit/ปพ. history is never broken
    if (s.userId) return { status: "blocked" as const };
    await tx.person.delete({ where: { id: s.personId } }); // cascades staff + assignments
    await tx.auditLog.create({ data: { schoolId: school.id, userId: session.user.id, action: "staff.delete", detail: { staffId: id } } });
    return { status: "deleted" as const, photo: s.photoKey };
  });
  if (result.status === "blocked") redirect(`/${schoolCode}/manage/staff/${id}?blocked=1`);
  if (result.status === "deleted" && result.photo) await deleteSchoolFile(school.id, result.photo);
  await done(schoolCode);
  redirect(`/${schoolCode}/manage/staff`);
}

/* ---------- units (กลุ่ม / ฝ่าย) ---------- */

export async function saveUnit(schoolCode: string, form: FormData) {
  const { school } = await admin(schoolCode);
  const id = String(form.get("id") ?? "");
  const name = str(form, "name", 120);
  const kindRaw = String(form.get("kind") ?? "OTHER");
  const kind = (kindRaw in UNIT_KIND ? kindRaw : "OTHER") as UnitKindKey;
  if (!name) return;
  const tdb = tenantDb(school.id);
  if (UUID.test(id)) await tdb.orgUnit.updateMany({ where: { id }, data: { name, kind, description: opt(form, "description", 300) } });
  else {
    const last = await tdb.orgUnit.aggregate({ _max: { sortOrder: true } });
    await tdb.orgUnit.create({ data: { schoolId: school.id, name, kind, description: opt(form, "description", 300), sortOrder: (last._max.sortOrder ?? 0) + 1 } });
  }
  await done(schoolCode, "/units");
}

export async function deleteUnit(schoolCode: string, form: FormData) {
  const { school } = await admin(schoolCode);
  const id = String(form.get("id") ?? "");
  if (!UUID.test(id)) return;
  await tenantDb(school.id).orgUnit.deleteMany({ where: { id } });
  await done(schoolCode, "/units");
}

/** Swap with the neighbour (within the same kind) — order of groups in the directory and chart. */
export async function moveUnit(schoolCode: string, form: FormData) {
  const { school } = await admin(schoolCode);
  const id = String(form.get("id") ?? "");
  const up = form.get("dir") === "up";
  if (!UUID.test(id)) return;
  await tenantTx(school.id, async (tx) => {
    const all = await tx.orgUnit.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true, kind: true } });
    const i = all.findIndex((u) => u.id === id);
    if (i < 0) return;
    const same = all.filter((u) => u.kind === all[i].kind);
    const j = same.findIndex((u) => u.id === id) + (up ? -1 : 1);
    if (j < 0 || j >= same.length) return;
    const k = all.findIndex((u) => u.id === same[j].id);
    [all[i], all[k]] = [all[k], all[i]];
    for (const [n, u] of all.entries()) await tx.orgUnit.update({ where: { id: u.id }, data: { sortOrder: n + 1 } });
  });
  await done(schoolCode, "/units");
}

/** Move a person up/down among people of the same leadership tier (or same unit for heads). */
export async function moveStaff(schoolCode: string, form: FormData) {
  const { school } = await admin(schoolCode);
  const id = String(form.get("id") ?? "");
  const up = form.get("dir") === "up";
  if (!UUID.test(id)) return;
  await tenantTx(school.id, async (tx) => {
    const me = await tx.staff.findUnique({ where: { id }, select: { leadership: true } });
    if (!me) return;
    const peers = await tx.staff.findMany({ where: { leadership: me.leadership, status: { not: "PENDING" } }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true } });
    const i = peers.findIndex((p) => p.id === id);
    const j = i + (up ? -1 : 1);
    if (i < 0 || j < 0 || j >= peers.length) return;
    [peers[i], peers[j]] = [peers[j], peers[i]];
    for (const [n, p] of peers.entries()) await tx.staff.update({ where: { id: p.id }, data: { sortOrder: n + 1 } });
  });
  await done(schoolCode, "/settings");
}

/* ---------- settings: join code + chart ---------- */

export async function saveJoin(schoolCode: string, form: FormData) {
  const { school, session } = await admin(schoolCode);
  const op = String(form.get("op") ?? "");
  const tdb = tenantDb(school.id);
  const data =
    op === "new" ? { staffJoinCode: newJoinCode() } : op === "off" ? { staffJoinCode: null } : op === "approval" ? { staffJoinApproval: form.get("approval") === "on" } : null;
  if (!data) return;
  await tdb.schoolSettings.upsert({ where: { schoolId: school.id }, create: { schoolId: school.id, ...data }, update: data });
  await tdb.auditLog.create({ data: { schoolId: school.id, userId: session.user.id, action: "staff.joinSettings", detail: { op } } });
  revalidatePath(`/${schoolCode}/manage/staff/settings`);
}

export async function saveChart(schoolCode: string, _prev: StaffState, form: FormData): Promise<StaffState> {
  const { school } = await admin(schoolCode);
  const rows = normalizeChart(
    form.getAll("tier").map((t) => ({ tier: String(t), columns: Number(form.get(`cols_${t}`)), enabled: form.get(`on_${t}`) === "on" })),
  );
  await tenantDb(school.id).schoolSettings.upsert({ where: { schoolId: school.id }, create: { schoolId: school.id, orgChart: rows }, update: { orgChart: rows } });
  await done(schoolCode, "/settings");
  return { ok: "บันทึกผังโครงสร้างแล้ว" };
}
