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
import { FONTS, type FontKey } from "@/core/site/fonts-meta";
import { ImageField } from "@/components/media/image-field";
import {
  BRAND_GRADIENT_PRESETS,
  COL_OPTIONS,
  HERO_ALIGNS,
  HERO_FX_INTENSITIES,
  HERO_FX_STYLES,
  HERO_MOBILE_ASPECTS,
  HERO_MOBILE_STYLES,
  HERO_SHADE_LEVELS,
  HERO_STYLES,
  LOGIN_BG_MODES,
  LOGIN_OVERLAY_TONES,
  MOURNING_LEVELS,
  MOURNING_RIBBON_STYLES,
  ROW_OPTIONS,
  SCROLL_PROGRESS_STYLES,
  SITE_WIDTHS,
  VISITOR_STATS_POSITIONS,
  VISITOR_STATS_STYLES,
  type GridSize,
  type HeroAlign,
  type HeroFxIntensity,
  type HeroFxStyle,
  type HeroMobileAspect,
  type HeroMobileStyle,
  type HeroOptions,
  type HeroShadeLevel,
  type HeroStyle,
  type LoginBgMode,
  type LoginOverlayTone,
  type LoginPanelOptions,
  type MourningLevel,
  type MourningOptions,
  type MourningRibbonStyle,
  type ScrollProgressOptions,
  type ScrollProgressStyle,
  type SiteLayout,
  type SiteWidth,
  type VisitorStatsOptions,
  type VisitorStatsPosition,
  type VisitorStatsStyle,
} from "@/core/site/layout";
import { PAGE_KEYS } from "@/core/site/sections";
import { HeroFxCanvas } from "@/components/hero-fx-canvas";
import { VisitorStatsFooter } from "@/components/visitor-stats-footer";
import { MourningRibbonSvg } from "@/components/mourning-overlay";
import { ThaiDatePicker } from "@/components/thai-date-picker";
import { formatOrderDate } from "@/core/orders/meta";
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
  loginImage: { key: string; url: string } | null;
  footerLinks: FooterLink[];
};

