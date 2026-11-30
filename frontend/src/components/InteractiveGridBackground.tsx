import React, { useEffect, useRef } from 'react';

interface Point {
  x: number;
  y: number;
  ox: number; // original rest x
  oy: number; // original rest y
  vx: number;
  vy: number;
}

export const InteractiveGridBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Check prefers-reduced-motion
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let animId: number | null = null;
    let width = 0;
    let height = 0;
    let dpr = 1;

    const SPACING = 22; // Grid spacing in px
    const DOT_SIZE = 3.5;
    const RADIUS = 160; // Interaction radius around cursor
    const RADIUS_SQ = RADIUS * RADIUS;

    let points: Point[] = [];
    let gradientFill: CanvasGradient | string = '#16211B';

    const createGradientFill = () => {
      if (!ctx || width === 0 || height === 0) return '#16211B';
      const centerX = width * 0.5;
      const centerY = height * 0.45;
      const innerRadius = Math.min(width, height) * 0.18;
      const outerRadius = Math.max(width, height) * 0.72;

      const grad = ctx.createRadialGradient(
        centerX,
        centerY,
        innerRadius,
        centerX,
        centerY,
        outerRadius
      );
      // Very light, subtle sage tone at center so text remains crisp and readable
      grad.addColorStop(0, '#9FB3A5');
      // Soft mid-tone transitioning outward
      grad.addColorStop(0.35, '#5A7061');
      // Darker rich green-charcoal tone toward edges
      grad.addColorStop(0.68, '#192620');
      // Deep, tone-darker charcoal at the outer edges for an immersive vignette
      grad.addColorStop(1, '#09100C');
      return grad;
    };

    // Mouse state
    const mouse = {
      x: -9999,
      y: -9999,
      prevX: -9999,
      prevY: -9999,
      speedX: 0,
      speedY: 0,
      active: false,
      idleFrames: 0,
    };

    const initGrid = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;

      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      ctx.scale(dpr, dpr);

      gradientFill = createGradientFill();

      // Create grid points
      const newPoints: Point[] = [];
      const cols = Math.ceil(width / SPACING) + 1;
      const rows = Math.ceil(height / SPACING) + 1;

      // Center the grid slightly so dots align symmetrically
      const offsetX = (width - (cols - 1) * SPACING) / 2;
      const offsetY = (height - (rows - 1) * SPACING) / 2;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const px = offsetX + c * SPACING;
          const py = offsetY + r * SPACING;
          newPoints.push({
            x: px,
            y: py,
            ox: px,
            oy: py,
            vx: 0,
            vy: 0,
          });
        }
      }

      points = newPoints;
      drawStatic();
    };

    const drawStatic = () => {
      if (!ctx) return;
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = gradientFill;
      ctx.beginPath();
      for (let i = 0; i < points.length; i++) {
        const pt = points[i];
        ctx.roundRect(pt.ox - DOT_SIZE / 2, pt.oy - DOT_SIZE / 2, DOT_SIZE, DOT_SIZE, 1);
      }
      ctx.fill();
    };

    const handlePointerMove = (e: PointerEvent) => {
      const prevX = mouse.active ? mouse.x : e.clientX;
      const prevY = mouse.active ? mouse.y : e.clientY;

      mouse.speedX = (e.clientX - prevX) * 0.4;
      mouse.speedY = (e.clientY - prevY) * 0.4;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.active = true;
      mouse.idleFrames = 0;

      // Start loop if not already running
      if (animId === null && !prefersReducedMotion) {
        animId = requestAnimationFrame(animate);
      }
    };

    const handlePointerLeave = () => {
      mouse.active = false;
      mouse.x = -9999;
      mouse.y = -9999;
    };

    const animate = () => {
      // Damped decay of mouse impulse
      mouse.speedX *= 0.85;
      mouse.speedY *= 0.85;

      let totalMotion = 0;

      for (let i = 0; i < points.length; i++) {
        const pt = points[i];

        // 1. Mouse blanket interaction
        if (mouse.active) {
          const dx = pt.x - mouse.x;
          const dy = pt.y - mouse.y;
          const distSq = dx * dx + dy * dy;

          if (distSq < RADIUS_SQ && distSq > 0.001) {
            const dist = Math.sqrt(distSq);
            const norm = 1 - dist / RADIUS; // 1 at center, 0 at boundary
            // Cubic falloff for silky cloth feel
            const falloff = norm * norm * (3 - 2 * norm);

            // Outward displacement (pushing into blanket)
            const angle = Math.atan2(dy, dx);
            const push = falloff * 18;

            // Velocity drag (swiping blanket along cursor travel)
            const dragX = mouse.speedX * falloff * 0.4;
            const dragY = mouse.speedY * falloff * 0.4;

            pt.vx += Math.cos(angle) * push * 0.15 + dragX;
            pt.vy += Math.sin(angle) * push * 0.15 + dragY;
          }
        }

        // 2. Spring force returning to anchor (ox, oy)
        const springX = (pt.ox - pt.x) * 0.06;
        const springY = (pt.oy - pt.y) * 0.06;

        pt.vx += springX;
        pt.vy += springY;

        // 3. Friction / damping (cloth resistance)
        pt.vx *= 0.84;
        pt.vy *= 0.84;

        // 4. Position update
        pt.x += pt.vx;
        pt.y += pt.vy;

        totalMotion += Math.abs(pt.vx) + Math.abs(pt.vy);
      }

      // Render frame
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = gradientFill;
      ctx.beginPath();
      for (let i = 0; i < points.length; i++) {
        const pt = points[i];
        ctx.roundRect(pt.x - DOT_SIZE / 2, pt.y - DOT_SIZE / 2, DOT_SIZE, DOT_SIZE, 1);
      }
      ctx.fill();

      // If idle and motion has settled, stop animation loop to conserve battery/CPU
      if (totalMotion < 0.08 && !mouse.active) {
        mouse.idleFrames++;
        if (mouse.idleFrames > 15) {
          animId = null;
          return;
        }
      } else {
        mouse.idleFrames = 0;
      }

      animId = requestAnimationFrame(animate);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerleave', handlePointerLeave, { passive: true });
    window.addEventListener('resize', initGrid, { passive: true });

    initGrid();

    return () => {
      if (animId !== null) {
        cancelAnimationFrame(animId);
      }
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('resize', initGrid);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className="interactive-grid-canvas fixed inset-0 pointer-events-none z-0"
      aria-hidden="true"
    />
  );
};
