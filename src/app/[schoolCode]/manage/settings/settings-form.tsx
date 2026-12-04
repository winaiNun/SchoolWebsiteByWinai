"use client";

import { submitWithoutReset } from "@/lib/form-submit";
import { useActionState, useState } from "react";
import { saveSettings, type SettingsState } from "./actions";
import { THEMES, type ThemeKey } from "@/core/site/themes";
import type { PageSections } from "@/core/site/sections";
import { PageSectionsEditor } from "./page-sections-editor";
import { SectionBgPicker } from "./section-bg-picker";
import { HEADER_BG_STYLES, MEGA_BG_STYLES, type SectionBg } from "@/core/site/sections";
import { FocalPointPicker } from "@/components/media/focal-point-picker";
import { VideoField } from "@/components/media/video-field";
import { HeaderBrandField } from "./header-brand-field";
import type { HeroOptions } from "@/core/site/layout";
import { FONTS, type FontKey } from "@/core/site/fonts-meta";
import { ImageField } from "@/components/media/image-field";
import { COL_OPTIONS, ROW_OPTIONS, SITE_WIDTHS, type GridSize, type SiteLayout, type SiteWidth } from "@/core/site/layout";
import { FOOTER_LINKS_MAX, type FooterLink } from "@/core/site/footer-links";

const field = "rounded-md border border-zinc-300 bg-white px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900";

type Values = {
  theme: ThemeKey;
  font: FontKey;
  primaryColor: string;
  motto: string | null;
  about: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  facebookUrl: string | null;
  mapUrl: string | null;
  appShortName: string | null;
  pageSections: PageSections;
  layout: SiteLayout;
  logo: { key: string; url: string } | null;
  hero: { key: string; url: string } | null;
  heroVideo: { key: string; url: string } | null;
  headerImage: { key: string; url: string } | null;
  headerImageDark: { key: string; url: string } | null;
  footerLinks: FooterLink[];
};