export function SettingsForm({
  schoolCode,
  values,
  slideshows,
  blocks,
  modules,
  schoolName,
  isDistrict,
  hasParent,
}: {
  schoolCode: string;
  schoolName: string;
  isDistrict: boolean;
  hasParent: boolean;
  values: Values;
  slideshows: { id: string; name: string }[];
  blocks: { id: string; name: string; kind: string }[];
  modules: Record<string, boolean>;
}) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(saveSettings, {});
  const [color, setColor] = useState(values.primaryColor);
  const [useGradient, setUseGradient] = useState(Boolean(values.layout.secondaryColor));
  const [secondaryColor, setSecondaryColor] = useState(values.layout.secondaryColor || "#0284c7");
  const [hero, setHero] = useState(values.hero);
  const [heroVideo, setHeroVideo] = useState(values.heroVideo);
  const [heroKind, setHeroKind] = useState<"image" | "video">(values.heroVideo ? "video" : "image");
  const [heroOpts, setHeroOpts] = useState<HeroOptions>(values.layout.hero);
  const [vsOpts, setVsOpts] = useState<VisitorStatsOptions>(values.layout.visitorStats);
  const [scrollOpts, setScrollOpts] = useState<ScrollProgressOptions>(values.layout.scrollProgress);
  const [mourningOpts, setMourningOpts] = useState<MourningOptions>(values.layout.mourning);
  const [loginOpts, setLoginOpts] = useState<LoginPanelOptions>(values.layout.login);
  const [loginImage, setLoginImage] = useState(values.loginImage);
  const [focus, setFocus] = useState(values.layout.heroFocus);
  const [headerBg, setHeaderBg] = useState<SectionBg | undefined>(values.layout.headerBg);
  const [megaBg, setMegaBg] = useState<SectionBg | undefined>(values.layout.megaBg);
  const [pageSections, setPageSections] = useState<PageSections>(values.pageSections);
  const opt = (k: keyof HeroOptions, v: boolean | string) => setHeroOpts({ ...heroOpts, [k]: v });

  const applyHeroScope = (mode: "home" | "all" | "none") => {
    const next = { ...pageSections };
    for (const p of PAGE_KEYS) {
      const list = [...next[p]];
      const idx = list.findIndex((s) => s.type === "hero");
      const shouldEnable = mode === "all" || (mode === "home" && p === "home");
      if (idx >= 0) {
        list[idx] = { ...list[idx], enabled: shouldEnable };
      } else if (shouldEnable) {
        list.unshift({ id: "hero", type: "hero", enabled: true, fullBleed: true });
      }
      next[p] = list;
    }
    setPageSections(next);
  };

  return (
    <form onSubmit={submitWithoutReset(action)} className="flex flex-col gap-6">
      <input type="hidden" name="schoolCode" value={schoolCode} />
      <input type="hidden" name="secondaryColor" value={useGradient ? secondaryColor : ""} />
      <input type="hidden" name="heroFocusX" value={focus.x} />
      <input type="hidden" name="heroFocusY" value={focus.y} />
      <input type="hidden" name="heroImageKey" value={hero?.key ?? ""} />
      <input type="hidden" name="heroVideoKey" value={heroKind === "video" ? (heroVideo?.key ?? "") : ""} />
      <input type="hidden" name="heroOptions" value={JSON.stringify(heroOpts)} />
      <input type="hidden" name="visitorStatsOptions" value={JSON.stringify(vsOpts)} />
      <input type="hidden" name="scrollProgressOptions" value={JSON.stringify(scrollOpts)} />
      <input type="hidden" name="mourningOptions" value={JSON.stringify(mourningOpts)} />
      <input type="hidden" name="loginOptions" value={JSON.stringify({ ...loginOpts, imageKey: loginImage?.key })} />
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
                  <span className="block text-base font-semibold sm:text-lg">องค์กรยุคดิจิทัล Digital 0123456789 / ๐๑๒๓๔๕๖๗๘๙</span>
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
        <div className="space-y-3 rounded-xl border border-zinc-200 p-3.5 text-sm dark:border-zinc-700">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">สีประจำโรงเรียน / องค์กร (เลือกสีเดียว หรือผสม 2 สีไล่เฉด)</span>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-blue-200 bg-blue-50/70 px-3 py-1 text-xs font-semibold text-blue-800 dark:border-blue-800 dark:bg-blue-950/50 dark:text-blue-300">
              <input type="checkbox" checked={useGradient} onChange={(e) => setUseGradient(e.target.checked)} />
              เปิดโหมดผสม 2 สีไล่เฉด (Gradient)
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2">
              <span className="text-xs text-zinc-600 dark:text-zinc-400">สีหลัก</span>
              <input type="color" name="primaryColor" value={color} onChange={(e) => setColor(e.target.value)} className="h-10 w-14 cursor-pointer rounded border border-zinc-300 dark:border-zinc-700" />
              <code className="text-xs">{color}</code>
            </label>
            {useGradient && (
              <label className="flex items-center gap-2">
                <span className="text-xs text-zinc-600 dark:text-zinc-400">สีรอง (สีผสม)</span>
                <input type="color" value={secondaryColor} onChange={(e) => setSecondaryColor(e.target.value)} className="h-10 w-14 cursor-pointer rounded border border-zinc-300 dark:border-zinc-700" />
                <code className="text-xs">{secondaryColor}</code>
              </label>
            )}
          </div>

          {/* Live Light & Dark Bar Preview */}
          <div className="grid gap-2 sm:grid-cols-2">
            <div
              className="flex items-center justify-between rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-sm"
              style={{
                background: useGradient ? `linear-gradient(125deg, ${color}, ${secondaryColor})` : color,
              }}
            >
              <span>ตัวอย่างโหมดสว่าง</span>
              <span className="rounded-full bg-white/20 px-2 py-0.5 text-[10px]">{useGradient ? "ไล่ 2 สี" : "สีเดียว"}</span>
            </div>
            <div
              className="flex items-center justify-between rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-sm"
              style={{
                background: useGradient
                  ? `linear-gradient(125deg, color-mix(in srgb, ${color} 76%, #090d1a), color-mix(in srgb, ${secondaryColor} 74%, #090d1a))`
                  : `color-mix(in srgb, ${color} 76%, #090d1a)`,
              }}
            >
              <span>ตัวอย่างโหมดมืด (นุ่มตา ไม่แสบตา)</span>
              <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px]">Dark Mode</span>
            </div>
          </div>

          {/* 8 Curated Luxury Presets */}
          <div className="space-y-1.5">
            <span className="text-xs text-zinc-500 dark:text-zinc-400">ชุดคู่สีแนะนำสำเร็จรูป (คลิกเพื่อใช้ทันที แล้วปรับสีต่อได้):</span>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {BRAND_GRADIENT_PRESETS.map((pr) => (
                <button
                  key={pr.name}
                  type="button"
                  onClick={() => {
                    setColor(pr.primary);
                    setSecondaryColor(pr.secondary);
                    setUseGradient(true);
                  }}
                  className="flex items-center gap-2 rounded-lg border border-zinc-200 p-2 text-left transition hover:border-blue-400 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/60"
                >
                  <span
                    className="h-7 w-7 shrink-0 rounded-full shadow-inner ring-1 ring-black/10"
                    style={{ background: `linear-gradient(135deg, ${pr.primary}, ${pr.secondary})` }}
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-[11px] font-semibold">{pr.name}</span>
                    <span className="block truncate text-[10px] text-zinc-500">{pr.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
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
        <fieldset className="flex flex-col gap-4 rounded-xl border border-zinc-200 p-4 dark:border-zinc-700">
          <legend className="px-1 text-sm font-semibold">แบนเนอร์หัวเว็บ (ปรับตำแหน่ง / มือถือ / แอนิเมชันตามเมาส์)</legend>

          {/* Live Interactive Hero Preview */}
          <div
            className={`relative isolate overflow-hidden rounded-2xl shadow-md ${
              heroOpts.style === "clean-white" ? "border border-zinc-200 bg-white text-zinc-900 dark:border-zinc-700 dark:bg-slate-900 dark:text-white" : "text-white"
            }`}
            style={
              heroOpts.style === "clean-white"
                ? { minHeight: "180px" }
                : {
                    background: useGradient
                      ? `linear-gradient(135deg, ${color}, ${secondaryColor})`
                      : `linear-gradient(135deg, ${color}, color-mix(in srgb, ${color} 68%, #090d1a))`,
                    minHeight: "180px",
                  }
            }
          >
            {hero?.url && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={hero.url}
                  alt=""
                  className="absolute inset-0 -z-20 h-full w-full object-cover"
                  style={{ objectPosition: `${focus.x}% ${focus.y}%` }}
                />
                {HERO_SHADE_LEVELS[heroOpts.shadeLevel].opacity > 0 && (
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 -z-10"
                    style={{
                      opacity:
                        heroOpts.style === "glass-card"
                          ? Math.min(0.45, HERO_SHADE_LEVELS[heroOpts.shadeLevel].opacity)
                          : HERO_SHADE_LEVELS[heroOpts.shadeLevel].opacity,
                      background:
                        heroOpts.style === "clean-white"
                          ? "linear-gradient(180deg, rgba(255,255,255,0.82), rgba(255,255,255,0.92))"
                          : heroOpts.align === "center-stack"
                            ? `radial-gradient(circle at 50% 45%, color-mix(in srgb, ${color} 55%, #000 35%), color-mix(in srgb, ${useGradient ? secondaryColor : color} 72%, #000 45%))`
                            : heroOpts.align === "right-row"
                              ? `linear-gradient(260deg, color-mix(in srgb, ${color} 86%, #000 20%) 0%, color-mix(in srgb, ${useGradient ? secondaryColor : color} 45%, transparent) 60%, transparent 100%)`
                              : `linear-gradient(100deg, color-mix(in srgb, ${color} 86%, #000 20%) 0%, color-mix(in srgb, ${useGradient ? secondaryColor : color} 45%, transparent) 60%, transparent 100%)`,
                    }}
                  />
                )}
              </>
            )}
            {heroOpts.fx !== "none" && (!hero?.url || heroOpts.fxOverMedia) && (
              <HeroFxCanvas
                fx={heroOpts.fx}
                intensity={heroOpts.fxIntensity}
                accentColor={color}
                lightSurface={heroOpts.style === "clean-white"}
                className="z-0"
              />
            )}
            <div
              className={`relative z-10 flex min-h-[180px] flex-col p-5 ${
                heroOpts.align === "bottom-left" ? "justify-end pt-14" : "justify-center"
              }`}
            >
              <span className="absolute top-2.5 right-3 rounded-full bg-black/40 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
                ตัวอย่างสด · ลองขยับเมาส์บนภาพนี้
              </span>
              <div
                className={
                  heroOpts.style === "glass-card"
                    ? "rounded-2xl border border-white/35 bg-slate-950/35 px-5 py-4 shadow-lg backdrop-blur-md"
                    : ""
                }
              >
                {heroOpts.align === "center-stack" ? (
                  <div className="mx-auto flex flex-col items-center gap-1.5 text-center">
                    {heroOpts.showLogo && (
                      <span
                        className={`flex h-11 w-11 items-center justify-center overflow-hidden ${
                          heroOpts.logoFrame === "circle" ? "rounded-full bg-white p-1 shadow" : ""
                        }`}
                      >
                        {values.logo?.url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={values.logo.url} alt="" className="h-full w-full object-contain" />
                        ) : (
                          <span className="text-xs font-bold text-blue-700">LOGO</span>
                        )}
                      </span>
                    )}
                    {heroOpts.showWelcome && <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px]">ยินดีต้อนรับสู่</span>}
                    {heroOpts.showName && <span className="text-lg font-bold leading-tight">{schoolName}</span>}
                    {heroOpts.showMotto && values.motto && <span className="text-xs opacity-85">{values.motto}</span>}
                  </div>
                ) : (
                  <div className={`flex items-center gap-3.5 ${heroOpts.align === "right-row" ? "flex-row-reverse text-right" : ""}`}>
                    {heroOpts.showLogo && (
                      <span
                        className={`flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden ${
                          heroOpts.logoFrame === "circle" ? "rounded-full bg-white p-1 shadow" : ""
                        }`}
                      >
                        {values.logo?.url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={values.logo.url} alt="" className="h-full w-full object-contain" />
                        ) : (
                          <span className="text-xs font-bold text-blue-700">LOGO</span>
                        )}
                      </span>
                    )}
                    <div className="min-w-0">
                      {heroOpts.showWelcome && <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px]">ยินดีต้อนรับสู่</span>}
                      {heroOpts.showName && <p className="mt-0.5 text-lg font-bold leading-tight">{schoolName}</p>}
                      {heroOpts.showMotto && values.motto && <p className="text-xs opacity-85">{values.motto}</p>}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Quick Page Visibility Shortcuts */}
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50/70 p-2.5 text-xs dark:border-zinc-700 dark:bg-zinc-800/40">
            <span className="font-semibold text-zinc-700 dark:text-zinc-200">แสดงหัวเว็บที่หน้าไหน:</span>
            <button
              type="button"
              onClick={() => applyHeroScope("home")}
              className="rounded-md border border-zinc-300 bg-white px-2.5 py-1 font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
            >
              เฉพาะหน้าแรก
            </button>
            <button
              type="button"
              onClick={() => applyHeroScope("all")}
              className="rounded-md border border-blue-300 bg-blue-50 px-2.5 py-1 font-medium text-blue-800 hover:bg-blue-100 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300"
            >
              แสดงทุกหน้า
            </button>
            <button
              type="button"
              onClick={() => applyHeroScope("none")}
              className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-100 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
            >
              ซ่อนทุกหน้า (ใช้สไลด์แทน)
            </button>
            <span className="text-zinc-500">· หรือปรับแยกทีละหน้าด้านล่าง</span>
          </div>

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

          {/* Hero Visual Style (4 styles) + Shade Opacity (0% - 85%) */}
          <div className="space-y-2 text-sm">
            <span className="font-medium">สไตล์พื้นหลังและแก้วเรืองแสง (4 รูปแบบ)</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {(Object.keys(HERO_STYLES) as HeroStyle[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => opt("style", st)}
                  className={`rounded-lg border p-2.5 text-left transition ${
                    heroOpts.style === st
                      ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 dark:bg-blue-950/40"
                      : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/50"
                  }`}
                >
                  <span className="block text-xs font-semibold">{HERO_STYLES[st].label}</span>
                  <span className="block text-[11px] text-zinc-500">{HERO_STYLES[st].hint}</span>
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
              <span className="text-zinc-600 dark:text-zinc-400">ความเข้มสีทับภาพหลัง:</span>
              {(Object.keys(HERO_SHADE_LEVELS) as HeroShadeLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => opt("shadeLevel", lvl)}
                  className={`rounded-full border px-2.5 py-1 font-medium ${
                    heroOpts.shadeLevel === lvl
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  }`}
                >
                  {HERO_SHADE_LEVELS[lvl].label}
                </button>
              ))}
            </div>
          </div>

          {/* Alignment selector (4 layouts) */}
          <div className="space-y-1.5 text-sm">
            <span className="font-medium">ตำแหน่งโลโก้และข้อความ</span>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {(Object.keys(HERO_ALIGNS) as HeroAlign[]).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => opt("align", a)}
                  className={`rounded-lg border p-2.5 text-left transition ${
                    heroOpts.align === a
                      ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 dark:bg-blue-950/40"
                      : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/50"
                  }`}
                >
                  <span className="block text-xs font-semibold">{HERO_ALIGNS[a].label}</span>
                  <span className="block text-[11px] text-zinc-500">{HERO_ALIGNS[a].hint}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Mobile mode + aspect ratio */}
          <div className="space-y-2 text-sm">
            <span className="font-medium">การแสดงผลบนมือถือ</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {(Object.keys(HERO_MOBILE_STYLES) as HeroMobileStyle[]).map((ms) => (
                <button
                  key={ms}
                  type="button"
                  onClick={() => opt("mobileStyle", ms)}
                  className={`rounded-lg border p-2.5 text-left transition ${
                    heroOpts.mobileStyle === ms
                      ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 dark:bg-blue-950/40"
                      : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/50"
                  }`}
                >
                  <span className="block text-xs font-semibold">{HERO_MOBILE_STYLES[ms].label}</span>
                  <span className="block text-[11px] text-zinc-500">{HERO_MOBILE_STYLES[ms].hint}</span>
                </button>
              ))}
            </div>
            {heroOpts.mobileStyle === "overlay" && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-zinc-600 dark:text-zinc-400">สัดส่วนภาพบนมือถือ:</span>
                {(Object.keys(HERO_MOBILE_ASPECTS) as HeroMobileAspect[]).map((ar) => (
                  <button
                    key={ar}
                    type="button"
                    onClick={() => opt("mobileAspect", ar)}
                    className={`rounded-full border px-3 py-1 font-medium ${
                      heroOpts.mobileAspect === ar
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                    }`}
                  >
                    {HERO_MOBILE_ASPECTS[ar].label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Interactive Mouse Canvas FX (5 styles + none) */}
          <div className="space-y-2 border-t border-zinc-200 pt-3 text-sm dark:border-zinc-700">
            <span className="font-medium">แอนิเมชันตามเมาส์ (Interactive Canvas — เบาและหยุดอัตโนมัติเมื่อเลื่อนผ่าน)</span>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {(Object.keys(HERO_FX_STYLES) as HeroFxStyle[]).map((fx) => (
                <button
                  key={fx}
                  type="button"
                  onClick={() => opt("fx", fx)}
                  className={`rounded-lg border p-2.5 text-left transition ${
                    heroOpts.fx === fx
                      ? "border-indigo-600 bg-indigo-50/70 ring-1 ring-indigo-600 dark:bg-indigo-950/40"
                      : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/50"
                  }`}
                >
                  <span className="block text-xs font-semibold">{HERO_FX_STYLES[fx].label}</span>
                  <span className="block text-[11px] text-zinc-500">{HERO_FX_STYLES[fx].hint}</span>
                </button>
              ))}
            </div>
            {heroOpts.fx !== "none" && (
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-zinc-600 dark:text-zinc-400">ความชัด:</span>
                  {(Object.keys(HERO_FX_INTENSITIES) as HeroFxIntensity[]).map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => opt("fxIntensity", lvl)}
                      className={`rounded-full border px-2.5 py-0.5 font-medium ${
                        heroOpts.fxIntensity === lvl
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                      }`}
                    >
                      {HERO_FX_INTENSITIES[lvl].label}
                    </button>
                  ))}
                </div>
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium">
                  <input type="checkbox" checked={heroOpts.fxOverMedia} onChange={(e) => opt("fxOverMedia", e.target.checked)} />
                  แสดงแอนิเมชันทับบนภาพ/วิดีโอด้วย
                </label>
              </div>
            )}
          </div>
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
        <PageSectionsEditor
          schoolCode={schoolCode}
          initial={values.pageSections}
          value={pageSections}
          onChange={setPageSections}
          slideshows={slideshows}
          blocks={blocks}
          modules={modules}
          brand={color}
        />
      </Section>

      <Section title="เกี่ยวกับโรงเรียน / องค์กร">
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

      <Section title="สถิติผู้เข้าชมเว็บไซต์ (ท้ายเว็บ Footer)">
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={vsOpts.enabled}
            onChange={(e) => setVsOpts({ ...vsOpts, enabled: e.target.checked })}
          />
          แสดงสถิติผู้เข้าชมเว็บไซต์ในท้ายเว็บ (เก็บข้อมูลแบบสรุปรายวัน 1 แถว/วัน ไม่เปลืองฐานข้อมูล)
        </label>

        {vsOpts.enabled && (
          <div className="space-y-4">
            {/* Live Footer Preview */}
            <div
              className="rounded-2xl p-4 text-white shadow-inner"
              style={{ background: `color-mix(in srgb, ${color} 24%, #0b1120)` }}
            >
              <div className="mb-2 text-[11px] text-white/60">ตัวอย่างการแสดงผลจริงใน Footer</div>
              <VisitorStatsFooter
                schoolCode={schoolCode}
                style={vsOpts.style}
                position={vsOpts.position}
                counts={{ today: 42, month: 685, total: vsOpts.baseCount + 685 }}
                texts={{
                  title: "สถิติผู้เข้าชมเว็บไซต์",
                  today: "วันนี้",
                  month: "เดือนนี้",
                  total: "ทั้งหมด",
                  since: `เริ่มนับ ${formatOrderDate(vsOpts.startDate, false)}`,
                }}
                preview
              />
            </div>

            <div className="space-y-1.5 text-sm">
              <span className="font-medium">เลือกรูปแบบการแสดงผล (4 สไตล์)</span>
              <div className="grid gap-2 sm:grid-cols-2">
                {(Object.keys(VISITOR_STATS_STYLES) as VisitorStatsStyle[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setVsOpts({ ...vsOpts, style: st })}
                    className={`rounded-lg border p-2.5 text-left transition ${
                      vsOpts.style === st
                        ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 dark:bg-blue-950/40"
                        : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/50"
                    }`}
                  >
                    <span className="block text-xs font-semibold">{VISITOR_STATS_STYLES[st].label}</span>
                    <span className="block text-[11px] text-zinc-500">{VISITOR_STATS_STYLES[st].hint}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 text-sm">
              <span className="font-medium">ตำแหน่งในท้ายเว็บ (3 ตำแหน่ง)</span>
              <div className="grid gap-2 sm:grid-cols-3">
                {(Object.keys(VISITOR_STATS_POSITIONS) as VisitorStatsPosition[]).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setVsOpts({ ...vsOpts, position: pos })}
                    className={`rounded-lg border p-2.5 text-left transition ${
                      vsOpts.position === pos
                        ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 dark:bg-blue-950/40"
                        : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/50"
                    }`}
                  >
                    <span className="block text-xs font-semibold">{VISITOR_STATS_POSITIONS[pos].label}</span>
                    <span className="block text-[11px] text-zinc-500">{VISITOR_STATS_POSITIONS[pos].hint}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1 text-sm">
                <span>วันที่เริ่มนับสถิติ (พ.ศ.)</span>
                <ThaiDatePicker
                  name="_vsStartDate"
                  value={vsOpts.startDate}
                  onChange={(v) => setVsOpts({ ...vsOpts, startDate: v || "2026-01-01" })}
                />
              </div>
              <label className="flex flex-col gap-1 text-sm">
                <span>ยอดผู้เข้าชมตั้งต้น (กรณีต่อยอดจากเว็บเดิม)</span>
                <input
                  type="number"
                  min={0}
                  max={999999999}
                  value={vsOpts.baseCount}
                  onChange={(e) => setVsOpts({ ...vsOpts, baseCount: Math.max(0, Number(e.target.value) || 0) })}
                  className={field}
                />
              </label>
            </div>
            <p className="text-xs text-zinc-500">
              สามารถเปลี่ยนคำว่า “สถิติผู้เข้าชมเว็บไซต์ / วันนี้ / เดือนนี้ / ทั้งหมด” ได้ในเมนู “ข้อความและสีหัวข้อ”
            </p>
          </div>
        )}
      </Section>

      <Section title="แอปบนมือถือ (PWA)">
        <Text name="appShortName" label="ชื่อสั้นใต้ไอคอนแอป (แนะนำไม่เกิน 12 ตัวอักษร)" value={values.appShortName} />
      </Section>

      <Section title="แถบความคืบหน้าการอ่าน (Scroll Progress Bar)">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          แสดงแถบสถานะการเลื่อนอ่านด้านบนสุดของหน้าจอและปุ่มวงกลมกลับขึ้นบนสุด ทำงานลื่น 60 FPS รองรับทั้งคอมพิวเตอร์และมือถือ
        </p>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {(Object.keys(SCROLL_PROGRESS_STYLES) as ScrollProgressStyle[]).map((k) => {
            const active = scrollOpts.style === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setScrollOpts({ ...scrollOpts, style: k })}
                className={`flex flex-col gap-1 rounded-xl border p-3 text-left text-sm transition-all ${
                  active
                    ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 dark:border-blue-400 dark:bg-blue-950/30"
                    : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/60"
                }`}
              >
                <span className="font-semibold">{SCROLL_PROGRESS_STYLES[k].label}</span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">{SCROLL_PROGRESS_STYLES[k].hint}</span>
                {k !== "none" && k !== "ring-only" && (
                  <span className="mt-1.5 block h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <span
                      className="block h-full w-2/3 rounded-full"
                      style={{
                        background: k === "solid" ? color : `linear-gradient(90deg, ${color}, ${useGradient ? secondaryColor : color})`,
                        boxShadow: k === "glow" ? `0 0 8px ${color}` : undefined,
                      }}
                    />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {scrollOpts.style !== "none" && scrollOpts.style !== "ring-only" && (
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={scrollOpts.showTopButton}
              onChange={(e) => setScrollOpts({ ...scrollOpts, showTopButton: e.target.checked })}
            />
            <span>แสดงปุ่มวงกลมบอก % และกลับขึ้นด้านบน (มุมขวาล่าง)</span>
          </label>
        )}
      </Section>

      <Section title="ธีมไว้ทุกข์และริบบิ้นดำมุมซ้ายบน">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          ปรับโทนสีเว็บไซต์เป็นขาว-ดำและติดริบบิ้นไว้อาลัยมุมซ้ายบน สามารถกำหนดวันเริ่ม–วันสิ้นสุดอัตโนมัติตามเวลาประเทศไทย (UTC+7)
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(MOURNING_LEVELS) as MourningLevel[]).map((k) => {
            const active = mourningOpts.level === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setMourningOpts({ ...mourningOpts, level: k })}
                className={`flex flex-col gap-1 rounded-xl border p-3 text-left text-sm transition-all ${
                  active
                    ? "border-zinc-900 bg-zinc-100 ring-1 ring-zinc-900 dark:border-zinc-200 dark:bg-zinc-800 dark:ring-zinc-200"
                    : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/60"
                }`}
              >
                <span className="font-semibold">{MOURNING_LEVELS[k].label}</span>
                <span className="text-xs text-zinc-500 dark:text-zinc-400">{MOURNING_LEVELS[k].hint}</span>
              </button>
            );
          })}
        </div>

        {mourningOpts.level !== "off" && (
          <div className="flex flex-col gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-700 dark:bg-zinc-800/40">
            {mourningOpts.level !== "ribbon-only" && (
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={mourningOpts.showRibbon}
                  onChange={(e) => setMourningOpts({ ...mourningOpts, showRibbon: e.target.checked })}
                />
                <span>ติดริบบิ้นสีดำไว้อาลัยที่มุมซ้ายบนด้วย (ย่อขนาดอัตโนมัติบนมือถือ)</span>
              </label>
            )}

            {(mourningOpts.level === "ribbon-only" || mourningOpts.showRibbon) && (
              <div className="flex flex-col gap-2">
                <span className="text-sm font-medium">เลือกรูปแบบริบบิ้นไว้อาลัย (พร้อมตัวอย่างจริง)</span>
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                  {(Object.keys(MOURNING_RIBBON_STYLES) as MourningRibbonStyle[]).map((rk) => {
                    const active = mourningOpts.ribbonStyle === rk;
                    return (
                      <button
                        key={rk}
                        type="button"
                        onClick={() => setMourningOpts({ ...mourningOpts, ribbonStyle: rk })}
                        className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-all ${
                          active
                            ? "border-zinc-900 bg-white ring-2 ring-zinc-900 dark:border-zinc-200 dark:bg-zinc-900 dark:ring-zinc-200"
                            : "border-zinc-200 bg-white hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-500"
                        }`}
                      >
                        {/* Mini corner mock website preview */}
                        <div className="relative h-24 w-full overflow-hidden border-b border-zinc-200 bg-gradient-to-br from-slate-100 via-white to-slate-200 dark:border-zinc-700 dark:from-zinc-800 dark:via-zinc-900 dark:to-zinc-800">
                          <MourningRibbonSvg style={rk} className="absolute left-0 top-0 h-20 w-20" />
                          {/* Fake header/content lines to give scale context */}
                          <div className="absolute right-3 top-3 flex flex-col items-end gap-1.5 opacity-45">
                            <span className="h-2 w-16 rounded bg-zinc-400 dark:bg-zinc-500" />
                            <span className="h-1.5 w-11 rounded bg-zinc-300 dark:bg-zinc-600" />
                          </div>
                          <div className="absolute bottom-2.5 left-14 right-3 flex gap-1.5 opacity-35">
                            <span className="h-5 flex-1 rounded bg-zinc-300 dark:bg-zinc-600" />
                            <span className="h-5 flex-1 rounded bg-zinc-300 dark:bg-zinc-600" />
                          </div>
                        </div>
                        <div className="flex flex-col gap-0.5 p-2.5">
                          <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {MOURNING_RIBBON_STYLES[rk].label}
                          </span>
                          <span className="text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
                            {MOURNING_RIBBON_STYLES[rk].hint}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium">วันที่เริ่ม (ไม่บังคับ)</span>
                  {mourningOpts.startDate && (
                    <button
                      type="button"
                      onClick={() => setMourningOpts({ ...mourningOpts, startDate: undefined })}
                      className="text-xs text-red-600 hover:underline dark:text-red-400"
                    >
                      ล้างวันที่
                    </button>
                  )}
                </div>
                <ThaiDatePicker
                  name="mourningStartDate"
                  value={mourningOpts.startDate ?? ""}
                  onChange={(v) => setMourningOpts({ ...mourningOpts, startDate: v || undefined })}
                  placeholder="เริ่มทันที"
                />
              </div>
              <div className="flex flex-col gap-1 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-medium">วันที่สิ้นสุด (ไม่บังคับ)</span>
                  {mourningOpts.endDate && (
                    <button
                      type="button"
                      onClick={() => setMourningOpts({ ...mourningOpts, endDate: undefined })}
                      className="text-xs text-red-600 hover:underline dark:text-red-400"
                    >
                      ล้างวันที่
                    </button>
                  )}
                </div>
                <ThaiDatePicker
                  name="mourningEndDate"
                  value={mourningOpts.endDate ?? ""}
                  onChange={(v) => setMourningOpts({ ...mourningOpts, endDate: v || undefined })}
                  placeholder="เปิดจนกว่าจะปิดเอง"
                />
              </div>
            </div>

            {isDistrict && (
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={mourningOpts.applyToChildren !== false}
                  onChange={(e) => setMourningOpts({ ...mourningOpts, applyToChildren: e.target.checked })}
                />
                <span>เปิดโหมดไว้ทุกข์นี้ให้โรงเรียนในสังกัดทั้งหมดโดยอัตโนมัติ (ตามช่วงวันที่กำหนด)</span>
              </label>
            )}
          </div>
        )}

        {hasParent && (
          <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={mourningOpts.inheritFromParent !== false}
              onChange={(e) => setMourningOpts({ ...mourningOpts, inheritFromParent: e.target.checked })}
            />
            <span>รับการเปิดโหมดไว้ทุกข์อัตโนมัติจากเขตพื้นที่ต้นสังกัด (เมื่อโรงเรียนไม่ได้เปิดเอง)</span>
          </label>
        )}
      </Section>

      <Section title="หน้าเข้าสู่ระบบ (Login)">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          ปรับแต่งพื้นหลังฝั่งซ้ายของหน้าเข้าสู่ระบบ (<code className="rounded bg-zinc-100 px-1 py-0.5 dark:bg-zinc-800">/{schoolCode}/login</code>) ให้แสดงภาพบรรยากาศโรงเรียน/องค์กร หรือภาพกราฟิกที่ออกแบบเองได้
        </p>

        <div className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(LOGIN_BG_MODES) as LoginBgMode[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setLoginOpts({ ...loginOpts, bgMode: k })}
              className={`rounded-lg border p-3 text-left transition ${
                loginOpts.bgMode === k
                  ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 dark:bg-blue-950/40"
                  : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/60"
              }`}
            >
              <span className="block text-sm font-medium">{LOGIN_BG_MODES[k].label}</span>
              <span className="mt-0.5 block text-xs text-zinc-500 dark:text-zinc-400">{LOGIN_BG_MODES[k].hint}</span>
            </button>
          ))}
        </div>

        {loginOpts.bgMode === "hero" && !hero && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
            ยังไม่ได้อัปโหลดภาพปกหน้าแรก (Hero) ด้านบน ระบบจะแสดงพื้นสีแบรนด์จนกว่าจะอัปโหลดภาพปก
          </p>
        )}

        {loginOpts.bgMode === "custom" && (
          <ImageField
            name=""
            label="ภาพพื้นหลังหน้าเข้าสู่ระบบ"
            hint="แนะนำภาพแนวตั้งหรือสี่เหลี่ยมจัตุรัสความละเอียดสูง (เช่น 1200×1600 px) · รองรับ JPG, PNG, WebP, GIF"
            uploadUrl={`/${schoolCode}/manage/upload`}
            preset="hero"
            initial={loginImage}
            value={loginImage}
            onChange={setLoginImage}
            previewClassName="aspect-[4/3] w-full max-w-sm object-cover"
          />
        )}

        {loginOpts.bgMode !== "brand" && (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium">โทนฟิล์มทับภาพ (เพื่อให้อ่านตัวอักษรชัดเจน)</span>
            <div className="grid gap-2 sm:grid-cols-3">
              {(Object.keys(LOGIN_OVERLAY_TONES) as LoginOverlayTone[]).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setLoginOpts({ ...loginOpts, overlay: k })}
                  className={`rounded-lg border p-2.5 text-left transition ${
                    loginOpts.overlay === k
                      ? "border-blue-600 bg-blue-50/70 ring-1 ring-blue-600 dark:bg-blue-950/40"
                      : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-700 dark:hover:bg-zinc-800/60"
                  }`}
                >
                  <span className="block text-sm font-medium">{LOGIN_OVERLAY_TONES[k].label}</span>
                  <span className="mt-0.5 block text-xs text-zinc-500 dark:text-zinc-400">{LOGIN_OVERLAY_TONES[k].hint}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Live miniature preview of the login page */}
        {(() => {
          const previewImg = loginOpts.bgMode === "custom" ? loginImage?.url : loginOpts.bgMode === "hero" ? hero?.url : undefined;
          const brandBg = useGradient ? `linear-gradient(135deg, ${color}, ${secondaryColor})` : color;
          return (
            <div className="overflow-hidden rounded-xl border border-zinc-200 shadow-sm dark:border-zinc-700">
              <div className="grid h-44 grid-cols-[1.05fr_1fr] bg-zinc-50 dark:bg-zinc-950">
                <div
                  className="relative flex flex-col justify-between overflow-hidden p-4 text-white"
                  style={{ background: brandBg }}
                >
                  {previewImg && (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element -- live login preview */}
                      <img src={previewImg} alt="" className="absolute inset-0 h-full w-full object-cover" />
                      {loginOpts.overlay === "brand" && (
                        <div
                          className="absolute inset-0"
                          style={{
                            background: `linear-gradient(150deg, color-mix(in srgb, ${color} 78%, #000) 0%, color-mix(in srgb, ${color} 45%, transparent) 55%, color-mix(in srgb, ${color} 82%, #000) 100%)`,
                          }}
                        />
                      )}
                      {loginOpts.overlay === "dark" && (
                        <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/35 to-black/75" />
                      )}
                      {loginOpts.overlay === "minimal" && (
                        <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/65" />
                      )}
                    </>
                  )}
                  <span className="relative inline-block w-fit rounded-full bg-white/20 px-2 py-0.5 text-[10px] backdrop-blur">
                    ← กลับหน้าหลัก
                  </span>
                  <div className="relative drop-shadow-sm">
                    <p className="text-[10px] opacity-85">ตัวอย่างฝั่งซ้ายหน้าล็อกอิน</p>
                    <p className="truncate text-sm font-bold">{schoolName}</p>
                  </div>
                  <div className="relative flex gap-2 text-[9px] opacity-80">
                    <span>• ข่าวสาร</span>
                    <span>• ธีม</span>
                    <span>• ปลอดภัย</span>
                  </div>
                </div>
                <div className="flex flex-col items-center justify-center gap-2 p-4">
                  <div className="w-full max-w-[140px] space-y-1.5 rounded-lg border border-zinc-200 bg-white p-2.5 dark:border-zinc-800 dark:bg-zinc-900">
                    <div className="h-2 w-12 rounded bg-zinc-300 dark:bg-zinc-700" />
                    <div className="h-4 w-full rounded bg-zinc-100 dark:bg-zinc-800" />
                    <div className="h-4 w-full rounded bg-zinc-100 dark:bg-zinc-800" />
                    <div className="h-4 w-full rounded" style={{ background: color }} />
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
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
