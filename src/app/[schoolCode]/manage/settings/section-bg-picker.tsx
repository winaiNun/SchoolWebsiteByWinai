"use client";

import { ImageField } from "@/components/media/image-field";
import { mediaUrl } from "@/core/site/urls";
import { BG_COLORS, BG_OVERLAYS, BG_PATTERNS, BG_STYLES, bgIsDark, type BgColor, type BgOverlay, type BgPattern, type BgStyle, type SectionBg } from "@/core/site/sections";

/**
 * Background of one page section (§7.4): style → colour / pattern / picture → width, with a live
 * preview drawn by the same CSS classes as the site (inside a `.site` wrapper with the school colour).
 */
export function SectionBgPicker({
  schoolCode,
  brand,
  value,
  onChange,
}: {
  schoolCode: string;
  brand: string;
  value: SectionBg | undefined;
  onChange: (v: SectionBg | undefined) => void;
}) {
  const style: BgStyle = value?.style ?? "none";
  const color: BgColor = value?.color ?? "brand";
  type Draft = Omit<SectionBg, "style"> & { style: BgStyle };
  const set = (patch: Partial<Draft>) => {
    const next: Draft = { ...(value ?? { style: "soft", color: "brand", width: "full" }), ...patch };
    if (next.style === "none") return onChange(undefined);
    if (next.style === "pattern" && !next.pattern) next.pattern = "dots";
    if (next.style === "image" && !next.overlay) next.overlay = "light";
    onChange(next as SectionBg);
  };
  const chip = (on: boolean) =>
    `rounded-full border px-3 py-1 text-xs transition-colors ${on ? "border-blue-600 bg-blue-600 text-white" : "border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"}`;
  const needsImage = style === "image" && !value?.imageKey;

  return (
    <div className="flex flex-col gap-3 rounded-md bg-zinc-50 p-3 dark:bg-zinc-900/60">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="w-16 text-xs text-zinc-500 dark:text-zinc-400">รูปแบบ</span>
        {(Object.keys(BG_STYLES) as BgStyle[]).map((k) => (
          <button key={k} type="button" onClick={() => set({ style: k })} className={chip(style === k)} aria-pressed={style === k}>
            {BG_STYLES[k].label}
          </button>
        ))}
      </div>

      {style !== "none" && (
        <>
          {(style !== "image" || value?.overlay === "brand") && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="w-16 text-xs text-zinc-500 dark:text-zinc-400">สี</span>
              {(Object.keys(BG_COLORS) as BgColor[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  title={BG_COLORS[k].label}
                  aria-label={BG_COLORS[k].label}
                  aria-pressed={color === k}
                  onClick={() => set({ color: k })}
                  className={`h-7 w-7 rounded-full border-2 ${color === k ? "border-zinc-900 ring-2 ring-blue-500 dark:border-white" : "border-white dark:border-zinc-800"}`}
                  style={{ background: k === "brand" ? brand : BG_COLORS[k].hex }}
                />
              ))}
            </div>
          )}

          {style === "pattern" && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="w-16 text-xs text-zinc-500 dark:text-zinc-400">ลวดลาย</span>
              {(Object.keys(BG_PATTERNS) as BgPattern[]).map((k) => (
                <button key={k} type="button" onClick={() => set({ pattern: k })} className={chip(value?.pattern === k)} aria-pressed={value?.pattern === k}>
                  {BG_PATTERNS[k].label}
                </button>
              ))}
            </div>
          )}

          {style === "image" && (
            <div className="flex flex-col gap-2">
              <ImageField
                name="_sectionBg"
                label="ภาพพื้นหลัง"
                hint="ภาพจะถูกครอบให้เต็มแถบ — เลือกภาพที่ไม่มีตัวอักษรสำคัญ (ภาพตกแต่ง ผู้อ่านหน้าจอจะข้าม)"
                uploadUrl={`/${schoolCode}/manage/upload`}
                preset="sectionBg"
                initial={null}
                value={value?.imageKey ? { key: value.imageKey, url: mediaUrl(schoolCode, value.imageKey) } : null}
                onChange={(v) => set({ imageKey: v?.key })}
                previewClassName="aspect-[3/1] w-full max-w-sm object-cover"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="w-16 text-xs text-zinc-500 dark:text-zinc-400">ชั้นทับภาพ</span>
                {(Object.keys(BG_OVERLAYS) as BgOverlay[]).map((k) => (
                  <button key={k} type="button" onClick={() => set({ overlay: k })} className={chip(value?.overlay === k)} aria-pressed={value?.overlay === k}>
                    {BG_OVERLAYS[k].label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="w-16 text-xs text-zinc-500 dark:text-zinc-400">ความกว้าง</span>
            <button type="button" onClick={() => set({ width: "full" })} className={chip(value?.width !== "box")}>
              เต็มขอบจอ
            </button>
            <button type="button" onClick={() => set({ width: "box" })} className={chip(value?.width === "box")}>
              กล่องมุมโค้ง
            </button>
          </div>

          {needsImage ? (
            <p className="text-xs text-amber-700 dark:text-amber-400">อัปโหลดภาพก่อน — ถ้ายังไม่มีภาพ ส่วนนี้จะไม่มีพื้นหลัง</p>
          ) : (
            value && <Preview schoolCode={schoolCode} brand={brand} bg={value} />
          )}
        </>
      )}
    </div>
  );
}

/** Mini band drawn with the site's own classes. */
function Preview({ schoolCode, brand, bg }: { schoolCode: string; brand: string; bg: SectionBg }) {
  const cls = ["sec-bg", `sec-bg-${bg.style}`, `bgc-${bg.color}`, bg.pattern ? `pat-${bg.pattern}` : "", bg.overlay ? `veil-${bg.overlay}` : "", bgIsDark(bg) ? "on-dark" : "", bg.width === "box" ? "sec-bg-box" : ""].join(" ");
  return (
    <div className="site overflow-hidden rounded-md border border-zinc-200 p-2 dark:border-zinc-700" style={{ "--brand": brand, "--brand-fg": "#fff" } as React.CSSProperties}>
      <div className={cls}>
        {bg.imageKey && (
          // eslint-disable-next-line @next/next/no-img-element -- preview of our media
          <img src={mediaUrl(schoolCode, bg.imageKey)} alt="" className="sec-bg-img" />
        )}
        <div className="sec-bg-inner !px-4 !py-5">
          <p className="section-heading text-sm font-bold">ตัวอย่างหัวข้อ</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => (
              <div key={i} className="card h-10" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
