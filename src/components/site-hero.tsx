import Link from "next/link";
import type { Site } from "@/core/site/data";
import { label, videoTexts } from "@/core/site/label";
import { mediaUrl } from "@/core/site/urls";
import { focusPosition, HERO_MOBILE_ASPECTS, HERO_SHADE_LEVELS } from "@/core/site/layout";
import { BannerMedia } from "@/components/banner-media";
import { SchoolLogo } from "@/components/school-logo";
import { AppIcon } from "@/components/icons/registry";
import { HeroFxCanvas } from "@/components/hero-fx-canvas";

/**
 * Count visible Thai glyph columns (ignoring combining tone marks & vowels above/below)
 * and compute a fluid `clamp()` font-size so the school/district name fills 1 balanced line on mobile & desktop.
 */
function heroTitleStyle(name: string, singleRowBudget: boolean): { fontSize: string; nowrap: boolean } {
  const visualCols = name.replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, "").trim().length;
  const cols = Math.max(10, visualCols);
  const availVw = singleRowBudget ? 86 : 68;
  const idealVw = Math.min(7.4, Math.max(2.9, availVw / (cols * 0.57)));
  const minRem = Math.max(1.05, Math.min(1.65, 29 / Math.max(12, cols)));
  const maxRem = Math.max(2.0, Math.min(3.35, 66 / Math.max(14, cols)));
  return {
    fontSize: `clamp(${minRem.toFixed(2)}rem, ${idealVw.toFixed(2)}vw, ${maxRem.toFixed(2)}rem)`,
    nowrap: visualCols <= 36,
  };
}

/**
 * School/District Hero Banner — supports 4 alignments (including center-stack),
 * mobile overlay (slide-like fixed ratio) or classic stacked mode, and 5 mouse-interactive Canvas FX.
 * Placeable on ANY public page via PageSections.
 */
