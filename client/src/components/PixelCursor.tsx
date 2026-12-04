import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useDragContext } from '../context/DragContext';

/**
 * Optional toggleable desktop-only lerped 8-bit pixel glove cursor.
 * Auto-disabled on touch / coarse pointer devices.
 */
export const PixelCursor: React.FC = () => {
  const { activeDragId, pixelCursorEnabled } = useDragContext();
  const [isTouchDevice, setIsTouchDevice] = useState(true);
  const [visible, setVisible] = useState(false);
  const elRef = useRef<HTMLDivElement | null>(null);
  const posRef = useRef({
    targetX: -100,
    targetY: -100,
    curX: -100,
    curY: -100,
    lastTs: 0,
  });

  useEffect(() => {
    const coarse =
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches ||
        'ontouchstart' in window);
    setIsTouchDevice(coarse);
  }, []);

  const enabled = pixelCursorEnabled && !isTouchDevice;

  useEffect(() => {
    if (!enabled) {
      document.documentElement.classList.remove('pixel-cursor-active');
      return;
    }
    document.documentElement.classList.add('pixel-cursor-active');

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      posRef.current.targetX = e.clientX;
      posRef.current.targetY = e.clientY;
      setVisible(true);
    };
    const onLeave = () => setVisible(false);

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);

    let rafId = 0;
    const tick = (now: number) => {
      const p = posRef.current;
      const dt = Math.min((now - (p.lastTs || now)) / 1000, 0.05);
      p.lastTs = now;
      const alpha = Math.min(1, dt * 36);
      p.curX += (p.targetX - p.curX) * alpha;
      p.curY += (p.targetY - p.curY) * alpha;
      if (elRef.current) {
        elRef.current.style.transform = `translate3d(${p.curX.toFixed(
          1
        )}px, ${p.curY.toFixed(1)}px, 0)`;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
      document.documentElement.classList.remove('pixel-cursor-active');
    };
  }, [enabled]);

  if (!enabled || !visible || typeof document === 'undefined') return null;

  const isGrabbing = Boolean(activeDragId);

  return createPortal(
    <div
      ref={elRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        zIndex: 10000,
        pointerEvents: 'none',
        willChange: 'transform',
        marginLeft: -4,
        marginTop: -2,
      }}
    >
      {/* Crisp 8-bit pixel glove SVG (open pointer vs closed grip) */}
      <svg
        width="26"
        height="26"
        viewBox="0 0 16 16"
        style={{ imageRendering: 'pixelated', filter: 'drop-shadow(2px 2px 0 rgba(0,0,0,0.85))' }}
      >
        {isGrabbing ? (
          <>
            <rect x="3" y="4" width="10" height="8" fill="#09090D" />
            <rect x="4" y="5" width="8" height="6" fill="#F8FAFC" />
            <rect x="5" y="4" width="2" height="2" fill="#F8FAFC" />
            <rect x="8" y="4" width="2" height="2" fill="#F8FAFC" />
            <rect x="11" y="5" width="1" height="2" fill="#F8FAFC" />
            <rect x="4" y="11" width="8" height="3" fill="#00F0FF" />
            <rect x="5" y="12" width="6" height="1" fill="#09090D" />
          </>
        ) : (
          <>
            <polygon points="2,1 2,13 5,10 8,15 10,14 7,9 12,9" fill="#09090D" />
            <polygon points="3,2 3,11 5,9 8,14 9,13 6,8 10,8" fill="#F8FAFC" />
            <rect x="4" y="4" width="2" height="2" fill="#00F0FF" />
          </>
        )}
      </svg>
    </div>,
    document.body
  );
};
