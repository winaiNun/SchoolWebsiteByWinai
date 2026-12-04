import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { tenantDb, tenantTx } from "@/core/tenant/db";
import { isModuleKey, MODULES, type ModuleKey } from "@/core/site/modules";
import { decidePageApproval, PAGES_MODULE } from "@/core/pages/publish";

/**
 * Approvals core (PLAN §18.5): one shared "ask → approve / reject" flow and one inbox, so new modules
 * (PA plans, leave requests, documents…) don't each build their own. A module asks with
 * requestApproval() and reacts to the decision with a handler in APPROVAL_HANDLERS.
 * Modules that already keep their own status (news PENDING, staff registration) appear in the
 * inbox through PENDING_PROVIDERS instead.
 */

type Role = "SCHOOL_ADMIN" | "TEACHER" | "STUDENT";
type Tx = Prisma.TransactionClient;
type ApprovalRow = Prisma.ApprovalGetPayload<object>;

export async function requestApproval(
  tx: Tx,
  a: { schoolId: string; module: string; refId: string; title: string; href?: string; requestedById?: string | null; approverId?: string | null; approverRole?: Role },
) {
  // one open request per record
  await tx.approval.updateMany({ where: { schoolId: a.schoolId, module: a.module, refId: a.refId, status: "PENDING" }, data: { status: "CANCELLED" } });
  return tx.approval.create({
    data: {
      schoolId: a.schoolId,
      module: a.module.slice(0, 40),
      refId: a.refId.slice(0, 60),
      title: a.title.slice(0, 200),
      href: a.href?.slice(0, 300) ?? null,
      requestedById: a.requestedById ?? null,
      approverId: a.approverId ?? null,
      approverRole: a.approverRole ?? "SCHOOL_ADMIN",
    },
  });
}

/** Called inside the decision transaction so the module's own record changes together with it. */
export const APPROVAL_HANDLERS: Partial<Record<string, (tx: Tx, approval: ApprovalRow) => Promise<void>>> = {
  [PAGES_MODULE]: decidePageApproval,
};

/** Modules whose approval changes what visitors see — the caller refreshes the site cache after deciding. */
export const SITE_VISIBLE_APPROVALS = new Set<string>([PAGES_MODULE]);

export function canDecide(a: Pick<ApprovalRow, "approverId" | "approverRole" | "requestedById">, userId: string, role: Role) {
  if (a.requestedById === userId && role !== "SCHOOL_ADMIN") return false; // no self-approval
  return a.approverId ? a.approverId === userId || role === "SCHOOL_ADMIN" : a.approverRole === role || role === "SCHOOL_ADMIN";
}

export async function decideApproval(schoolId: string, id: string, userId: string, role: Role, approve: boolean, comment?: string) {
  return tenantTx(schoolId, async (tx) => {
    const a = await tx.approval.findFirst({ where: { id, schoolId } });
    if (!a || a.status !== "PENDING") return { error: "รายการนี้ถูกตัดสินไปแล้วหรือไม่มีอยู่" };
    if (!canDecide(a, userId, role)) return { error: "คุณไม่มีสิทธิ์อนุมัติรายการนี้" };
    const done = await tx.approval.update({
      where: { id },
      data: { status: approve ? "APPROVED" : "REJECTED", decidedById: userId, decidedAt: new Date(), comment: comment?.trim().slice(0, 1000) || null },
    });
    await APPROVAL_HANDLERS[a.module]?.(tx, done);
    await tx.auditLog.create({ data: { schoolId, userId, action: approve ? "approval.approve" : "approval.reject", detail: { id, module: a.module, refId: a.refId } } });
    return { ok: true as const, module: a.module };
  });
}

/* ---------------- inbox ---------------- */

export type InboxGroup = { key: string; title: string; icon: "news" | "directory" | "approved"; count: number; href: string; items: { id: string; title: string; detail?: string; href?: string; at: Date; decidable?: boolean }[] };

type Ctx = { schoolId: string; code: string; userId: string; role: Role; modules: Record<ModuleKey, boolean> };

/** Modules with their own pending status. Add one entry per module that has work waiting. */
const PENDING_PROVIDERS: ((c: Ctx) => Promise<InboxGroup | null>)[] = [
  async (c) => {
    if (!c.modules.news || c.role === "STUDENT") return null;
    const where = { status: "PENDING" as const, ...(c.role === "SCHOOL_ADMIN" ? {} : { authorId: c.userId }) };
    const db = tenantDb(c.schoolId);
    const [count, rows] = await Promise.all([db.post.count({ where }), db.post.findMany({ where, orderBy: { updatedAt: "asc" }, take: 5, select: { id: true, title: true, updatedAt: true, author: { select: { name: true } } } })]);
    return {
      key: "news",
      title: c.role === "SCHOOL_ADMIN" ? "ข่าวรอตรวจ" : "ข่าวของคุณที่รอตรวจ",
      icon: "news",
      count,
      href: `/${c.code}/manage/news?status=PENDING`,
      items: rows.map((p) => ({ id: p.id, title: p.title, detail: p.author.name, href: `/${c.code}/manage/news/${p.id}`, at: p.updatedAt })),
    };
  },
  async (c) => {
    if (!c.modules.staff || c.role !== "SCHOOL_ADMIN") return null;
    const db = tenantDb(c.schoolId);
    const where = { status: "PENDING" as const };
    const [count, rows] = await Promise.all([
      db.staff.count({ where }),
      db.staff.findMany({ where, orderBy: { registeredAt: "asc" }, take: 5, select: { id: true, position: true, registeredAt: true, createdAt: true, person: { select: { prefix: true, firstName: true, lastName: true } } } }),
    ]);
    return {
      key: "staff",
      title: "บุคลากรลงทะเบียนรออนุมัติ",
      icon: "directory",
      count,
      href: `/${c.code}/manage/staff`,
      items: rows.map((s) => ({ id: s.id, title: `${s.person.prefix ?? ""}${s.person.firstName} ${s.person.lastName}`, detail: s.position, href: `/${c.code}/manage/staff`, at: s.registeredAt ?? s.createdAt })),
    };
  },
];

async function genericGroup(c: Ctx): Promise<InboxGroup | null> {
  if (c.role === "STUDENT") return null;
  const db = tenantDb(c.schoolId);
  const rows = await db.approval.findMany({
    where: { status: "PENDING", ...(c.role === "SCHOOL_ADMIN" ? {} : { OR: [{ approverId: c.userId }, { approverId: null, approverRole: c.role }] }) },
    orderBy: { createdAt: "asc" },
    take: 50,
  });
  const mine = rows.filter((a) => canDecide(a, c.userId, c.role));
  return {
    key: "approvals",
    title: "คำขออนุมัติอื่น ๆ",
    icon: "approved",
    count: mine.length,
    href: `/${c.code}/manage/approvals`,
    items: mine.map((a) => ({ id: a.id, title: a.title, detail: isModuleKey(a.module) ? MODULES[a.module].label : a.module, href: a.href ?? undefined, at: a.createdAt, decidable: true })),
  };
}

export async function approvalInbox(c: Ctx) {
  const groups = (await Promise.all([...PENDING_PROVIDERS.map((p) => p(c)), genericGroup(c)])).filter((g): g is InboxGroup => !!g && g.count > 0);
  return { groups, total: groups.reduce((n, g) => n + g.count, 0) };
}
