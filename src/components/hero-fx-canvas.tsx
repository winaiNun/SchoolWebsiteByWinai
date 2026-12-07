"use client";

import { useEffect, useRef } from "react";
import type { HeroFxIntensity, HeroFxStyle } from "@/core/site/layout";

type Props = {
  fx: HeroFxStyle;
  intensity?: HeroFxIntensity;
  accentColor?: string;
  /** When true (e.g. Clean White hero in light mode), draws dark/brand-tinted lines so they show clearly on white */
  lightSurface?: boolean;
  className?: string;
};

const ALPHA_SCALE: Record<HeroFxIntensity, number> = {
  subtle: 0.55,
  medium: 0.85,
  vivid: 1.15,
};

/**
 * Lightweight zero-dependency HTML5 Canvas 2D mouse-interactive overlay for Hero banners.
 * Pauses automatically via IntersectionObserver when scrolled off-screen and respects prefers-reduced-motion.
 */
export function HeroFxCanvas({ fx, intensity = "medium", accentColor = "#38bdf8", lightSurface = false, className = "" }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (fx === "none") return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const parent = canvas.parentElement;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const alphaK = ALPHA_SCALE[intensity] ?? 0.85;
    const isLightBg = () => lightSurface && document.documentElement.dataset.theme !== "dark";
    const baseRgb = () => (isLightBg() ? "37,99,235" : "255,255,255");
    const hiRgb = () => (isLightBg() ? "29,78,216" : "186,230,253");

    let w = 0;
    let h = 0;
    let dpr = 1;
    let rafId = 0;
    let visible = true;
    let t = 0;

    const mouse = { x: -9999, y: -9999, nx: 0, ny: 0, active: false };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      w = Math.max(1, rect.width);
      h = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const isSmall = w < 640;

    // Seed deterministic-feeling particles for constellation / fireflies / orbital
    type Dot = { x: number; y: number; vx: number; vy: number; r: number; phase: number; depth: number; shape: number };
    const count =
      fx === "constellation"
        ? isSmall
          ? 24
          : 52
        : fx === "fireflies"
          ? isSmall
            ? 20
            : 44
          : fx === "orbital"
            ? isSmall
              ? 12
              : 22
            : 0;

    const dots: Dot[] = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * (fx === "constellation" ? 0.55 : 0.35),
      vy: fx === "fireflies" ? -(0.22 + Math.random() * 0.45) : (Math.random() - 0.5) * 0.45,
      r: fx === "fireflies" ? 2 + Math.random() * 5.5 : fx === "orbital" ? 10 + Math.random() * 26 : 1.5 + Math.random() * 2,
      phase: Math.random() * Math.PI * 2,
      depth: 0.4 + Math.random() * 1.1,
      shape: i % 3,
    }));

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
      mouse.nx = (mouse.x / Math.max(1, w) - 0.5) * 2;
      mouse.ny = (mouse.y / Math.max(1, h) - 0.5) * 2;
      mouse.active = true;
    };
    const onLeave = () => {
      mouse.active = false;
      mouse.x = -9999;
      mouse.y = -9999;
    };

    const listenTarget = parent ?? canvas;
    listenTarget.addEventListener("pointermove", onMove, { passive: true });
    listenTarget.addEventListener("pointerleave", onLeave);
    window.addEventListener("resize", resize);

    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 },
    );
    io.observe(canvas);

    const drawConstellation = () => {
      const linkDist = isSmall ? 105 : 145;
      const mouseDist = isSmall ? 130 : 190;
      for (const p of dots) {
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;
        if (mouse.active) {
          const dx = mouse.x - p.x;
          const dy = mouse.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d > 18 && d < mouseDist) {
            p.x += (dx / d) * 0.28;
            p.y += (dy / d) * 0.28;
          }
        }
      }
      for (let i = 0; i < dots.length; i++) {
        const a = dots[i];
        for (let j = i + 1; j < dots.length; j++) {
          const b = dots[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < linkDist) {
            const op = (1 - d / linkDist) * 0.34 * alphaK;
            ctx.strokeStyle = `rgba(${baseRgb()},${op.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
        if (mouse.active) {
          const dm = Math.hypot(a.x - mouse.x, a.y - mouse.y);
          if (dm < mouseDist) {
            const op = (1 - dm / mouseDist) * 0.62 * alphaK;
            ctx.strokeStyle = `rgba(${hiRgb()},${op.toFixed(3)})`;
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(mouse.x, mouse.y);
            ctx.stroke();
          }
        }
        ctx.fillStyle = `rgba(${baseRgb()},${Math.min(1, 0.72 * alphaK).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const drawOrbital = () => {
      const px = mouse.active ? mouse.nx * 24 : Math.sin(t * 0.4) * 10;
      const py = mouse.active ? mouse.ny * 16 : Math.cos(t * 0.35) * 8;

      // Translucent orbital rings on right & left
      const rings = [
        { cx: w * 0.82 + px * 0.7, cy: h * 0.46 + py * 0.7, r: Math.min(w, h) * 0.36, rot: t * 0.12 },
        { cx: w * 0.16 - px * 0.5, cy: h * 0.62 - py * 0.5, r: Math.min(w, h) * 0.24, rot: -t * 0.15 },
      ];
      for (const rg of rings) {
        ctx.save();
        ctx.translate(rg.cx, rg.cy);
        ctx.rotate(rg.rot);
        ctx.strokeStyle = `rgba(255,255,255,${(0.2 * alphaK).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.arc(0, 0, rg.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // Orbiting luminous satellite dot
        ctx.fillStyle = `rgba(253,224,71,${Math.min(1, 0.85 * alphaK).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(rg.r, 0, 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Floating geometric prisms/circles with parallax
      for (const p of dots) {
        const x = p.x + px * p.depth + Math.sin(t * 0.7 + p.phase) * 8;
        const y = p.y + py * p.depth + Math.cos(t * 0.6 + p.phase) * 8;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(t * 0.18 * p.depth + p.phase);
        ctx.strokeStyle = `rgba(255,255,255,${(0.24 * alphaK).toFixed(3)})`;
        ctx.fillStyle = `rgba(255,255,255,${(0.06 * alphaK).toFixed(3)})`;
        ctx.lineWidth = 1.1;
        if (p.shape === 0) {
          ctx.beginPath();
          ctx.arc(0, 0, p.r * 0.55, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else if (p.shape === 1) {
          const s = p.r * 0.85;
          ctx.beginPath();
          ctx.roundRect(-s / 2, -s / 2, s, s, 4);
          ctx.fill();
          ctx.stroke();
        } else {
          // Hexagon
          const r = p.r * 0.6;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const ang = (k * Math.PI) / 3;
            const hx = Math.cos(ang) * r;
            const hy = Math.sin(ang) * r;
            if (k === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }
    };

    const drawAurora = () => {
      const tilt = mouse.active ? mouse.ny * 40 : 0;
      const shift = mouse.active ? mouse.nx * 60 : 0;
      const waves = [
        { yBase: h * 0.35, amp: 32, freq: 0.0045, speed: 0.9, c1: "rgba(56,189,248,", c2: "rgba(129,140,248," },
        { yBase: h * 0.62, amp: 26, freq: 0.0055, speed: -0.7, c1: "rgba(250,204,21,", c2: "rgba(244,114,182," },
      ];
      for (const wv of waves) {
        const grad = ctx.createLinearGradient(0, 0, w, h);
        grad.addColorStop(0, `${wv.c1}${(0.22 * alphaK).toFixed(3)})`);
        grad.addColorStop(0.5, `${wv.c2}${(0.18 * alphaK).toFixed(3)})`);
        grad.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(0, h);
        for (let x = 0; x <= w; x += 24) {
          const y =
            wv.yBase +
            Math.sin(x * wv.freq + t * wv.speed + shift * 0.01) * wv.amp +
            Math.cos(x * wv.freq * 0.5 - t * 0.5) * 14 +
            tilt * ((x / w) - 0.5);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();
      }
      // Subtle cursor spotlight glow
      if (mouse.active) {
        const rad = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 200);
        rad.addColorStop(0, `rgba(255,255,255,${(0.2 * alphaK).toFixed(3)})`);
        rad.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, w, h);
      }
    };

    const drawHexGrid = () => {
      const stepX = isSmall ? 46 : 54;
      const stepY = isSmall ? 40 : 46;
      const radius = isSmall ? 140 : 210;
      for (let row = 0; row * stepY <= h + stepY; row++) {
        const offsetX = row % 2 === 0 ? 0 : stepX / 2;
        for (let col = -1; col * stepX <= w + stepX; col++) {
          const x = col * stepX + offsetX;
          const y = row * stepY;
          const pulse = 0.5 + 0.5 * Math.sin(t * 1.4 + col * 0.6 + row * 0.5);
          let glow = 0.1 * pulse;
          if (mouse.active) {
            const d = Math.hypot(x - mouse.x, y - mouse.y);
            if (d < radius) glow = Math.max(glow, (1 - d / radius) * 0.85);
          }
          const op = Math.min(1, glow * alphaK);
          if (op < 0.03) continue;
          ctx.strokeStyle = `rgba(186,230,253,${(op * 0.55).toFixed(3)})`;
          ctx.lineWidth = 1;
          const r = stepX * 0.34;
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const ang = (k * Math.PI) / 3 + Math.PI / 6;
            const hx = x + Math.cos(ang) * r;
            const hy = y + Math.sin(ang) * r;
            if (k === 0) ctx.moveTo(hx, hy);
            else ctx.lineTo(hx, hy);
          }
          ctx.closePath();
          ctx.stroke();

          ctx.fillStyle = `rgba(255,255,255,${(op * 0.9).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(x, y, 1.5 + op * 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    };

    const drawFireflies = () => {
      for (const p of dots) {
        p.x += p.vx + Math.sin(t + p.phase) * 0.25;
        p.y += p.vy;
        if (p.y < -16) {
          p.y = h + 16;
          p.x = Math.random() * w;
        }
        if (p.x < -16) p.x = w + 16;
        if (p.x > w + 16) p.x = -16;
        if (mouse.active) {
          const dx = p.x - mouse.x;
          const dy = p.y - mouse.y;
          const d = Math.hypot(dx, dy);
          if (d > 1 && d < 120) {
            p.x += (dx / d) * 1.1;
            p.y += (dy / d) * 1.1;
          }
        }
        const twinkle = 0.45 + 0.55 * Math.sin(t * 2.1 + p.phase);
        const op = Math.min(1, twinkle * 0.65 * alphaK);
        const rad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3.2);
        rad.addColorStop(0, `rgba(255,255,255,${op.toFixed(3)})`);
        rad.addColorStop(0.45, `rgba(253,230,138,${(op * 0.55).toFixed(3)})`);
        rad.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = rad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const frame = () => {
      if (visible) {
        ctx.clearRect(0, 0, w, h);
        t += 0.016;
        if (fx === "constellation") drawConstellation();
        else if (fx === "orbital") drawOrbital();
        else if (fx === "aurora") drawAurora();
        else if (fx === "hexgrid") drawHexGrid();
        else if (fx === "fireflies") drawFireflies();
      }
      if (!reduced) rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      io.disconnect();
      listenTarget.removeEventListener("pointermove", onMove);
      listenTarget.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("resize", resize);
    };
  }, [fx, intensity, accentColor, lightSurface]);

  if (fx === "none") return null;
  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
