import { useCallback, useEffect, useRef, useState } from 'react';
import type { CardInstance } from '@bomb/shared';
import { audioEngine } from '../audio/AudioEngine';
import { useDragContext } from '../context/DragContext';

export interface DragVisualState {
  isDragging: boolean;
  errorShake: boolean;
}

interface UseCardDragOptions {
  card: CardInstance;
  index: number;
  totalCount: number;
  playable: boolean;
  disabledReason?: string;
  interruptKey: string;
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
  card,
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
  const { startPortalDrag, updatePortalPointer, endPortalDrag, activeDragId } =
    useDragContext();

  const [state, setState] = useState<DragVisualState>({
    isDragging: false,
    errorShake: false,
  });

  const startPointer = useRef<{ x: number; y: number } | null>(null);
  const startRect = useRef<{ left: number; top: number; width: number; height: number } | null>(null);
  const draggingRef = useRef(false);
  const pointerIdRef = useRef<number | null>(null);
  const captureElRef = useRef<HTMLDivElement | null>(null);

  // Static snapshot of all hand slot center X positions taken ONCE on dragStart
  const slotCentersRef = useRef<number[]>([]);
  const currentIndexRef = useRef(index);
  currentIndexRef.current = index;

  const cancelActiveDrag = useCallback(() => {
    if (pointerIdRef.current !== null && captureElRef.current) {
      try {
        if (captureElRef.current.hasPointerCapture(pointerIdRef.current)) {
          captureElRef.current.releasePointerCapture(pointerIdRef.current);
        }
      } catch {
        // ignore if unmounted
      }
    }
    const wasDragging = draggingRef.current;
    startPointer.current = null;
    startRect.current = null;
    draggingRef.current = false;
    pointerIdRef.current = null;
    captureElRef.current = null;
    slotCentersRef.current = [];

    if (wasDragging) {
      endPortalDrag();
      onDragEnd?.();
    }
    setState({ isDragging: false, errorShake: false });
  }, [endPortalDrag, onDragEnd]);

  // Mid-drag state interruption safety
  useEffect(() => {
    if (draggingRef.current) {
      cancelActiveDrag();
    }
  }, [interruptKey, card.id, cancelActiveDrag]);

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
      if (activeDragId && activeDragId !== card.id) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      pointerIdRef.current = e.pointerId;
      captureElRef.current = e.currentTarget;
      startPointer.current = { x: e.clientX, y: e.clientY };
      const r = e.currentTarget.getBoundingClientRect();
      startRect.current = {
        left: r.left,
        top: r.top,
        width: r.width,
        height: r.height,
      };
      draggingRef.current = false;
    },
    [activeDragId, card.id]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!startPointer.current) return;
      const rawDx = e.clientX - startPointer.current.x;
      const rawDy = e.clientY - startPointer.current.y;
      const dist = Math.hypot(rawDx, rawDy);

      if (!draggingRef.current && dist >= DRAG_THRESHOLD_PX) {
        const rect = startRect.current ?? {
          left: e.clientX - 45,
          top: e.clientY - 60,
          width: 90,
          height: 120,
        };
        const locked = startPortalDrag({
          card,
          initialX: e.clientX,
          initialY: e.clientY,
          offsetX: rect.width / 2,
          offsetY: rect.height / 2,
          width: rect.width,
          height: rect.height,
        });
        if (!locked) return;
        draggingRef.current = true;
        snapshotSlotCenters();
        audioEngine.dragPickup();
        onDragStart?.();
        setState({ isDragging: true, errorShake: false });
      }

      if (!draggingRef.current) return;

      // Update RAF portal target directly (zero React re-renders!)
      updatePortalPointer(e.clientX, e.clientY);

      // Hand reordering with static slot midpoint snapshot + 20px hysteresis deadzone
      const centers = slotCentersRef.current;
      const idx = currentIndexRef.current;
      if (rawDy > -110 && totalCount > 1 && centers.length === totalCount) {
        if (idx < totalCount - 1) {
          const rightMid = (centers[idx] + centers[idx + 1]) / 2;
          if (e.clientX > rightMid + REORDER_HYSTERESIS_PX) {
            onReorder(idx, idx + 1);
            currentIndexRef.current = idx + 1;
            audioEngine.reorderClick();
          }
        }
        if (idx > 0) {
          const leftMid = (centers[idx] + centers[idx - 1]) / 2;
          if (e.clientX < leftMid - REORDER_HYSTERESIS_PX) {
            onReorder(idx, idx - 1);
            currentIndexRef.current = idx - 1;
            audioEngine.reorderClick();
          }
        }
      }
    },
    [
      card,
      onDragStart,
      onReorder,
      snapshotSlotCenters,
      startPortalDrag,
      totalCount,
      updatePortalPointer,
    ]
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
      startRect.current = null;
      draggingRef.current = false;
      pointerIdRef.current = null;
      captureElRef.current = null;
      slotCentersRef.current = [];

      if (!wasDragging) {
        onTap();
        return;
      }

      endPortalDrag();
      onDragEnd?.();

      // Hit-test drop zones cleanly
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
          setState({ isDragging: false, errorShake: false });
          onDropPlay(targetPlayerId);
          return;
        } else {
          audioEngine.snapCancel();
          onInvalidDrop(disabledReason || 'CANNOT PLAY THIS CARD RIGHT NOW');
          setState({ isDragging: false, errorShake: true });
          setTimeout(() => {
            setState((s) => ({ ...s, errorShake: false }));
          }, 420);
          return;
        }
      }

      setState({ isDragging: false, errorShake: false });
    },
    [
      disabledReason,
      endPortalDrag,
      onDragEnd,
      onDropPlay,
      onInvalidDrop,
      onTap,
      playable,
    ]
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
