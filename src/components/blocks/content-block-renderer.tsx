"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AppIcon } from "@/components/icons/registry";
import {
  ANIMATED_TEXT_FONTS,
  ANIMATED_TEXT_SIZES,
  resolveBlockHref,
  type AnimatedTextConfig,
  type ContentBlockView,
  type ImageLinkEntry,
  type ImageLinksConfig,
  type PromoButtonEntry,
  type PromoButtonsConfig,
  type YouTubeGridConfig,
  type YouTubeVideoEntry,
} from "@/core/blocks/meta";

type Props = {
  block: ContentBlockView;
  schoolSeg: string;
  preview?: boolean;
};

/** Renders any of the 4 luxury ContentBlock kinds on public pages AND inside the back-office live preview. */
export function ContentBlockRenderer({ block, schoolSeg, preview = false }: Props) {
  switch (block.kind) {
    case "IMAGE_LINKS":
      return <ImageLinksBlock style={block.style} cfg={block.config as ImageLinksConfig} schoolSeg={schoolSeg} preview={preview} />;
    case "PROMO_BUTTONS":
      return <PromoButtonsBlock style={block.style} cfg={block.config as PromoButtonsConfig} schoolSeg={schoolSeg} preview={preview} />;
    case "ANIMATED_TEXT":
      return <AnimatedTextBlock style={block.style} cfg={block.config as AnimatedTextConfig} schoolSeg={schoolSeg} preview={preview} />;
    case "YOUTUBE_GRID":
      return <YouTubeGridBlock style={block.style} cfg={block.config as YouTubeGridConfig} />;
    default:
      return null;
  }
}

/* ==========================================================================
   Shared Header & Link Wrapper
   ========================================================================== */

function BlockHeader({ heading, subheading }: { heading?: string; subheading?: string }) {
  if (!heading && !subheading) return null;
  return (
    <div className="mb-5 flex flex-col gap-1 sm:mb-6">
      {heading && (
        <h2 className="text-xl font-bold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-50">
          {heading}
        </h2>
      )}
      {subheading && (
        <p className="text-sm text-zinc-600 sm:text-base dark:text-zinc-400">{subheading}</p>
      )}
    </div>
  );
}

function BlockLink({
  url,
  openNewTab,
  schoolSeg,
  preview,
  className,
  style,
  children,
}: {
  url?: string;
  openNewTab?: boolean;
  schoolSeg: string;
  preview?: boolean;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const resolved = resolveBlockHref(url, schoolSeg);
  if (!resolved || preview) {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  }
  if (resolved.external || openNewTab) {
    return (
      <a
        href={resolved.href}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        style={style}
      >
        {children}
      </a>
    );
  }
  return (
    <Link href={resolved.href} className={className} style={style}>
      {children}
    </Link>
  );
}

/* ==========================================================================
   1. IMAGE_LINKS (spotlight | grid | bento | strip | split)
   ========================================================================== */

const GRID_COLS: Record<number, string> = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};

