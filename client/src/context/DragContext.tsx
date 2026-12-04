import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import type { CardInstance } from '@bomb/shared';
import { CardTile } from '../components/CardTile';

export interface ActiveDragPayload {
  card: CardInstance;
  initialX: number;
  initialY: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

interface DragContextValue {
  activeDragId: string | null;
  pixelCursorEnabled: boolean;
  setPixelCursorEnabled: (enabled: boolean) => void;
  startPortalDrag: (payload: ActiveDragPayload) => boolean;
  updatePortalPointer: (clientX: number, clientY: number) => void;
  endPortalDrag: () => void;
}

const DragContext = createContext<DragContextValue | null>(null);

const CURSOR_STORAGE_KEY = 'bomb_v4_pixel_cursor';

export const DragProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [activeDrag, setActiveDrag] = useState<ActiveDragPayload | null>(null);
  const [pixelCursorEnabled, setPixelCursorEnabledState] = useState<boolean>(
    () => {
      try {
        const saved = localStorage.getItem(CURSOR_STORAGE_KEY);
        if (saved !== null) return saved === '1';
      } catch {
        // ignore
      }
      return true;
    }
  );

  const setPixelCursorEnabled = useCallback((enabled: boolean) => {
    setPixelCursorEnabledState(enabled);
    try {
      localStorage.setItem(CURSOR_STORAGE_KEY, enabled ? '1' : '0');
    } catch {
      // ignore
    }
  }, []);

  const activeIdRef = useRef<string | null>(null);
  const cardElRef = useRef<HTMLDivElement | null>(null);
  const shadowElRef = useRef<HTMLDivElement | null>(null);

  // Physics state stored strictly in refs for zero-re-render 60fps RAF loop
  const physRef = useRef({
    targetX: 0,
    targetY: 0,
    currentX: 0,
    currentY: 0,
    currentRot: 0,
    prevTargetX: 0,
    offsetX: 0,
    offsetY: 0,
    lastTs: 0,
  });

  const startPortalDrag = useCallback((payload: ActiveDragPayload): boolean => {
    if (activeIdRef.current && activeIdRef.current !== payload.card.id) {
      return false; // Single-card lock!
    }
    activeIdRef.current = payload.card.id;
    const x = payload.initialX - payload.offsetX;
    const y = payload.initialY - payload.offsetY;
    physRef.current = {
      targetX: x,
      targetY: y,
      currentX: x,
      currentY: y,
      currentRot: 0,
      prevTargetX: x,
      offsetX: payload.offsetX,
      offsetY: payload.offsetY,
      lastTs: performance.now(),
    };
    setActiveDrag(payload);
    return true;
  }, []);

  const updatePortalPointer = useCallback((clientX: number, clientY: number) => {
    if (!activeIdRef.current) return;
    physRef.current.targetX = clientX - physRef.current.offsetX;
    physRef.current.targetY = clientY - physRef.current.offsetY;
  }, []);

  const endPortalDrag = useCallback(() => {
    activeIdRef.current = null;
    setActiveDrag(null);
  }, []);

  // True Balatro RAF lerp loop: position speed = 22, cloth rotation speed = 12
  useEffect(() => {
    if (!activeDrag) return;
    let rafId = 0;

    const tick = (now: number) => {
      const p = physRef.current;
      const dt = Math.min((now - (p.lastTs || now)) / 1000, 0.05);
      p.lastTs = now;

      const posAlpha = Math.min(1, dt * 22);
      const nextX = p.currentX + (p.targetX - p.currentX) * posAlpha;
      const nextY = p.currentY + (p.targetY - p.currentY) * posAlpha;

      // Velocity-driven cloth rotation
      const vx = dt > 0.0001 ? (p.targetX - p.prevTargetX) / (dt * 60) : 0;
      p.prevTargetX = p.targetX;
      const desiredRot = Math.max(-22, Math.min(22, vx * 0.85));
      const rotAlpha = Math.min(1, dt * 12);
      p.currentRot += (desiredRot - p.currentRot) * rotAlpha;
      p.currentX = nextX;
      p.currentY = nextY;

      if (cardElRef.current) {
        cardElRef.current.style.transform = `translate3d(${p.currentX.toFixed(
          2
        )}px, ${p.currentY.toFixed(2)}px, 0) rotate(${p.currentRot.toFixed(
          2
        )}deg) scale(1.30)`;
      }
      if (shadowElRef.current) {
        shadowElRef.current.style.transform = `translate3d(${(
          p.currentX - 12
        ).toFixed(2)}px, ${(p.currentY + 12).toFixed(
          2
        )}px, 0) rotate(${p.currentRot.toFixed(2)}deg) scale(1.30)`;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeDrag]);

  const portal =
    activeDrag && typeof document !== 'undefined'
      ? createPortal(
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 9999,
              pointerEvents: 'none',
              overflow: 'hidden',
            }}
          >
            {/* Matching rotated drop shadow (-12px, +12px) */}
            <div
              ref={shadowElRef}
              style={{
                position: 'fixed',
                top: 0,
                left: 0,
                width: activeDrag.width,
                height: activeDrag.height,
                borderRadius: 4,
                background: 'rgba(0, 0, 0, 0.58)',
                filter: 'blur(3px)',
                transformOrigin: 'center center',
                willChange: 'transform',
                pointerEvents: 'none',
                transform: `translate3d(${
                  activeDrag.initialX - activeDrag.offsetX - 12
                }px, ${activeDrag.initialY - activeDrag.offsetY + 12}px, 0) scale(1.30)`,
              }}
            />
            {/* Lerped Dragged Card */}
            <div
              ref={cardElRef}
              style={{
                position: 'fixed',
                top: 0,
                left: 0,
                transformOrigin: 'center center',
                willChange: 'transform',
                pointerEvents: 'none',
                transition: 'none',
                transform: `translate3d(${
                  activeDrag.initialX - activeDrag.offsetX
                }px, ${activeDrag.initialY - activeDrag.offsetY}px, 0) scale(1.30)`,
              }}
            >
              <CardTile
                card={activeDrag.card}
                index={0}
                selected={false}
                playable={true}
                baseRotate={0}
                frozen={true}
                showTooltip={false}
              />
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <DragContext.Provider
      value={{
        activeDragId: activeDrag?.card.id ?? null,
        pixelCursorEnabled,
        setPixelCursorEnabled,
        startPortalDrag,
        updatePortalPointer,
        endPortalDrag,
      }}
    >
      {children}
      {portal}
    </DragContext.Provider>
  );
};

export function useDragContext(): DragContextValue {
  const ctx = useContext(DragContext);
  if (!ctx) {
    throw new Error('useDragContext must be used inside DragProvider');
  }
  return ctx;
}
