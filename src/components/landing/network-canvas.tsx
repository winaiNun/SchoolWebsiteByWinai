"use client";

import { useEffect, useRef } from "react";

type NodePoint = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  hue: string;
  phase: number;
  label?: string;
};

type Ripple = { x: number; y: number; r: number; alpha: number };

const HUB_LABELS = [
  { label: "เขตพื้นที่ (สพท.)", hue: "45, 212, 191" }, // teal
  { label: "โรงเรียนในสังกัด", hue: "56, 189, 248" }, // sky
  { label: "คลังสื่อ & สมศ.", hue: "129, 140, 248" }, // indigo
  { label: "งานทะเบียน & ปพ.", hue: "192, 132, 252" }, // violet
  { label: "องค์กร & หน่วยงาน", hue: "52, 211, 153" }, // emerald
  { label: "พอร์ตโฟลิโอครู", hue: "251, 191, 36" }, // amber
];

/**
 * Interactive 60fps circular-network background canvas.
 * Floating glowing circles connect into a living constellation and react smoothly to the mouse cursor
 * with magnetic connection beams and click ripples.
 */
export function NetworkCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;

    const mouse = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false };
    const ripples: Ripple[] = [];
    let nodes: NodePoint[] = [];

    const initNodes = () => {
      const count = Math.min(58, Math.max(28, Math.floor((width * height) / 22000)));
      const palette = ["56, 189, 248", "99, 102, 241", "45, 212, 191", "168, 85, 247"];
      nodes = [];

      // Place 6 featured circular hub nodes around the perimeter/middle
      HUB_LABELS.forEach((hub, idx) => {
        const angle = (idx / HUB_LABELS.length) * Math.PI * 2 - Math.PI / 6;
        const rx = width * 0.34;
        const ry = height * 0.32;
        nodes.push({
          x: width / 2 + Math.cos(angle) * rx,
          y: height / 2 + Math.sin(angle) * ry,
          vx: (Math.random() - 0.5) * 0.32,
          vy: (Math.random() - 0.5) * 0.32,
          r: 7.5,
          hue: hub.hue,
          phase: idx * 1.1,
          label: hub.label,
        });
      });

      for (let i = 0; i < count; i++) {
        nodes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.45,
          vy: (Math.random() - 0.5) * 0.45,
          r: 2.2 + Math.random() * 2.8,
          hue: palette[i % palette.length],
          phase: Math.random() * Math.PI * 2,
        });
      }
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      initNodes();
    };

    resize();
    window.addEventListener("resize", resize);

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.tx = e.clientX - rect.left;
      mouse.ty = e.clientY - rect.top;
      if (!mouse.active) {
        mouse.x = mouse.tx;
        mouse.y = mouse.ty;
      }
      mouse.active = mouse.tx >= 0 && mouse.tx <= width && mouse.ty >= 0 && mouse.ty <= height;
    };

    const onLeave = () => {
      mouse.active = false;
    };

    const onClick = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (x >= 0 && x <= width && y >= 0 && y <= height) {
        ripples.push({ x, y, r: 10, alpha: 0.55 });
      }
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerleave", onLeave);
    window.addEventListener("click", onClick);

    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height);

      // Smooth cursor inertia
      if (mouse.active) {
        mouse.x += (mouse.tx - mouse.x) * 0.14;
        mouse.y += (mouse.ty - mouse.y) * 0.14;
      }

      // Subtle concentric orbital circles in the background
      const cx = width / 2;
      const cy = height / 2;
      const maxRing = Math.min(width, height) * 0.46;
      for (let k = 1; k <= 3; k++) {
        const ringR = (maxRing / 3) * k + Math.sin(time * 0.0006 + k) * 4;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.max(20, ringR), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(148, 163, 184, ${0.11 - k * 0.02})`;
        ctx.lineWidth = 1;
        ctx.setLineDash(k === 2 ? [5, 7] : []);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Update node positions
      if (!reduced) {
        for (const n of nodes) {
          n.x += n.vx;
          n.y += n.vy;

          if (n.x < 16 || n.x > width - 16) n.vx *= -1;
          if (n.y < 16 || n.y > height - 16) n.vy *= -1;
          n.x = Math.max(12, Math.min(width - 12, n.x));
          n.y = Math.max(12, Math.min(height - 12, n.y));

          // Gentle magnetic attraction toward mouse cursor
          if (mouse.active) {
            const dx = mouse.x - n.x;
            const dy = mouse.y - n.y;
            const dist = Math.hypot(dx, dy);
            if (dist > 36 && dist < 210) {
              const force = (1 - dist / 210) * 0.025;
              n.x += dx * force;
              n.y += dy * force;
            }
          }
        }
      }

      // Draw node-to-node constellation links
      const linkDist = width < 640 ? 115 : 155;
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < linkDist) {
            const alpha = (1 - d / linkDist) * 0.28;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(${a.hue}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = a.label || b.label ? 1.25 : 0.85;
            ctx.stroke();
          }
        }
      }

      // Draw mouse cursor halo & glowing connection beams
      if (mouse.active) {
        const mouseLinkDist = 200;
        for (const n of nodes) {
          const d = Math.hypot(mouse.x - n.x, mouse.y - n.y);
          if (d < mouseLinkDist) {
            const alpha = (1 - d / mouseLinkDist) * 0.65;
            ctx.beginPath();
            ctx.moveTo(mouse.x, mouse.y);
            ctx.lineTo(n.x, n.y);
            ctx.strokeStyle = `rgba(${n.hue}, ${alpha.toFixed(3)})`;
            ctx.lineWidth = n.label ? 1.8 : 1.1;
            ctx.stroke();
          }
        }

        // Cursor circular pulse
        const pulseR = 26 + Math.sin(time * 0.005) * 4;
        const grad = ctx.createRadialGradient(mouse.x, mouse.y, 2, mouse.x, mouse.y, pulseR * 2.2);
        grad.addColorStop(0, "rgba(56, 189, 248, 0.32)");
        grad.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, pulseR * 2.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(mouse.x, mouse.y, pulseR, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Draw click ripples
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 3.2;
        rp.alpha *= 0.955;
        if (rp.alpha < 0.02) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(56, 189, 248, ${rp.alpha.toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Draw circular nodes & hub rings
      for (const n of nodes) {
        const pulse = Math.sin(time * 0.0025 + n.phase) * 0.5 + 0.5;
        if (n.label) {
          // Outer glowing halo ring for major network nodes
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.r + 6 + pulse * 5, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(${n.hue}, ${(0.22 + pulse * 0.25).toFixed(3)})`;
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${n.hue}, ${n.label ? 0.92 : 0.65})`;
        ctx.fill();
      }

      if (!reduced) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("click", onClick);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full" />;
}