function ImageLinkCard({
  item,
  schoolSeg,
  preview,
  className = "",
  aspect = "aspect-[16/10]",
  large = false,
}: {
  item: ImageLinkEntry;
  schoolSeg: string;
  preview?: boolean;
  className?: string;
  aspect?: string;
  large?: boolean;
}) {
  return (
    <BlockLink
      url={item.url}
      openNewTab={item.openNewTab}
      schoolSeg={schoolSeg}
      preview={preview}
      className={`group relative block overflow-hidden rounded-2xl border border-zinc-200/80 bg-zinc-900 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-xl dark:border-zinc-800 ${aspect} ${className}`}
    >
      {item.imageUrl ? (
        <img
          src={item.imageUrl}
          alt={item.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-zinc-800 to-zinc-900 text-zinc-500">
          <AppIcon name="gallery" className="h-10 w-10 opacity-40" />
        </div>
      )}
      <div
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent transition-opacity duration-300 group-hover:from-black/85"
        aria-hidden
      />
      {item.badge && (
        <span className="absolute top-3 left-3 inline-flex items-center rounded-full border border-white/25 bg-black/35 px-3 py-1 text-xs font-semibold tracking-wide text-white backdrop-blur-md">
          {item.badge}
        </span>
      )}
      <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-4 sm:p-5">
        <div className="min-w-0">
          <h3 className={`font-bold text-white drop-shadow-sm ${large ? "text-lg sm:text-2xl" : "text-base sm:text-lg"} line-clamp-2`}>
            {item.title}
          </h3>
          {item.subtitle && (
            <p className={`mt-1 text-white/80 ${large ? "text-sm sm:text-base" : "text-xs sm:text-sm"} line-clamp-2`}>
              {item.subtitle}
            </p>
          )}
        </div>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/15 text-white backdrop-blur-md transition-all duration-300 group-hover:translate-x-0.5 group-hover:bg-white group-hover:text-zinc-900">
          <AppIcon name={item.openNewTab || /^https?:\/\//i.test(item.url) ? "external" : "next"} className="h-4 w-4" />
        </span>
      </div>
    </BlockLink>
  );
}

function ImageLinksBlock({
  style,
  cfg,
  schoolSeg,
  preview,
}: {
  style: string;
  cfg: ImageLinksConfig;
  schoolSeg: string;
  preview?: boolean;
}) {
  const items = Array.isArray(cfg.items) ? cfg.items : [];
  if (items.length === 0) return null;

  if (style === "spotlight") {
    const first = items[0];
    return (
      <section className="w-full">
        <BlockHeader heading={cfg.heading} subheading={cfg.subheading} />
        <ImageLinkCard
          item={first}
          schoolSeg={schoolSeg}
          preview={preview}
          aspect="aspect-[16/9] sm:aspect-[21/9]"
          className="rounded-3xl shadow-lg"
          large
        />
      </section>
    );
  }

  if (style === "bento") {
    const [first, ...rest] = items;
    return (
      <section className="w-full">
        <BlockHeader heading={cfg.heading} subheading={cfg.subheading} />
        <div className="grid gap-4 lg:grid-cols-3 lg:grid-rows-2">
          <ImageLinkCard
            item={first}
            schoolSeg={schoolSeg}
            preview={preview}
            aspect="aspect-[16/10] lg:aspect-auto lg:min-h-[360px]"
            className="lg:col-span-2 lg:row-span-2 rounded-3xl"
            large
          />
          {rest.slice(0, 2).map((item) => (
            <ImageLinkCard
              key={item.id}
              item={item}
              schoolSeg={schoolSeg}
              preview={preview}
              aspect="aspect-[16/10] lg:aspect-auto lg:min-h-[172px]"
              className="rounded-2xl"
            />
          ))}
        </div>
        {rest.length > 2 && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {rest.slice(2).map((item) => (
              <ImageLinkCard key={item.id} item={item} schoolSeg={schoolSeg} preview={preview} />
            ))}
          </div>
        )}
      </section>
    );
  }

  if (style === "split") {
    return (
      <section className="w-full">
        <BlockHeader heading={cfg.heading} subheading={cfg.subheading} />
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <ImageLinkCard key={item.id} item={item} schoolSeg={schoolSeg} preview={preview} aspect="aspect-[16/10]" className="rounded-3xl" large />
          ))}
        </div>
      </section>
    );
  }

  if (style === "strip") {
    return (
      <section className="w-full">
        <BlockHeader heading={cfg.heading} subheading={cfg.subheading} />
        <HorizontalStripCarousel>
          {items.map((item) => (
            <div key={item.id} className="w-[82vw] max-w-[360px] shrink-0 snap-start sm:w-[320px]">
              <ImageLinkCard item={item} schoolSeg={schoolSeg} preview={preview} />
            </div>
          ))}
        </HorizontalStripCarousel>
      </section>
    );
  }

  // default: grid
  const colsCls = GRID_COLS[cfg.cols] ?? GRID_COLS[3];
  return (
    <section className="w-full">
      <BlockHeader heading={cfg.heading} subheading={cfg.subheading} />
      <div className={`grid gap-4 ${colsCls}`}>
        {items.map((item) => (
          <ImageLinkCard key={item.id} item={item} schoolSeg={schoolSeg} preview={preview} />
        ))}
      </div>
    </section>
  );
}

/* ==========================================================================
   2. PROMO_BUTTONS (hero | shimmer | glass | banner)
   ========================================================================== */

