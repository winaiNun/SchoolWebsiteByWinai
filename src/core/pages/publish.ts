import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { snapshotOf, type PageSnapshot } from "./index";

type Tx = Prisma.TransactionClient;

export const KEEP_REVISIONS = 20;
export const PAGES_MODULE = "pages";

/**
 * Makes `snapshot` the version visitors see: writes it as `published`, keeps a revision (newest 20),
 * clears any copy waiting for approval and closes its request. Used by the admin's "publish" and by
 * approving a teacher's submission, so both leave the same trail.
 */
export async function publishSnapshot(tx: Tx, a: { schoolId: string; pageId: string; snapshot: PageSnapshot; userId: string; working: PageSnapshot }) {
  const json = a.snapshot as unknown as Prisma.InputJsonValue;
  await tx.page.update({
    where: { id: a.pageId },
    data: {
      published: json,
      publishedAt: new Date(),
      dirty: JSON.stringify(a.working) !== JSON.stringify(a.snapshot),
      submitted: Prisma.DbNull,
      submittedAt: null,
      submittedById: null,
    },
  });
  await tx.pageRevision.create({ data: { schoolId: a.schoolId, pageId: a.pageId, snapshot: json, createdById: a.userId } });
  const old = await tx.pageRevision.findMany({ where: { pageId: a.pageId }, orderBy: { createdAt: "desc" }, skip: KEEP_REVISIONS, select: { id: true } });
  if (old.length) await tx.pageRevision.deleteMany({ where: { id: { in: old.map((r) => r.id) } } });
  await tx.approval.updateMany({ where: { schoolId: a.schoolId, module: PAGES_MODULE, refId: a.pageId, status: "PENDING" }, data: { status: "CANCELLED" } });
}

/** Approvals core handler (module "pages"): approve → publish the copy the teacher sent; reject → drop it. */
export async function decidePageApproval(tx: Tx, approval: { schoolId: string; refId: string; status: string; decidedById: string | null }) {
  const page = await tx.page.findFirst({ where: { id: approval.refId, schoolId: approval.schoolId } });
  if (!page?.submitted) return;
  if (approval.status === "APPROVED") {
    await publishSnapshot(tx, { schoolId: approval.schoolId, pageId: page.id, snapshot: page.submitted as PageSnapshot, userId: approval.decidedById ?? page.submittedById ?? "", working: snapshotOf(page) });
  } else {
    await tx.page.update({ where: { id: page.id }, data: { submitted: Prisma.DbNull, submittedAt: null, submittedById: null } });
  }
}
