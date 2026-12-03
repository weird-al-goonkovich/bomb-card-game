import React, { useEffect, useRef } from 'react';

interface VortexCanvasProps {
  lowVfx: boolean;
  dangerMode: boolean;
}

/**
 * Balatro-inspired dark swirling radial vortex + floating neon pixel embers.
 * Falls back cleanly to static CSS gradient when lowVfx is enabled.
 */
export const VortexCanvas: React.FC<VortexCanvasProps> = ({
  lowVfx,
  dangerMode,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (lowVfx) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const embers = Array.from({ length: 28 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      vx: (Math.random() - 0.5) * 0.0004,
      vy: -0.0004 - Math.random() * 0.0007,
      size: i % 3 === 0 ? 4 : 3,
      color: i % 4 === 0 ? '#FF2A55' : i % 4 === 1 ? '#00F0FF' : i % 4 === 2 ? '#D946EF' : '#FFD700',
    }));

    const resize = () => {
      canvas.width = Math.min(window.innerWidth, 1280);
      canvas.height = Math.min(window.innerHeight, 800);
    };
    resize();
    window.addEventListener('resize', resize);

    let t = 0;
    const render = () => {
      t += 0.012;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Subtle swirling radial bands
      const cx = w * 0.5;
      const cy = h * 0.45;
      for (let i = 0; i < 4; i++) {
        const angle = t * (i % 2 === 0 ? 0.5 : -0.35) + i * 1.57;
        const ox = cx + Math.cos(angle) * 90;
        const oy = cy + Math.sin(angle) * 55;
        const grad = ctx.createRadialGradient(ox, oy, 10, ox, oy, Math.max(w, h) * 0.48);
        if (dangerMode) {
          grad.addColorStop(0, 'rgba(255, 42, 85, 0.14)');
          grad.addColorStop(1, 'rgba(9, 9, 13, 0)');
        } else {
          const cols = [
            'rgba(217, 70, 239, 0.09)',
            'rgba(0, 240, 255, 0.06)',
            'rgba(255, 42, 85, 0.07)',
            'rgba(255, 215, 0, 0.05)',
          ];
          grad.addColorStop(0, cols[i]);
          grad.addColorStop(1, 'rgba(9, 9, 13, 0)');
        }
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      // Floating pixel embers
      for (const e of embers) {
        e.x = (e.x + e.vx + 1) % 1;
        e.y = (e.y + e.vy + 1) % 1;
        ctx.fillStyle = dangerMode ? '#FF2A55' : e.color;
        ctx.globalAlpha = 0.42;
        ctx.fillRect(Math.round(e.x * w), Math.round(e.y * h), e.size, e.size);
      }
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [lowVfx, dangerMode]);

  if (lowVfx) return null;

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none fixed inset-0 z-0 h-full w-full"
    />
  );
};