const PROMO_COLS: Record<number, string> = {
  1: "grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};

function PromoButtonsBlock({
  style,
  cfg,
  schoolSeg,
  preview,
}: {
  style: string;
  cfg: PromoButtonsConfig;
  schoolSeg: string;
  preview?: boolean;
}) {
  const items = Array.isArray(cfg.items) ? cfg.items : [];
  if (items.length === 0) return null;
  const colsCls = PROMO_COLS[cfg.cols] ?? PROMO_COLS[3];

  if (style === "hero") {
    return (
      <section className="w-full">
        <BlockHeader heading={cfg.heading} subheading={cfg.subheading} />
        <div className="flex flex-col gap-4">
          {items.map((item) => (
            <PromoHeroItem key={item.id} item={item} schoolSeg={schoolSeg} preview={preview} />
          ))}
        </div>
      </section>
    );
  }

  if (style === "shimmer") {
    return (
      <section className="w-full">
        <BlockHeader heading={cfg.heading} subheading={cfg.subheading} />
        <div className={`grid gap-4 ${colsCls}`}>
          {items.map((item) => {
            const c = item.color || "#2563eb";
            return (
              <BlockLink
                key={item.id}
                url={item.url}
                openNewTab={item.openNewTab}
                schoolSeg={schoolSeg}
                preview={preview}
                className="block-shimmer-sweep group relative flex items-center gap-4 overflow-hidden rounded-2xl px-5 py-4 text-white shadow-lg transition-all duration-300 hover:-translate-y-1 hover:shadow-2xl sm:px-6 sm:py-5"
                style={{
                  background: `linear-gradient(135deg, ${c}, color-mix(in srgb, ${c} 68%, #0f172a))`,
                  boxShadow: `0 12px 28px -10px color-mix(in srgb, ${c} 55%, transparent)`,
                }}
              >
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 backdrop-blur-md transition-transform duration-300 group-hover:scale-110">
                  <AppIcon name={item.iconName || "sparkles"} className="h-6 w-6" />
                </span>
                <span className="min-w-0 flex-1">
                  {item.badge && (
                    <span className="mb-1 inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold tracking-wide">
                      {item.badge}
                    </span>
                  )}
                  <span className="block text-base font-bold leading-snug sm:text-lg">{item.title}</span>
                  {item.subtitle && (
                    <span className="mt-0.5 block text-xs text-white/80 sm:text-sm line-clamp-2">{item.subtitle}</span>
                  )}
                </span>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 transition-transform duration-300 group-hover:translate-x-1">
                  <AppIcon name="next" className="h-4 w-4" />
                </span>
              </BlockLink>
            );
          })}
        </div>
      </section>
    );
  }

  if (style === "glass") {
    return (
      <section className="w-full">
        <BlockHeader heading={cfg.heading} subheading={cfg.subheading} />
        <div className={`grid gap-4 ${colsCls}`}>
          {items.map((item) => {
            const c = item.color || "#2563eb";
            return (
              <BlockLink
                key={item.id}
                url={item.url}
                openNewTab={item.openNewTab}
                schoolSeg={schoolSeg}
                preview={preview}
                className="group relative flex flex-col justify-between gap-4 overflow-hidden rounded-2xl border border-white/60 bg-white/70 p-5 shadow-sm backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:shadow-xl dark:border-white/10 dark:bg-zinc-900/65"
              >
                <span
                  className="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full opacity-20 blur-2xl transition-opacity duration-300 group-hover:opacity-35"
                  style={{ background: c }}
                  aria-hidden
                />
                <div className="flex items-start justify-between gap-3">
                  <span
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border text-white shadow-md transition-transform duration-300 group-hover:scale-105"
                    style={{
                      background: `linear-gradient(135deg, ${c}, color-mix(in srgb, ${c} 75%, #000))`,
                      borderColor: `color-mix(in srgb, ${c} 40%, white)`,
                    }}
                  >
                    <AppIcon name={item.iconName || "sparkles"} className="h-6 w-6" />
                  </span>
                  {item.badge && (
                    <span
                      className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
                      style={{
                        background: `color-mix(in srgb, ${c} 14%, transparent)`,
                        color: c,
                      }}
                    >
                      {item.badge}
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-zinc-900 sm:text-lg dark:text-zinc-50">{item.title}</h3>
                  {item.subtitle && (
                    <p className="mt-1 text-xs text-zinc-600 sm:text-sm dark:text-zinc-400">{item.subtitle}</p>
                  )}
                </div>
              </BlockLink>
            );
          })}
        </div>
      </section>
    );
  }

  // banner style
  return (
    <section className="w-full">
      <BlockHeader heading={cfg.heading} subheading={cfg.subheading} />
      <div className={`grid gap-3.5 ${colsCls}`}>
        {items.map((item) => {
          const c = item.color || "#2563eb";
          return (
            <BlockLink
              key={item.id}
              url={item.url}
              openNewTab={item.openNewTab}
              schoolSeg={schoolSeg}
              preview={preview}
              className="group flex items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-zinc-300 hover:shadow-lg dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
            >
              <span
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white shadow-sm transition-transform duration-300 group-hover:scale-105"
                style={{ background: `linear-gradient(135deg, ${c}, color-mix(in srgb, ${c} 72%, #0f172a))` }}
              >
                <AppIcon name={item.iconName || "sparkles"} className="h-7 w-7" />
              </span>
              <span className="min-w-0 flex-1">
                {item.badge && (
                  <span className="mb-0.5 inline-block text-[11px] font-semibold uppercase tracking-wider" style={{ color: c }}>
                    {item.badge}
                  </span>
                )}
                <span className="block text-base font-bold text-zinc-900 dark:text-zinc-50">{item.title}</span>
                {item.subtitle && (
                  <span className="mt-0.5 block text-xs text-zinc-600 sm:text-sm dark:text-zinc-400 line-clamp-2">{item.subtitle}</span>
                )}
              </span>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 transition-all duration-300 group-hover:translate-x-1 group-hover:bg-zinc-900 group-hover:text-white dark:bg-zinc-800 dark:text-zinc-300 dark:group-hover:bg-white dark:group-hover:text-zinc-900">
                <AppIcon name="next" className="h-4 w-4" />
              </span>
            </BlockLink>
          );
        })}
      </div>
    </section>
  );
}

function PromoHeroItem({ item, schoolSeg, preview }: { item: PromoButtonEntry; schoolSeg: string; preview?: boolean }) {
  const c = item.color || "#1d4ed8";
  return (
    <BlockLink
      url={item.url}
      openNewTab={item.openNewTab}
      schoolSeg={schoolSeg}
      preview={preview}
      className="group relative flex flex-col items-start justify-between gap-5 overflow-hidden rounded-3xl p-6 text-white shadow-xl transition-transform duration-300 hover:-translate-y-0.5 sm:flex-row sm:items-center sm:p-8"
      style={{
        background: `radial-gradient(circle at 88% 15%, rgb(255 255 255 / 0.22), transparent 45%), linear-gradient(125deg, ${c}, color-mix(in srgb, ${c} 58%, #090d1a))`,
      }}
    >
      <div className="flex items-start gap-4 sm:items-center">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/25 bg-white/15 backdrop-blur-md">
          <AppIcon name={item.iconName || "sparkles"} className="h-7 w-7" />
        </span>
        <div>
          {item.badge && (
            <span className="mb-1.5 inline-flex rounded-full border border-white/25 bg-white/15 px-3 py-0.5 text-xs font-semibold backdrop-blur-sm">
              {item.badge}
            </span>
          )}
          <h3 className="text-xl font-extrabold tracking-tight sm:text-2xl">{item.title}</h3>
          {item.subtitle && <p className="mt-1 text-sm text-white/85 sm:text-base">{item.subtitle}</p>}
        </div>
      </div>
      <span className="inline-flex shrink-0 items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-zinc-900 shadow-md transition-all duration-300 group-hover:scale-105 group-hover:shadow-lg">
        <AppIcon name={item.openNewTab || /^https?:\/\//i.test(item.url) ? "external" : "next"} className="h-4 w-4" />
      </span>
    </BlockLink>
  );
}

/* ==========================================================================
   3. ANIMATED_TEXT (shimmer | rise | typewriter | glow | marquee | badge)
   ========================================================================== */

function TypewriterText({ text }: { text: string }) {
  const [count, setCount] = useState(text.length);

  useEffect(() => {
    const chars = Array.from(text);
    let idx = 0;
    const timer = window.setInterval(() => {
      idx += 1;
      if (idx > chars.length + 14) idx = 0;
      setCount(Math.min(idx, chars.length));
    }, 85);
    return () => window.clearInterval(timer);
  }, [text]);

  const shown = Array.from(text).slice(0, count).join("");
  return (
    <span>
      {shown}
      <span className="block-caret bg-current" aria-hidden />
    </span>
  );
}

function AnimatedTextBlock({
  style,
  cfg,
  schoolSeg,
  preview,
}: {
  style: string;
  cfg: AnimatedTextConfig;
  schoolSeg: string;
  preview?: boolean;
}) {
  const text = (cfg.text ?? "").trim();
  if (!text) return null;

  const fontMeta = ANIMATED_TEXT_FONTS[cfg.font] ?? ANIMATED_TEXT_FONTS.chonburi;
  const sizeCss = (ANIMATED_TEXT_SIZES[cfg.size] ?? ANIMATED_TEXT_SIZES.lg).css;
  const from = cfg.colorFrom || "#1d4ed8";
  const to = cfg.colorTo || "#d97706";
  const alignCls =
    cfg.align === "left"
      ? "items-start text-left"
      : cfg.align === "right"
        ? "items-end text-right"
        : "items-center text-center";
  const fontUrl = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fontMeta.google)}&display=swap`;

  const innerContent =
    style === "marquee" ? (
      <div className="block-marquee-wrap w-full overflow-hidden py-4 [mask-image:linear-gradient(90deg,transparent,black_8%,black_92%,transparent)]">
        <div className="block-marquee-track gap-10">
          {[0, 1, 2, 3].map((k) => (
            <span
              key={k}
              className="block-anim-shimmer shrink-0 whitespace-nowrap px-[0.12em] py-[0.32em] font-bold leading-[1.65]"
              style={{
                fontFamily: fontMeta.family,
                fontSize: sizeCss,
                backgroundImage: `linear-gradient(120deg, ${from}, ${to}, ${from})`,
              }}
            >
              {text} &nbsp;✦&nbsp;
            </span>
          ))}
        </div>
      </div>
    ) : (
      <div className={`flex flex-col gap-3 py-4 sm:py-6 ${alignCls}`}>
        {cfg.badge && (
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-xs font-semibold tracking-wide backdrop-blur-md"
            style={{
              borderColor: `color-mix(in srgb, ${from} 30%, transparent)`,
              background: `color-mix(in srgb, ${from} 10%, transparent)`,
              color: from,
            }}
          >
            <AppIcon name="sparkles" className="h-3.5 w-3.5" />
            {cfg.badge}
          </span>
        )}
        <div
          className={`max-w-4xl px-[0.14em] py-[0.3em] -my-[0.22em] font-bold leading-[1.65] tracking-normal ${
            style === "shimmer"
              ? "block-anim-shimmer"
              : style === "rise"
                ? "block-anim-rise"
                : style === "glow"
                  ? "block-anim-glow"
                  : ""
          }`}
          style={{
            fontFamily: fontMeta.family,
            fontSize: sizeCss,
            ...(style === "shimmer"
              ? { backgroundImage: `linear-gradient(120deg, ${from}, ${to}, ${from})` }
              : style === "glow"
                ? ({ color: from, "--glow-c": to } as React.CSSProperties)
                : {
                    backgroundImage: `linear-gradient(120deg, ${from}, ${to})`,
                    WebkitBackgroundClip: "text",
                    backgroundClip: "text",
                    color: "transparent",
                  }),
          }}
        >
          {style === "typewriter" ? <TypewriterText text={text} /> : text}
        </div>
        {style === "badge" && (
          <div
            className="h-1 w-24 rounded-full"
            style={{ background: `linear-gradient(90deg, ${from}, ${to})` }}
            aria-hidden
          />
        )}
        {cfg.subtext && (
          <p className="max-w-2xl text-sm text-zinc-600 sm:text-base dark:text-zinc-300">
            {cfg.subtext}
          </p>
        )}
      </div>
    );

  return (
    <section className="w-full">
      <link rel="stylesheet" href={fontUrl} />
      {cfg.url ? (
        <BlockLink
          url={cfg.url}
          openNewTab={cfg.openNewTab}
          schoolSeg={schoolSeg}
          preview={preview}
          className="group block rounded-3xl transition-transform duration-300 hover:scale-[1.01]"
        >
          {innerContent}
        </BlockLink>
      ) : (
        innerContent
      )}
    </section>
  );
}

/* ==========================================================================
   4. YOUTUBE_GRID (cinema | grid | bento | shorts) — Lite Facade
   ========================================================================== */

function LiteYouTubePlayer({
  video,
  active,
  onPlay,
  aspect = "aspect-video",
  className = "",
}: {
  video: YouTubeVideoEntry;
  active: boolean;
  onPlay: () => void;
  aspect?: string;
  className?: string;
}) {
  return (
    <div className={`relative overflow-hidden rounded-2xl bg-zinc-950 shadow-md ${aspect} ${className}`}>
      {active ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${video.videoId}?autoplay=1&rel=0`}
          title={video.title || "YouTube video"}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="h-full w-full border-0"
        />
      ) : (
        <button
          type="button"
          onClick={onPlay}
          aria-label={video.title || "YouTube"}
          className="group relative block h-full w-full cursor-pointer text-left"
        >
          <img
            src={`https://i.ytimg.com/vi/${video.videoId}/hqdefault.jpg`}
            alt={video.title || "YouTube thumbnail"}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-black/10 transition-colors duration-300 group-hover:bg-black/30" />
          <span className="absolute top-1/2 left-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/40 bg-white/20 text-white shadow-2xl backdrop-blur-md transition-all duration-300 group-hover:scale-110 group-hover:bg-red-600 group-hover:border-red-400">
            <svg viewBox="0 0 24 24" className="ml-1 h-7 w-7 fill-current" aria-hidden>
              <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11.02-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z" />
            </svg>
          </span>
        </button>
      )}
    </div>
  );
}

