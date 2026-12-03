import { useCallback, useRef, useState } from 'react';
import { audioEngine } from '../audio/AudioEngine';

export interface DragVisualState {
  isDragging: boolean;
  dx: number;
  dy: number;
  rotateZ: number;
  errorShake: boolean;
}

interface UseCardDragOptions {
  index: number;
  totalCount: number;
  playable: boolean;
  disabledReason?: string;
  onTap: () => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  onDropPlay: (targetPlayerId?: string) => void;
  onInvalidDrop: (reason: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
}

export function useCardDrag({
  index,
  totalCount,
  playable,
  disabledReason,
  onTap,
  onDragStart,
  onDragEnd,
  onDropPlay,
  onInvalidDrop,
  onReorder,
}: UseCardDragOptions) {
  const [state, setState] = useState<DragVisualState>({
    isDragging: false,
    dx: 0,
    dy: 0,
    rotateZ: 0,
    errorShake: false,
  });

  const startPos = useRef<{ x: number; y: number } | null>(null);
  const lastMove = useRef<{ x: number; t: number } | null>(null);
  const draggingRef = useRef(false);
  const currentIndexRef = useRef(index);
  currentIndexRef.current = index;
  const lastReorderX = useRef(0);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.currentTarget.setPointerCapture(e.pointerId);
      startPos.current = { x: e.clientX, y: e.clientY };
      lastMove.current = { x: e.clientX, t: performance.now() };
      lastReorderX.current = e.clientX;
      draggingRef.current = false;
    },
    []
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!startPos.current) return;
      const dx = e.clientX - startPos.current.x;
      const dy = e.clientY - startPos.current.y;
      const dist = Math.hypot(dx, dy);

      if (!draggingRef.current && dist >= 8) {
        draggingRef.current = true;
        audioEngine.dragPickup();
        onDragStart?.();
      }

      if (!draggingRef.current) return;

      const now = performance.now();
      let rot = 0;
      if (lastMove.current) {
        const dt = Math.max(8, now - lastMove.current.t);
        const vx = ((e.clientX - lastMove.current.x) / dt) * 16; // px per frame
        rot = Math.max(-22, Math.min(22, vx * 0.9));
      }
      lastMove.current = { x: e.clientX, t: now };

      // Horizontal hand reordering when staying in hand band (dy > -105)
      if (dy > -105 && totalCount > 1) {
        const stepPx = 64;
        const deltaFromLast = e.clientX - lastReorderX.current;
        if (deltaFromLast > stepPx && currentIndexRef.current < totalCount - 1) {
          const nextIdx = currentIndexRef.current + 1;
          onReorder(currentIndexRef.current, nextIdx);
          currentIndexRef.current = nextIdx;
          lastReorderX.current = e.clientX;
          audioEngine.reorderClick();
        } else if (deltaFromLast < -stepPx && currentIndexRef.current > 0) {
          const nextIdx = currentIndexRef.current - 1;
          onReorder(currentIndexRef.current, nextIdx);
          currentIndexRef.current = nextIdx;
          lastReorderX.current = e.clientX;
          audioEngine.reorderClick();
        }
      }

      setState({
        isDragging: true,
        dx,
        dy,
        rotateZ: rot,
        errorShake: false,
      });
    },
    [onDragStart, onReorder, totalCount]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!startPos.current) return;
      const wasDragging = draggingRef.current;
      const dy = e.clientY - startPos.current.y;
      startPos.current = null;
      lastMove.current = null;
      draggingRef.current = false;

      if (!wasDragging) {
        onTap();
        return;
      }

      onDragEnd?.();

      // Hit-test drop zones using elementsFromPoint
      const hitElements = document.elementsFromPoint(e.clientX, e.clientY);
      let targetPlayerId: string | undefined;
      let hitPlayZone = false;

      for (const el of hitElements) {
        const targetAttr = el.getAttribute?.('data-drop-target');
        if (targetAttr) {
          targetPlayerId = targetAttr;
          hitPlayZone = true;
          break;
        }
        if (el.getAttribute?.('data-drop-zone') === 'play') {
          hitPlayZone = true;
        }
      }

      // Also treat dragging cleanly upward past threshold (-145px) as center play drop
      if (!hitPlayZone && dy < -145) {
        hitPlayZone = true;
      }

      if (hitPlayZone) {
        if (playable) {
          setState({
            isDragging: false,
            dx: 0,
            dy: 0,
            rotateZ: 0,
            errorShake: false,
          });
          onDropPlay(targetPlayerId);
          return;
        } else {
          audioEngine.snapCancel();
          onInvalidDrop(disabledReason || 'CANNOT PLAY THIS CARD RIGHT NOW');
          setState({
            isDragging: false,
            dx: 0,
            dy: 0,
            rotateZ: 0,
            errorShake: true,
          });
          setTimeout(() => {
            setState((s) => ({ ...s, errorShake: false }));
          }, 420);
          return;
        }
      }

      // Released outside play zone -> spring back smoothly
      setState({
        isDragging: false,
        dx: 0,
        dy: 0,
        rotateZ: 0,
        errorShake: false,
      });
    },
    [disabledReason, onDragEnd, onDropPlay, onInvalidDrop, onTap, playable]
  );

  return {
    dragState: state,
    bind: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerUp,
    },
  };
}