export function SettingsForm({
  schoolCode,
  values,
  slideshows,
  modules,
  schoolName,
}: {
  schoolCode: string;
  schoolName: string;
  values: Values;
  slideshows: { id: string; name: string }[];
  modules: Record<string, boolean>;
}) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSettings, {});
  const [color, setColor] = useState(values.primaryColor);
  const [hero, setHero] = useState(values.hero);
  const [heroVideo, setHeroVideo] = useState(values.heroVideo);
  const [heroKind, setHeroKind] = useState<"image" | "video">(values.heroVideo ? "video" : "image");
  const [heroOpts, setHeroOpts] = useState<HeroOptions>(values.layout.hero);
  const [focus, setFocus] = useState(values.layout.heroFocus);
  const [headerBg, setHeaderBg] = useState<SectionBg | undefined>(values.layout.headerBg);
  const [megaBg, setMegaBg] = useState<SectionBg | undefined>(values.layout.megaBg);
  const opt = (k: keyof HeroOptions, v: boolean | string) => setHeroOpts({ ...heroOpts, [k]: v });

  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-6">
      <input type="hidden" name="schoolCode" value={schoolCode} />
      <input type="hidden" name="heroFocusX" value={focus.x} />
      <input type="hidden" name="heroFocusY" value={focus.y} />
      <input type="hidden" name="heroImageKey" value={hero?.key ?? ""} />
      <input type="hidden" name="heroVideoKey" value={heroKind === "video" ? (heroVideo?.key ?? "") : ""} />
      <input type="hidden" name="heroOptions" value={JSON.stringify(heroOpts)} />
      <input type="hidden" name="headerBg" value={headerBg ? JSON.stringify(headerBg) : ""} />
      <input type="hidden" name="megaBg" value={megaBg ? JSON.stringify(megaBg) : ""} />

      <Section title="หน้าตาเว็บไซต์">
        <div className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(THEMES) as ThemeKey[]).map((k) => (
            <label key={k} className="flex cursor-pointer gap-2 rounded-lg border border-zinc-200 p-3 has-[:checked]:border-blue-600 has-[:checked]:ring-1 has-[:checked]:ring-blue-600 dark:border-zinc-700">
              <input type="radio" name="theme" value={k} defaultChecked={values.theme === k} className="mt-1" />
              <span>
                <span className="block font-medium">{THEMES[k].label}</span>
                <span className="block text-xs text-zinc-500">{THEMES[k].description}</span>
              </span>
            </label>
          ))}
        </div>
        <div className="flex flex-col gap-2 text-sm">
          <span>ฟอนต์ของเว็บไซต์</span>
          <div className="grid gap-2 sm:grid-cols-2">
            {(Object.keys(FONTS) as FontKey[]).map((k) => (
              <label key={k} className="flex cursor-pointer gap-2 rounded-lg border border-zinc-200 p-3 has-[:checked]:border-blue-600 has-[:checked]:ring-1 has-[:checked]:ring-blue-600 dark:border-zinc-700">
                <input type="radio" name="font" value={k} defaultChecked={values.font === k} className="mt-1" />
                <span style={{ fontFamily: `var(--font-${k}), sans-serif` }}>
                  <span className="block text-lg font-semibold">โรงเรียนของเรา 2569</span>
                  <span className="block text-xs text-zinc-500">{FONTS[k].label} · {FONTS[k].description}</span>
                </span>
              </label>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-2 text-sm">
          <span>ความกว้างของเนื้อหา (บนคอมพิวเตอร์)</span>
          <div className="grid gap-2 sm:grid-cols-3">
            {(Object.keys(SITE_WIDTHS) as SiteWidth[]).map((k) => (
              <label key={k} className="flex cursor-pointer gap-2 rounded-lg border border-zinc-200 p-3 has-[:checked]:border-blue-600 has-[:checked]:ring-1 has-[:checked]:ring-blue-600 dark:border-zinc-700">
                <input type="radio" name="siteWidth" value={k} defaultChecked={values.layout.width === k} className="mt-1" />
                <span>
                  <span className="block font-medium">{SITE_WIDTHS[k].label}</span>
                  <span className="block text-xs text-zinc-500">{SITE_WIDTHS[k].hint}</span>
                </span>
              </label>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-3 text-sm">
          สีประจำโรงเรียน
          <input type="color" name="primaryColor" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 w-16 cursor-pointer rounded border border-zinc-300" />
          <code className="text-xs">{color}</code>
        </label>
        <ImageField
          name="logoKey"
          label="โลโก้ (ใช้เป็นไอคอนแอปบนมือถือด้วย)"
          hint="ครอบเป็นสี่เหลี่ยมจัตุรัส · พื้นโปร่งใสของ PNG ยังคงอยู่"
          uploadUrl={`/${schoolCode}/manage/upload`}
          preset="logo"
          initial={values.logo}
          previewClassName="h-24 w-24 object-contain"
        />
        <Text name="motto" label="คำขวัญ / ปรัชญา" value={values.motto} />
        <HeaderBrandField
          schoolCode={schoolCode}
          schoolName={schoolName}
          initialMode={values.layout.headerBrand}
          initialImage={values.headerImage}
          initialDark={values.headerImageDark}
          brandColor={color}
          classic={values.theme === "classic"}
        />
        <fieldset className="flex flex-col gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-700">
          <legend className="px-1 text-sm font-medium">พื้นหลังแถบเมนูและเมนูขยาย</legend>
          <div className="flex flex-col gap-1.5 text-sm">
            <span>แถบเมนูด้านบน</span>
            <span className="text-xs text-zinc-500">“ไม่มี” = ตามธีมที่เลือก · พื้นสีเข้มหรือภาพที่ทับชั้นมืด ตัวอักษรเมนูจะเป็นสีขาวให้อัตโนมัติ</span>
            <SectionBgPicker schoolCode={schoolCode} brand={color} value={headerBg} onChange={setHeaderBg} kind="header" styles={HEADER_BG_STYLES} />
          </div>
          <div className="flex flex-col gap-1.5 text-sm">
            <span>แผงเมนูขยาย (เมก้าเมนู) — ใช้ค่าเดียวกันทุกแผง</span>
            <SectionBgPicker schoolCode={schoolCode} brand={color} value={megaBg} onChange={setMegaBg} kind="mega" styles={MEGA_BG_STYLES} />
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-700">
          <legend className="px-1 text-sm font-medium">แบนเนอร์หัวเว็บ (หน้าแรก)</legend>
          <div className="flex flex-wrap gap-2 text-sm" role="radiogroup" aria-label="ชนิดสื่อของแบนเนอร์">
            {(
              [
                ["image", "ภาพ / ภาพเคลื่อนไหว (GIF)"],
                ["video", "วิดีโอสั้น"],
              ] as const
            ).map(([k, t]) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={heroKind === k}
                onClick={() => setHeroKind(k)}
                className={`rounded-md border px-3 py-1.5 ${heroKind === k ? "border-blue-600 bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200" : "border-zinc-300 dark:border-zinc-700"}`}
              >
                {t}
              </button>
            ))}
          </div>
          {heroKind === "image" ? (
            <ImageField
              name=""
              label="ภาพปก (ไม่บังคับ)"
              hint="ภาพแนวนอน หรือ GIF (เคลื่อนไหวได้ ระบบแปลงเป็น WebP ให้) · ระบบใส่สีประจำโรงเรียนไล่ระดับทับให้ตัวอักษรอ่านง่าย · ไม่ใส่ = ใช้พื้นสีประจำโรงเรียน"
              uploadUrl={`/${schoolCode}/manage/upload`}
              preset="hero"
              initial={hero}
              value={hero}
              onChange={(v) => {
                setHero(v);
                setFocus({ x: 50, y: 50 });
              }}
              previewClassName="aspect-[3/1] w-full max-w-md object-cover"
            />
          ) : (
            <>
              <VideoField
                schoolCode={schoolCode}
                label="วิดีโอแบนเนอร์"
                posterPreset="hero"
                value={heroVideo && hero ? { videoKey: heroVideo.key, videoUrl: heroVideo.url, posterKey: hero.key, posterUrl: hero.url } : null}
                onChange={(v) => {
                  setHeroVideo(v ? { key: v.videoKey, url: v.videoUrl } : null);
                  setHero(v ? { key: v.posterKey, url: v.posterUrl } : null);
                  setFocus({ x: 50, y: 50 });
                }}
              />
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={heroOpts.videoOnPhone} onChange={(e) => opt("videoOnPhone", e.target.checked)} />
                เล่นวิดีโอบนมือถือด้วย (ค่าเริ่มต้น: มือถือแสดงภาพปก เพื่อประหยัดเน็ตของผู้ชม)
              </label>
            </>
          )}
          {hero && <FocalPointPicker src={hero.url} value={focus} onChange={setFocus} />}
          <div className="flex flex-col gap-2 text-sm">
            <span>แสดงบนแบนเนอร์</span>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {(
                [
                  ["showLogo", "โลโก้"],
                  ["showWelcome", "ข้อความต้อนรับ"],
                  ["showName", "ชื่อโรงเรียน"],
                  ["showMotto", "คำขวัญ"],
                  ["showButtons", "ปุ่มข่าวสาร/ติดต่อ"],
                ] as const
              ).map(([k, t]) => (
                <label key={k} className="flex items-center gap-1.5">
                  <input type="checkbox" checked={heroOpts[k]} onChange={(e) => opt(k, e.target.checked)} /> {t}
                </label>
              ))}
            </div>
            <p className="text-xs text-zinc-500">ปิดทั้งหมด = แบนเนอร์เป็นภาพ/วิดีโออย่างเดียว (ชื่อโรงเรียนยังอยู่สำหรับโปรแกรมอ่านหน้าจอและ Google) · จะซ่อนแบนเนอร์ทั้งก้อนหรือใช้สไลด์โชว์แทน ให้ปิดที่ “ส่วนต่าง ๆ ของแต่ละหน้า” ด้านล่าง</p>
          </div>
          {heroOpts.showLogo && (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span>กรอบโลโก้</span>
              {(
                [
                  ["circle", "วงกลมพื้นขาว"],
                  ["none", "ไม่มีกรอบ (โลโก้พื้นโปร่งใสลอยบนแบนเนอร์)"],
                ] as const
              ).map(([k, t]) => (
                <label key={k} className="flex items-center gap-1.5">
                  <input type="radio" name="heroLogoFrame" checked={heroOpts.logoFrame === k} onChange={() => opt("logoFrame", k)} /> {t}
                </label>
              ))}
            </div>
          )}
        </fieldset>
      </Section>

      <Section title="การแสดงผลข่าว (คอลัมน์ × แถว)">
        <div className="grid gap-4 sm:grid-cols-2">
          <GridChooser label="ข่าวล่าสุดบนหน้าแรก" prefix="homeNews" value={values.layout.homeNews} rows={ROW_OPTIONS.homeNews} />
          <GridChooser label="หน้าข่าวสารทั้งหมด (ต่อหน้า)" prefix="newsArchive" value={values.layout.newsArchive} rows={ROW_OPTIONS.newsArchive} />
        </div>
        <p className="text-xs text-zinc-500">บนมือถือแสดง 1 คอลัมน์ แท็บเล็ต 2 คอลัมน์ จอคอมตามที่เลือก · 5–6 คอลัมน์เหมาะกับความกว้าง “กว้าง” หรือ “เต็มจอ” (จอเล็กกว่าจะแสดง 4)</p>
      </Section>

      <Section title="ส่วนต่าง ๆ ของแต่ละหน้า (เรียงจากบนลงล่าง)">
        <PageSectionsEditor schoolCode={schoolCode} initial={values.pageSections} slideshows={slideshows} modules={modules} brand={color} />
      </Section>

      <Section title="เกี่ยวกับโรงเรียน">
        <label className="flex flex-col gap-1 text-sm">
          ประวัติ / วิสัยทัศน์ / พันธกิจ <span className="text-xs text-zinc-500">เว้นบรรทัดว่างเพื่อขึ้นย่อหน้าใหม่</span>
          <textarea name="about" rows={8} defaultValue={values.about ?? ""} className={`${field} text-base`} />
        </label>
      </Section>

      <Section title="ข้อมูลติดต่อ">
        <div className="grid gap-3 sm:grid-cols-2">
          <Text name="address" label="ที่อยู่" value={values.address} />
          <Text name="phone" label="โทรศัพท์" value={values.phone} />
          <Text name="email" label="อีเมล" value={values.email} type="email" />
          <Text name="facebookUrl" label="ลิงก์ Facebook Page" value={values.facebookUrl} type="url" />
          <Text name="mapUrl" label="ลิงก์ Google Maps" value={values.mapUrl} type="url" />
        </div>
      </Section>

      <Section title="ลิงก์หน่วยงานที่เกี่ยวข้อง (ท้ายเว็บ)">
        <FooterLinksEditor initial={values.footerLinks} />
      </Section>

      <Section title="แอปบนมือถือ (PWA)">
        <Text name="appShortName" label="ชื่อสั้นใต้ไอคอนแอป (แนะนำไม่เกิน 12 ตัวอักษร)" value={values.appShortName} />
      </Section>

      <div className="sticky bottom-0 flex items-center gap-3 border-t border-zinc-200 bg-zinc-50/95 py-3 dark:border-zinc-800 dark:bg-zinc-950/95">
        <button disabled={pending} className="rounded-md bg-blue-700 px-5 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-60">
          {pending ? "กำลังบันทึก…" : "บันทึกการตั้งค่า"}
        </button>
        {state.error && <p className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
        {state.ok && <p className="text-sm text-green-700 dark:text-green-400">{state.ok}</p>}
      </div>
    </form>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <legend className="px-1 font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

function Text({ name, label, value, type = "text" }: { name: string; label: string; value: string | null; type?: string }) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      <input name={name} type={type} defaultValue={value ?? ""} className={field} />
    </label>
  );
}

function GridChooser({ label, prefix, value, rows }: { label: string; prefix: string; value: GridSize; rows: readonly number[] }) {
  const [g, setG] = useState(value);
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-3 dark:border-zinc-700">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-center gap-2 text-sm">
        <select name={`${prefix}Cols`} value={g.cols} onChange={(e) => setG({ ...g, cols: Number(e.target.value) as GridSize["cols"] })} className={field} aria-label="จำนวนคอลัมน์">
          {COL_OPTIONS.map((c) => (
            <option key={c} value={c}>{c} คอลัมน์</option>
          ))}
        </select>
        ×
        <select name={`${prefix}Rows`} value={g.rows} onChange={(e) => setG({ ...g, rows: Number(e.target.value) })} className={field} aria-label="จำนวนแถว">
          {rows.map((r) => (
            <option key={r} value={r}>{r} แถว</option>
          ))}
        </select>
        <span className="text-zinc-500">= {g.cols * g.rows} ข่าว</span>
      </div>
      {/* Live miniature of the grid */}
      <div aria-hidden className="grid gap-1 rounded-md bg-zinc-100 p-2 dark:bg-zinc-800" style={{ gridTemplateColumns: `repeat(${g.cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: g.cols * g.rows }, (_, i) => (
          <span key={i} className="flex flex-col overflow-hidden rounded-sm bg-white dark:bg-zinc-900">
            <span className="aspect-video bg-blue-200 dark:bg-blue-900" />
            <span className="m-1 h-1 rounded bg-zinc-300 dark:bg-zinc-600" />
          </span>
        ))}
      </div>
    </div>
  );
}

function FooterLinksEditor({ initial }: { initial: FooterLink[] }) {
  const [links, setLinks] = useState<FooterLink[]>(initial.length ? initial : []);
  const update = (i: number, patch: Partial<FooterLink>) => setLinks(links.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  return (
    <div className="flex flex-col gap-2">
      <input type="hidden" name="footerLinks" value={JSON.stringify(links)} />
      {links.map((l, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <input value={l.label} onChange={(e) => update(i, { label: e.target.value })} placeholder="ชื่อ เช่น สพฐ." maxLength={60} className={`${field} w-full sm:w-48`} aria-label="ชื่อหน่วยงาน" />
          <input value={l.url} onChange={(e) => update(i, { url: e.target.value })} placeholder="https://" type="url" className={`${field} min-w-0 flex-1`} aria-label="ลิงก์" />
          <button type="button" onClick={() => setLinks(links.filter((_, j) => j !== i))} className="rounded-md px-2 py-2 text-sm text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950">
            ลบ
          </button>
        </div>
      ))}
      {links.length < FOOTER_LINKS_MAX && (
        <button
          type="button"
          onClick={() => setLinks([...links, { label: "", url: "https://" }])}
          className="self-start rounded-md border border-zinc-300 px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
        >
          + เพิ่มลิงก์
        </button>
      )}
      <p className="text-xs text-zinc-500">สูงสุด {FOOTER_LINKS_MAX} ลิงก์ · ลิงก์ต้องขึ้นต้นด้วย https:// · แถวที่กรอกไม่ครบจะไม่ถูกบันทึก</p>
    </div>
  );
}
