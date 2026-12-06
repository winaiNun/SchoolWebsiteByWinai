"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { submitWithoutReset } from "@/lib/form-submit";
import { confirmDialog } from "@/components/confirm-dialog";
import { ImageField } from "@/components/media/image-field";
import { AppIcon, type IconName } from "@/components/icons/registry";
import { ESERVICE_CATEGORIES, ESERVICE_COLORS, ESERVICE_ICON_CHOICES } from "@/core/e-services/meta";
import { deleteCentralEServiceAction, saveCentralEServiceAction, type CentralEServiceState } from "./actions";

export type CentralEServiceRow = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  iconType: "ICON" | "IMAGE";
  iconName: IconName;
  iconColor: string;
  iconKey: string | null;
  iconUrl: string | null;
  url: string;
  accessMode: "PUBLIC" | "AUTH_REQUIRED";
  openNewTab: boolean;
  active: boolean;
  schoolCount: number;
};

const field = "w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900";
const card = "rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900";

export function CentralEServiceManager({ items }: { items: CentralEServiceRow[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<CentralEServiceRow | "new" | null>(null);
  const [pending, start] = useTransition();

  return (
    <div className="flex flex-col gap-5">
      <div className="flex justify-end">
        {editing !== "new" && (
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            + เพิ่มบริการส่วนกลาง
          </button>
        )}
      </div>

      {editing && (
        <CentralForm
          key={editing === "new" ? "new" : editing.id}
          item={editing === "new" ? undefined : editing}
          onDone={() => {
            setEditing(null);
            router.refresh();
          }}
        />
      )}

      <div className={`${card} ${pending ? "opacity-60" : ""}`}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((it) => (
            <div
              key={it.id}
              className="flex items-start gap-3 rounded-xl border border-zinc-200 p-3 dark:border-zinc-800"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[24%] shadow-sm">
                {it.iconType === "IMAGE" && it.iconUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- central icon
                  <img src={it.iconUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span
                    className="flex h-full w-full items-center justify-center text-white"
                    style={{ backgroundColor: it.iconColor }}
                  >
                    <AppIcon name={it.iconName} className="h-6 w-6" />
                  </span>
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-sm">{it.title}</p>
                <p className="truncate text-xs text-zinc-500">{it.category} · {it.accessMode === "AUTH_REQUIRED" ? "🔒 ต้องล็อกอิน" : "สาธารณะ"}</p>
                <p className="truncate text-[11px] text-zinc-400">{it.url}</p>
                <div className="mt-2 flex items-center gap-2 text-xs">
                  <span className="text-zinc-500">ใช้แล้ว {it.schoolCount} แห่ง</span>
                  <button type="button" onClick={() => setEditing(it)} className="text-blue-700 hover:underline dark:text-blue-400">
                    แก้ไข
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!(await confirmDialog({ title: `ลบ “${it.title}”?`, message: "โรงเรียนที่ดึงไปใช้แล้วยังคงมีรายการของตัวเองอยู่", confirmText: "ลบ" }))) return;
                      start(async () => {
                        await deleteCentralEServiceAction(it.id);
                        router.refresh();
                      });
                    }}
                    className="text-red-600 hover:underline dark:text-red-400"
                  >
                    ลบ
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function CentralForm({ item, onDone }: { item?: CentralEServiceRow; onDone: () => void }) {
  const [state, action, pending] = useActionState<CentralEServiceState, FormData>(saveCentralEServiceAction, {});
  const [iconType, setIconType] = useState<"ICON" | "IMAGE">(item?.iconType ?? "ICON");
  const [iconName, setIconName] = useState<IconName>(item?.iconName ?? "globe");
  const [iconColor, setIconColor] = useState(item?.iconColor ?? "#2563eb");
  const [uploaded, setUploaded] = useState<{ key: string; url: string } | null>(
    item?.iconKey && item.iconUrl ? { key: item.iconKey, url: item.iconUrl } : null,
  );

  return (
    <form onSubmit={submitWithoutReset(action)} className={`${card} flex flex-col gap-4 border-blue-200 dark:border-blue-900`}>
      {item && <input type="hidden" name="id" value={item.id} />}
      <input type="hidden" name="iconType" value={iconType} />
      <input type="hidden" name="iconName" value={iconName} />
      <input type="hidden" name="iconColor" value={iconColor} />
      <input type="hidden" name="iconKey" value={uploaded?.key ?? ""} />

      <h2 className="font-semibold">{item ? "แก้ไขบริการส่วนกลาง" : "เพิ่มบริการ E-Service ส่วนกลาง"}</h2>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm">
          ชื่อบริการ *
          <input name="title" required maxLength={80} defaultValue={item?.title ?? ""} className={field} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          หมวดหมู่
          <select name="category" defaultValue={item?.category ?? ESERVICE_CATEGORIES[0]} className={field}>
            {ESERVICE_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          ลิงก์ปลายทาง (ภายในเช่น /orders, /manage/news หรือภายนอก https://...) *
          <input name="url" required maxLength={600} defaultValue={item?.url ?? ""} className={field} />
        </label>
        <label className="flex flex-col gap-1 text-sm sm:col-span-2">
          คำอธิบายสั้น ๆ
          <input name="description" maxLength={200} defaultValue={item?.description ?? ""} className={field} />
        </label>
        <label className="flex flex-col gap-1 text-sm">
          สิทธิ์การเข้าถึง
          <select name="accessMode" defaultValue={item?.accessMode ?? "PUBLIC"} className={field}>
            <option value="PUBLIC">สาธารณะ (เข้าได้ทันที)</option>
            <option value="AUTH_REQUIRED">ต้องเข้าสู่ระบบ (พาไปหน้าล็อกอินก่อน)</option>
          </select>
        </label>
        <div className="flex items-end gap-4 pb-2 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="openNewTab" defaultChecked={item?.openNewTab ?? false} /> เปิดแท็บใหม่
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="active" defaultChecked={item?.active ?? true} /> เปิดใช้งาน
          </label>
        </div>
      </div>

      <div className="space-y-3 rounded-xl bg-zinc-50 p-3.5 dark:bg-zinc-950">
        <div className="flex gap-2 text-sm">
          <button
            type="button"
            onClick={() => setIconType("ICON")}
            className={`rounded-lg border px-3 py-1.5 font-medium ${iconType === "ICON" ? "border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200" : "border-zinc-300 dark:border-zinc-700"}`}
          >
            ใช้ไอคอนในระบบ
          </button>
          <button
            type="button"
            onClick={() => setIconType("IMAGE")}
            className={`rounded-lg border px-3 py-1.5 font-medium ${iconType === "IMAGE" ? "border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200" : "border-zinc-300 dark:border-zinc-700"}`}
          >
            อัปโหลดรูปไอคอน (1:1)
          </button>
        </div>
        {iconType === "ICON" ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {ESERVICE_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => setIconColor(c.hex)}
                  className={`h-7 w-7 rounded-full ring-offset-2 ${iconColor === c.hex ? "ring-2 ring-blue-600" : ""}`}
                  style={{ backgroundColor: c.hex }}
                  title={c.name}
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {ESERVICE_ICON_CHOICES.map((ic) => (
                <button
                  key={ic.name}
                  type="button"
                  onClick={() => setIconName(ic.name)}
                  className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs ${iconName === ic.name ? "border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200" : "border-zinc-200 dark:border-zinc-800"}`}
                >
                  <AppIcon name={ic.name} className="h-4 w-4" />
                  {ic.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ImageField
            name=""
            label="อัปโหลดภาพไอคอน (1:1)"
            uploadUrl="/admin/upload"
            preset="centralEServiceIcon"
            initial={uploaded}
            value={uploaded}
            onChange={setUploaded}
            previewClassName="h-20 w-20 rounded-2xl object-cover"
          />
        )}
      </div>

      {state.error && <p className="text-sm text-red-600">{state.error}</p>}
      {state.ok && <p className="text-sm text-emerald-700">{state.ok}</p>}
      <div className="flex gap-2">
        <button disabled={pending} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60">
          {pending ? "กำลังบันทึก…" : "บันทึก"}
        </button>
        <button type="button" onClick={onDone} className="rounded-lg px-4 py-2 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">
          ปิด
        </button>
      </div>
    </form>
  );
}