export function SiteHero({ site, fullBleed }: { site: Site; fullBleed: boolean }) {
  const { school, settings, modules } = site;
  const h = settings.layout.hero;
  const photo = settings.heroImageKey ? mediaUrl(school.code, settings.heroImageKey) : null;
  const video = settings.heroVideoKey ? mediaUrl(school.code, settings.heroVideoKey) : null;
  const hasMedia = Boolean(photo || video);
  const buttons = h.showButtons && (modules.news || modules.contact);
  const hasText = h.showWelcome || h.showName || (h.showMotto && settings.motto);
  const contentless = !h.showLogo && !hasText && !buttons;
  const focus = focusPosition(settings.layout.heroFocus);
  const showFx = h.fx !== "none" && (!hasMedia || h.fxOverMedia);
  const isMobileOverlay = hasMedia && h.mobileStyle === "overlay";
  const mobileRatioCss = (HERO_MOBILE_ASPECTS[h.mobileAspect] ?? HERO_MOBILE_ASPECTS["16/9"]).css;
  const heroStyle = h.style ?? "classic";
  const shadeOp = (HERO_SHADE_LEVELS[h.shadeLevel] ?? HERO_SHADE_LEVELS["45"]).opacity;
  const isCleanWhite = heroStyle === "clean-white";
  const isGlassCard = heroStyle === "glass-card";
  const isGlassTint = heroStyle === "glass-tint";

  const media = (
    <BannerMedia image={photo} video={video} focus={focus} videoOnPhone={h.videoOnPhone} texts={videoTexts(site)} priority />
  );

  const fxLayer = showFx ? (
    <HeroFxCanvas fx={h.fx} intensity={h.fxIntensity} accentColor={settings.primaryColor} lightSurface={isCleanWhite} className="-z-[5]" />
  ) : null;

  // Pure media/FX banner when all text/logo/buttons are hidden
  if (contentless) {
    if (!hasMedia && !showFx) return <h1 className="sr-only">{school.name}</h1>;
    return (
      <section className={`site-hero relative isolate overflow-hidden ${hasMedia ? "has-photo" : ""} ${fullBleed ? "full-bleed" : ""}`}>
        <h1 className="sr-only">{school.name}</h1>
        <div className="relative aspect-video max-h-[75vh] w-full sm:aspect-[21/9]">
          {hasMedia && media}
          {fxLayer}
        </div>
      </section>
    );
  }

  const isCenter = h.align === "center-stack";
  const isRight = h.align === "right-row";
  const isBottomLeft = h.align === "bottom-left";
  // On mobile (<640px) the logo always sits above the title, so all alignments enjoy the full horizontal width
  const titleSizing = heroTitleStyle(school.name, true);

  const logoEl = h.showLogo ? (
    <span
      className={`shrink-0 ${
        h.logoFrame === "circle"
          ? "rounded-full bg-white p-1.5 shadow-lg ring-4 ring-white/25 sm:p-2"
          : "drop-shadow-[0_6px_16px_rgba(0,0,0,0.45)]"
      }`}
    >
      <SchoolLogo
        site={site}
        className={
          h.logoFrame === "circle"
            ? isCenter
              ? "h-16 w-16 text-2xl sm:h-28 sm:w-28 sm:text-4xl lg:h-32 lg:w-32"
              : "h-14 w-14 text-2xl sm:h-24 sm:w-24 sm:text-4xl lg:h-28 lg:w-28"
            : isCenter
              ? "h-[4.5rem] w-[4.5rem] text-2xl sm:h-32 sm:w-32 sm:text-4xl lg:h-36 lg:w-36"
              : "h-16 w-16 text-2xl sm:h-28 sm:w-28 sm:text-4xl lg:h-32 lg:w-32"
        }
      />
    </span>
  ) : null;

  const textEl = hasText ? (
    <div className={`min-w-0 ${isCenter ? "flex w-full flex-col items-center text-center" : isRight ? "flex w-full flex-col items-end text-right" : ""}`}>
      {h.showWelcome && (
        <p
          className={`inline-block rounded-full px-3 py-0.5 text-xs font-medium tracking-wide backdrop-blur-sm sm:px-3.5 sm:py-1 sm:text-sm ${
            isCleanWhite
              ? "border border-[color-mix(in_srgb,var(--brand)_28%,transparent)] bg-[color-mix(in_srgb,var(--brand)_10%,transparent)] text-[var(--brand-text,var(--brand))] dark:border-white/20 dark:bg-white/10 dark:text-white"
              : "bg-white/15"
          }`}
        >
          {label(site, "home.hero.welcome")}
        </p>
      )}
      {h.showName && (
        <h1
          className={`mt-1.5 font-bold leading-[1.22] sm:mt-2.5 ${titleSizing.nowrap ? "whitespace-nowrap" : "text-balance"} ${
            isCleanWhite ? "text-zinc-900 dark:text-white" : "drop-shadow-sm"
          }`}
          style={{ fontSize: titleSizing.fontSize }}
        >
          {school.name}
        </h1>
      )}
      {h.showMotto && settings.motto && (
        <p
          className={`mt-1 max-w-2xl sm:mt-2.5 ${
            isCleanWhite ? "text-zinc-600 dark:text-zinc-300" : "opacity-90"
          } ${
            isMobileOverlay ? "line-clamp-2 text-xs sm:line-clamp-none sm:text-lg lg:text-xl" : "line-clamp-2 text-sm sm:line-clamp-none sm:text-xl"
          }`}
        >
          {settings.motto}
        </p>
      )}
    </div>
  ) : null;

  const buttonsEl = buttons ? (
    <div
      className={`flex flex-wrap gap-2.5 sm:gap-3 ${
        isCenter ? "justify-center" : isRight ? "justify-end" : "justify-start"
      } ${isMobileOverlay ? "mt-2.5 sm:mt-4" : "mt-3 sm:mt-5"}`}
    >
      {modules.news && (
        <Link
          href={`/${school.code}/news`}
          className={`inline-flex items-center justify-center gap-1.5 rounded-full font-semibold shadow-md transition-transform hover:-translate-y-0.5 ${
            isCleanWhite ? "btn-brand" : "bg-white text-zinc-900"
          } ${
            isMobileOverlay ? "px-4 py-2 text-xs sm:px-5 sm:py-2.5 sm:text-sm" : "flex-1 px-4 py-2.5 text-sm sm:flex-none sm:px-5"
          }`}
        >
          <AppIcon name="news" className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> {label(site, "home.hero.newsButton")}
        </Link>
      )}
      {modules.contact && (
        <Link
          href={`/${school.code}/contact`}
          className={`inline-flex items-center justify-center gap-1.5 rounded-full border font-semibold backdrop-blur-xs transition-colors ${
            isCleanWhite
              ? "border-zinc-300 text-zinc-800 hover:bg-zinc-100 dark:border-white/30 dark:text-white dark:hover:bg-white/10"
              : "border-current/55 hover:bg-white/15"
          } ${
            isMobileOverlay ? "px-4 py-2 text-xs sm:px-5 sm:py-2.5 sm:text-sm" : "flex-1 px-4 py-2.5 text-sm sm:flex-none sm:px-5"
          }`}
        >
          <AppIcon name="phone" className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> {label(site, "home.hero.contactButton")}
        </Link>
      )}
    </div>
  ) : null;

  const innerContent = isCenter ? (
    <div className={`mx-auto flex max-w-3xl flex-col items-center gap-2.5 text-center sm:gap-4 ${isGlassCard ? "hero-glass-panel px-5 py-5 sm:px-10 sm:py-8" : ""}`}>
      {logoEl}
      {textEl}
      {buttonsEl}
    </div>
  ) : (
    <div
      className={`flex flex-col gap-3 sm:items-center sm:gap-8 ${
        isRight ? "items-end text-right sm:flex-row-reverse sm:justify-start" : "items-start text-left sm:flex-row"
      } ${isGlassCard ? "hero-glass-panel px-5 py-5 sm:px-8 sm:py-7" : ""}`}
    >
      {logoEl}
      <div className="min-w-0 w-full sm:flex-1">
        {textEl}
        {buttonsEl}
      </div>
    </div>
  );

  return (
    <section
      className={`site-hero hero-style-${heroStyle} relative isolate overflow-hidden ${hasMedia ? "has-photo" : ""} ${
        isMobileOverlay ? "hero-mobile-overlay" : hasMedia ? "hero-mobile-stacked" : ""
      } ${fullBleed ? "full-bleed" : ""}`}
      style={
        {
          "--hero-shade-op": String(shadeOp),
          ...(isMobileOverlay ? { "--hero-m-ratio": mobileRatioCss } : {}),
        } as React.CSSProperties
      }
    >
      {hasMedia && (
        <>
          <div className={isMobileOverlay ? "absolute inset-0 -z-20" : "relative aspect-video sm:absolute sm:inset-0 sm:-z-20 sm:aspect-auto"}>
            {media}
          </div>
          {shadeOp > 0 && (
            <div
              aria-hidden
              className={`site-hero-shade pointer-events-none absolute inset-0 -z-10 ${isMobileOverlay ? "block" : "hidden sm:block"} ${
                isCenter ? "hero-shade-center" : isRight ? "hero-shade-right" : ""
              }`}
              style={{ opacity: isGlassCard ? Math.min(0.45, shadeOp) : shadeOp }}
            />
          )}
          {isGlassTint && <div aria-hidden className="hero-glass-aura pointer-events-none absolute inset-0 -z-[8]" />}
        </>
      )}
      {fxLayer}
      {!h.showName && <h1 className="sr-only">{school.name}</h1>}

      <div
        className={`hero-body relative z-10 flex w-full flex-col ${
          isBottomLeft ? "justify-end sm:pt-28 sm:pb-10 lg:pt-36 lg:pb-12" : "justify-center"
        } ${fullBleed ? "mx-auto max-w-[var(--site-max)] sm:px-6" : "sm:px-10"} ${
          isMobileOverlay ? "min-h-full px-4 py-5 sm:py-16 lg:py-20" : "px-5 py-6 sm:py-16 lg:py-20"
        }`}
      >
        {innerContent}
      </div>
    </section>
  );
}
