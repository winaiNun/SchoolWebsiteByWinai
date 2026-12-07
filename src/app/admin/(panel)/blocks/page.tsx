import { Suspense } from "react";
import { requireSuperAdmin } from "@/core/auth/session";
import { platformDb } from "@/core/tenant/db";
import { PageHeader } from "@/components/backoffice/page-header";
import { isBlockKind, resolveBlockImageUrl, type ContentBlockView, type ImageLinksConfig } from "@/core/blocks/meta";
import { CentralBlocksManager } from "./central-blocks-manager";

export default function AdminCentralBlocksPage() {
  return (
    <Suspense fallback={<p className="p-6 text-sm text-zinc-500">กำลังโหลดคลังบล็อกตกแต่งกลาง…</p>}>
      <CentralBlocksContent />
    </Suspense>
  );
}

async function CentralBlocksContent() {
  await requireSuperAdmin();
  const rows = await platformDb().centralContentBlock.findMany({
    orderBy: [{ sortOrder: "asc" }, { updatedAt: "desc" }],
  });

  const blocks = rows
    .filter((r) => isBlockKind(r.kind))
    .map((r) => {
      const rawCfg = (r.config && typeof r.config === "object" ? r.config : {}) as Record<string, unknown>;
      let config = rawCfg as unknown as ContentBlockView["config"];
      if (r.kind === "IMAGE_LINKS") {
        const imgCfg = rawCfg as unknown as ImageLinksConfig;
        config = {
          ...imgCfg,
          cols: imgCfg.cols || 3,
          items: Array.isArray(imgCfg.items)
            ? imgCfg.items.map((it) => ({ ...it, imageUrl: resolveBlockImageUrl(it.imageKey) }))
            : [],
        };
      }
      return {
        id: r.id,
        kind: r.kind as ContentBlockView["kind"],
        name: r.name,
        category: r.category,
        description: r.description ?? "",
        style: r.style,
        published: r.published,
        config,
      };
    });

  return (
    <div className="max-w-6xl space-y-6">
      <PageHeader
        title="บล็อกตกแต่งกลาง (Platform Hub)"
        description="สร้างบล็อกภาพลิงก์ ปุ่มโฆษณา ตัวอักษรแอนิเมต และวิดีโอ YouTube จากส่วนกลาง เพื่อให้ทุกโรงเรียนและเขตพื้นที่กดดึงไปใช้งานได้ทันทีในคลิกเดียว"
      />
      <CentralBlocksManager blocks={blocks} />
    </div>
  );
}
