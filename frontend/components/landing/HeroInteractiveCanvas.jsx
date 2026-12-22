import { useEffect, useRef } from 'react';

/**
 * Zero-glow interactive hero background tailored to ClientDesk:
 * 1. Crisp precision dot-grid that subtly repels, scales, and tints steel-teal near the cursor.
 * 2. Two faint clockwise drafting-compass rebuy cycle arcs with tick marks and gentle cursor parallax.
 * Respects light/dark theme, caps DPR at 2, pauses when hidden/offscreen, and honors reduced motion.
 */
export function HeroInteractiveCanvas({ theme = 'light' }) {
  const canvasRef = useRef(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const reduced = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    const finePointer = Boolean(
      window.matchMedia?.('(any-pointer: fine)')?.matches ||
      window.matchMedia?.('(pointer: fine)')?.matches,
    );

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let isVisible = true;
    let isTabActive = !document.hidden;
    let lastTime = performance.now();
    let angleOuter = 0;
    let angleInner = 0;

    const pointer = { x: -9999, y: -9999, targetX: -9999, targetY: -9999, active: false, strength: 0 };
    const parallax = { x: 0, y: 0, targetX: 0, targetY: 0 };

    const DOT_STEP = 32;
    const INFLUENCE_RADIUS = 160;
    const MAX_NUDGE = 6.5;

    const drawRebuyArcs = (cx, cy, isDark) => {
      const minDim = Math.min(width, height);
      const outerR = Math.max(210, Math.min(390, minDim * 0.43));
      const innerR = outerR * 0.78;
      const ringX = cx + parallax.x;
      const ringY = cy + parallax.y;

      const hairline = isDark ? 'rgba(255, 255, 255, 0.085)' : 'rgba(24, 24, 27, 0.085)';
      const tickColor = isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(24, 24, 27, 0.13)';
      const accent = isDark ? 'rgba(116, 187, 212, 0.30)' : 'rgba(29, 78, 99, 0.24)';
      const accentSoft = isDark ? 'rgba(116, 187, 212, 0.16)' : 'rgba(29, 78, 99, 0.14)';

      ctx.save();
      ctx.translate(ringX, ringY);

      ctx.beginPath();
      ctx.arc(0, 0, outerR, 0, Math.PI * 2);
      ctx.strokeStyle = hairline;
      ctx.lineWidth = 1;
      ctx.stroke();

      const totalTicks = 48;
      for (let i = 0; i < totalTicks; i += 1) {
        const a = (i / totalTicks) * Math.PI * 2 + angleOuter;
        const isMajor = i % 4 === 0;
        const len = isMajor ? 8 : 4;
        const r1 = outerR - len * 0.5;
        const r2 = outerR + len * 0.5;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
        ctx.strokeStyle = isMajor ? accentSoft : tickColor;
        ctx.lineWidth = isMajor ? 1.25 : 1;
        ctx.stroke();
      }

      ctx.beginPath();
      ctx.arc(0, 0, outerR, angleOuter, angleOuter + Math.PI * 0.32);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, outerR, angleOuter + Math.PI, angleOuter + Math.PI + Math.PI * 0.2);
      ctx.strokeStyle = accentSoft;
      ctx.lineWidth = 1.25;
      ctx.stroke();

      const dotAngles = [angleOuter + Math.PI * 0.32, angleOuter + Math.PI + Math.PI * 0.2];
      for (let i = 0; i < dotAngles.length; i += 1) {
        const da = dotAngles[i];
        ctx.beginPath();
        ctx.arc(Math.cos(da) * outerR, Math.sin(da) * outerR, i === 0 ? 3 : 2.2, 0, Math.PI * 2);
        ctx.fillStyle = isDark ? 'rgba(116, 187, 212, 0.55)' : 'rgba(29, 78, 99, 0.42)';
        ctx.fill();
      }

      ctx.save();
      ctx.rotate(angleInner);
      ctx.setLineDash([4, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, innerR, 0, Math.PI * 2);
      ctx.strokeStyle = hairline;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    };

    const drawDotGrid = (isDark) => {
      const cx = width * 0.5;
      const cy = height * 0.45;
      const maxDist = Math.hypot(width * 0.52, height * 0.56);
      const baseRgb = isDark ? '255, 255, 255' : '24, 24, 27';
      const accentRgb = isDark ? '116, 187, 212' : '29, 78, 99';
      const baseAlpha = isDark ? 0.16 : 0.18;

      const cols = Math.ceil(width / DOT_STEP) + 1;
      const rows = Math.ceil(height / DOT_STEP) + 1;
      const offsetX = (width % DOT_STEP) * 0.5;
      const offsetY = (height % DOT_STEP) * 0.5;

      for (let r = 0; r < rows; r += 1) {
        const gy = offsetY + r * DOT_STEP;
        for (let c = 0; c < cols; c += 1) {
          const gx = offsetX + c * DOT_STEP;
          const edgeDist = Math.hypot((gx - cx) * 0.92, (gy - cy) * 1.05);
          const edgeFade = Math.max(0, Math.min(1, 1 - Math.pow(edgeDist / maxDist, 2.2)));
          if (edgeFade <= 0.02) continue;

          let drawX = gx;
          let drawY = gy;
          let radius = 1.15;
          let fill = `rgba(${baseRgb}, ${(baseAlpha * edgeFade).toFixed(3)})`;

          if (pointer.strength > 0.01) {
            const dx = gx - pointer.x;
            const dy = gy - pointer.y;
            const dist = Math.hypot(dx, dy);
            if (dist < INFLUENCE_RADIUS && dist > 0.001) {
              const t = 1 - dist / INFLUENCE_RADIUS;
              const eased = t * t * (3 - 2 * t) * pointer.strength;
              const push = eased * MAX_NUDGE;
              drawX += (dx / dist) * push;
              drawY += (dy / dist) * push;
              radius = 1.15 + eased * 1.35;
              const mixAlpha = Math.min(0.82, baseAlpha * edgeFade + eased * (isDark ? 0.62 : 0.56));
              fill = `rgba(${accentRgb}, ${mixAlpha.toFixed(3)})`;
            }
          }

          ctx.beginPath();
          ctx.arc(drawX, drawY, radius, 0, Math.PI * 2);
          ctx.fillStyle = fill;
          ctx.fill();
        }
      }
    };

    const drawFrame = (dt) => {
      ctx.clearRect(0, 0, width, height);
      const isDark = themeRef.current === 'dark';

      if (!reduced) {
        angleOuter = (angleOuter + dt * 0.055) % (Math.PI * 2);
        angleInner = (angleInner + dt * 0.022) % (Math.PI * 2);
      }

      const lerp = 1 - Math.exp(-dt * 10);
      pointer.x += (pointer.targetX - pointer.x) * lerp;
      pointer.y += (pointer.targetY - pointer.y) * lerp;
      pointer.strength += ((pointer.active ? 1 : 0) - pointer.strength) * lerp;
      parallax.x += (parallax.targetX - parallax.x) * lerp;
      parallax.y += (parallax.targetY - parallax.y) * lerp;

      drawRebuyArcs(width * 0.5, height * 0.44, isDark);
      drawDotGrid(isDark);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (reduced) drawFrame(0);
    };

    const loop = (now) => {
      rafId = 0;
      if (!isVisible || !isTabActive) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      drawFrame(dt);
      if (!reduced) rafId = window.requestAnimationFrame(loop);
    };

    const startLoop = () => {
      if (!reduced && isVisible && isTabActive && !rafId) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(loop);
      }
    };

    const onPointerMove = (event) => {
      if (!finePointer) return;
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const inside = x >= 0 && x <= rect.width && y >= 0 && y <= rect.height;
      pointer.active = inside;
      if (inside) {
        if (pointer.x < -1000) {
          pointer.x = x;
          pointer.y = y;
        }
        pointer.targetX = x;
        pointer.targetY = y;
        parallax.targetX = (x / rect.width - 0.5) * 14;
        parallax.targetY = (y / rect.height - 0.5) * 10;
      } else {
        parallax.targetX = 0;
        parallax.targetY = 0;
      }
    };

    const onPointerLeave = () => {
      pointer.active = false;
      parallax.targetX = 0;
      parallax.targetY = 0;
    };

    const onVisibility = () => {
      isTabActive = !document.hidden;
      if (isTabActive) startLoop();
    };

    resize();
    startLoop();

    const observer = typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver((entries) => {
          isVisible = entries.some((e) => e.isIntersecting);
          if (isVisible) startLoop();
        }, { threshold: 0.01 })
      : null;
    observer?.observe(canvas);

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      window.dispatchEvent(new Event('resize'));
    }
  }, [theme]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