const YT_COLS: Record<number, string> = {
  1: "grid-cols-1",
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};

function YouTubeGridBlock({ style, cfg }: { style: string; cfg: YouTubeGridConfig }) {
  const items = Array.isArray(cfg.items) ? cfg.items.filter((v) => v.videoId) : [];
  const [playingIds, setPlayingIds] = useState<Record<string, boolean>>({});
  const [cinemaIndex, setCinemaIndex] = useState(0);
  const [cinemaPlaying, setCinemaPlaying] = useState(false);

  if (items.length === 0) return null;

  const markPlaying = (id: string) => setPlayingIds((prev) => ({ ...prev, [id]: true }));

  if (style === "cinema") {
    const safeIdx = cinemaIndex < items.length ? cinemaIndex : 0;
    const activeVideo = items[safeIdx];
    return (
      <section className="w-full">
        <BlockHeader heading={cfg.heading} subheading={cfg.subheading} />
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <LiteYouTubePlayer
              key={activeVideo.id}
              video={activeVideo}
              active={cinemaPlaying}
              onPlay={() => setCinemaPlaying(true)}
              className="rounded-3xl shadow-xl"
            />
            <div className="mt-3 px-1">
              <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">{activeVideo.title}</h3>
              {activeVideo.subtitle && (
                <p className="mt-0.5 text-sm text-zinc-600 dark:text-zinc-400">{activeVideo.subtitle}</p>
              )}
            </div>
          </div>
          <div className="flex flex-col gap-2.5 lg:col-span-4 lg:max-h-[440px] lg:overflow-y-auto lg:pr-1">
            {items.map((v, idx) => {
              const isCurrent = idx === safeIdx;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setCinemaIndex(idx);
                    setCinemaPlaying(true);
                  }}
                  className={`group flex items-center gap-3 rounded-2xl border p-2.5 text-left transition-all ${
                    isCurrent
                      ? "border-blue-500/60 bg-blue-50/70 shadow-sm dark:border-blue-400/50 dark:bg-blue-950/40"
                      : "border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800/80"
                  }`}
                >
                  <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-xl bg-zinc-900">
                    <img
                      src={`https://i.ytimg.com/vi/${v.videoId}/mqdefault.jpg`}
                      alt={v.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/25 text-white">
                      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden>
                        <path d="M8 5.14v13.72a1 1 0 0 0 1.52.85l11.02-6.86a1 1 0 0 0 0-1.7L9.52 4.29A1 1 0 0 0 8 5.14Z" />
                      </svg>
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="line-clamp-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">{v.title}</div>
                    {v.subtitle && (
                      <div className="mt-0.5 line-clamp-1 text-xs text-zinc-500 dark:text-zinc-400">{v.subtitle}</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    );
  }

  if (style === "bento") {
    const [first, ...rest] = items;
    return (
      <section className="w-full">
        <BlockHeader heading={cfg.heading} subheading={cfg.subheading} />
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="flex flex-col gap-2 lg:col-span-2">
            <LiteYouTubePlayer
              video={first}
              active={Boolean(playingIds[first.id])}
              onPlay={() => markPlaying(first.id)}
              className="rounded-3xl"
            />
            <h3 className="px-1 text-base font-bold text-zinc-900 sm:text-lg dark:text-zinc-50">{first.title}</h3>
            {first.subtitle && <p className="px-1 text-sm text-zinc-600 dark:text-zinc-400">{first.subtitle}</p>}
          </div>
          <div className="flex flex-col gap-4">
            {rest.slice(0, 2).map((v) => (
              <div key={v.id} className="flex flex-col gap-1.5">
                <LiteYouTubePlayer video={v} active={Boolean(playingIds[v.id])} onPlay={() => markPlaying(v.id)} />
                <h3 className="line-clamp-2 px-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">{v.title}</h3>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (style === "shorts") {
    return (
      <section className="w-full">
        <BlockHeader heading={cfg.heading} subheading={cfg.subheading} />
        <HorizontalStripCarousel>
          {items.map((v) => (
            <div key={v.id} className="w-[62vw] max-w-[240px] shrink-0 snap-start">
              <LiteYouTubePlayer
                video={v}
                active={Boolean(playingIds[v.id])}
                onPlay={() => markPlaying(v.id)}
                aspect="aspect-[9/16]"
                className="rounded-3xl"
              />
              <h3 className="mt-2 line-clamp-2 px-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">{v.title}</h3>
            </div>
          ))}
        </HorizontalStripCarousel>
      </section>
    );
  }

  // default: grid with configurable cols x rows
  const cols = cfg.cols || 3;
  const rows = cfg.rows || 1;
  const shown = items.slice(0, cols * rows);
  return (
    <section className="w-full">
      <BlockHeader heading={cfg.heading} subheading={cfg.subheading} />
      <div className={`grid gap-5 ${YT_COLS[cols] ?? YT_COLS[3]}`}>
        {shown.map((v) => (
          <div key={v.id} className="flex flex-col gap-2">
            <LiteYouTubePlayer video={v} active={Boolean(playingIds[v.id])} onPlay={() => markPlaying(v.id)} />
            <div className="px-1">
              <h3 className="line-clamp-2 text-sm font-bold text-zinc-900 sm:text-base dark:text-zinc-50">{v.title}</h3>
              {v.subtitle && (
                <p className="mt-0.5 line-clamp-2 text-xs text-zinc-600 sm:text-sm dark:text-zinc-400">{v.subtitle}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ==========================================================================
   Shared Liquid Glass Horizontal Carousel (for ImageLinks strip & YouTube shorts)
   ========================================================================== */

function HorizontalStripCarousel({ children }: { children: React.ReactNode }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const sync = () => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  useEffect(() => {
    const raf = requestAnimationFrame(sync);
    window.addEventListener("resize", sync);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", sync);
    };
  }, []);

  const step = (dir: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: dir * Math.max(280, el.clientWidth * 0.78), behavior: "smooth" });
  };

  return (
    <div className="relative">
      <div
        ref={scrollerRef}
        onScroll={sync}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </div>
      {canPrev && (
        <button
          type="button"
          onClick={() => step(-1)}
          aria-label="Previous"
          className="hidden sm:flex absolute top-1/2 left-2 z-10 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-white/75 text-zinc-800 shadow-lg backdrop-blur-xl transition-all hover:scale-105 hover:bg-white dark:border-white/15 dark:bg-zinc-900/75 dark:text-white"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m15 18-6-6 6-6" />
          </svg>
        </button>
      )}
      {canNext && (
        <button
          type="button"
          onClick={() => step(1)}
          aria-label="Next"
          className="hidden sm:flex absolute top-1/2 right-2 z-10 h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-white/75 text-zinc-800 shadow-lg backdrop-blur-xl transition-all hover:scale-105 hover:bg-white dark:border-white/15 dark:bg-zinc-900/75 dark:text-white"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="m9 18 6-6-6-6" />
          </svg>
        </button>
      )}
    </div>
  );
}
