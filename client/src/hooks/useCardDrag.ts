import { useCallback, useEffect, useRef, useState } from 'react';
import { audioEngine } from '../audio/AudioEngine';

export interface DragVisualState {
  isDragging: boolean;
  dx: number;
  dy: number;
  rotateZ: number;
  errorShake: boolean;
}

interface UseCardDragOptions {
  cardId: string;
  index: number;
  totalCount: number;
  playable: boolean;
  disabledReason?: string;
  interruptKey: string; // changes on phase / activePlayerId / hand membership change
  handContainerRef: React.RefObject<HTMLDivElement | null>;
  onTap: () => void;
  onDragStart?: () => void;
  onDragEnd?: () => void;
  onDropPlay: (targetPlayerId?: string) => void;
  onInvalidDrop: (reason: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
}

const DRAG_THRESHOLD_PX = 8;
const REORDER_HYSTERESIS_PX = 20;

export function useCardDrag({
  cardId,
  index,
  totalCount,
  playable,
  disabledReason,
  interruptKey,
  handContainerRef,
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

  const startPointer = useRef<{ x: number; y: number } | null>(null);
  const lastMove = useRef<{ x: number; t: number } | null>(null);
  const draggingRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const captureElRef = useRef<HTMLDivElement | null>(null);

  // Static snapshot of all hand slot center X positions taken ONCE on dragStart
  const slotCentersRef = useRef<number[]>([]);
  // Cumulative layout shift compensation when card index swaps in hand
  const slotShiftXRef = useRef(0);
  const currentIndexRef = useRef(index);
  currentIndexRef.current = index;

  const cancelActiveDrag = useCallback(() => {
    if (pointerIdRef.current !== null && captureElRef.current) {
      try {
        if (captureElRef.current.hasPointerCapture(pointerIdRef.current)) {
          captureElRef.current.releasePointerCapture(pointerIdRef.current);
        }
      } catch {
        // ignore if element unmounted
      }
    }
    const wasDragging = draggingRef.current;
    startPointer.current = null;
    lastMove.current = null;
    draggingRef.current = false;
    pointerIdRef.current = null;
    captureElRef.current = null;
    slotCentersRef.current = [];
    slotShiftXRef.current = 0;

    if (wasDragging) {
      onDragEnd?.();
    }
    setState({
      isDragging: false,
      dx: 0,
      dy: 0,
      rotateZ: 0,
      errorShake: false,
    });
  }, [onDragEnd]);

  // Mid-drag state interruption safety: cancel immediately if phase/turn/hand changes
  useEffect(() => {
    if (draggingRef.current) {
      cancelActiveDrag();
    }
  }, [interruptKey, cardId, cancelActiveDrag]);

  const snapshotSlotCenters = useCallback(() => {
    const container = handContainerRef.current;
    if (!container) {
      slotCentersRef.current = [];
      return;
    }
    const slots = container.querySelectorAll<HTMLElement>('[data-hand-slot]');
    const centers: number[] = [];
    slots.forEach((el) => {
      const r = el.getBoundingClientRect();
      centers.push(r.left + r.width / 2);
    });
    slotCentersRef.current = centers;
  }, [handContainerRef]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      pointerIdRef.current = e.pointerId;
      captureElRef.current = e.currentTarget;
      startPointer.current = { x: e.clientX, y: e.clientY };
      lastMove.current = { x: e.clientX, t: performance.now() };
      draggingRef.current = false;
      slotShiftXRef.current = 0;
    },
    []
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!startPointer.current) return;
      const rawDx = e.clientX - startPointer.current.x;
      const rawDy = e.clientY - startPointer.current.y;
      const dist = Math.hypot(rawDx, rawDy);

      if (!draggingRef.current && dist >= DRAG_THRESHOLD_PX) {
        draggingRef.current = true;
        snapshotSlotCenters();
        audioEngine.dragPickup();
        onDragStart?.();
      }

      if (!draggingRef.current) return;

      // Velocity-driven rotational sway (clamped -22deg..+22deg)
      const now = performance.now();
      let rot = 0;
      if (lastMove.current) {
        const dt = Math.max(8, now - lastMove.current.t);
        const vx = ((e.clientX - lastMove.current.x) / dt) * 16;
        rot = Math.max(-22, Math.min(22, vx * 0.75));
      }
      lastMove.current = { x: e.clientX, t: now };

      // Hand reordering with static slot midpoint snapshot + 20px hysteresis deadzone
      const centers = slotCentersRef.current;
      const idx = currentIndexRef.current;
      if (rawDy > -110 && totalCount > 1 && centers.length === totalCount) {
        if (idx < totalCount - 1) {
          const rightMid = (centers[idx] + centers[idx + 1]) / 2;
          if (e.clientX > rightMid + REORDER_HYSTERESIS_PX) {
            const deltaSlot = centers[idx + 1] - centers[idx];
            slotShiftXRef.current += deltaSlot;
            onReorder(idx, idx + 1);
            currentIndexRef.current = idx + 1;
            audioEngine.reorderClick();
          }
        }
        if (idx > 0) {
          const leftMid = (centers[idx] + centers[idx - 1]) / 2;
          if (e.clientX < leftMid - REORDER_HYSTERESIS_PX) {
            const deltaSlot = centers[idx - 1] - centers[idx];
            slotShiftXRef.current += deltaSlot;
            onReorder(idx, idx - 1);
            currentIndexRef.current = idx - 1;
            audioEngine.reorderClick();
          }
        }
      }

      // Strictly screen-space offset minus any slot swap shift so card stays 1:1 pinned under cursor!
      setState({
        isDragging: true,
        dx: rawDx - slotShiftXRef.current,
        dy: rawDy,
        rotateZ: rot,
        errorShake: false,
      });
    },
    [onDragStart, onReorder, snapshotSlotCenters, totalCount]
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!startPointer.current) return;

      if (pointerIdRef.current !== null && captureElRef.current) {
        try {
          if (captureElRef.current.hasPointerCapture(pointerIdRef.current)) {
            captureElRef.current.releasePointerCapture(pointerIdRef.current);
          }
        } catch {
          // ignore
        }
      }

      const wasDragging = draggingRef.current;
      const rawDy = e.clientY - startPointer.current.y;
      startPointer.current = null;
      lastMove.current = null;
      draggingRef.current = false;
      pointerIdRef.current = null;
      captureElRef.current = null;
      slotCentersRef.current = [];
      slotShiftXRef.current = 0;

      if (!wasDragging) {
        onTap();
        return;
      }

      onDragEnd?.();

      // Hit-test drop zones cleanly (visual subtrees have pointer-events: none while dragging)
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

      if (!hitPlayZone && rawDy < -145) {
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
      onPointerCancel: cancelActiveDrag,
    },
  };
}
