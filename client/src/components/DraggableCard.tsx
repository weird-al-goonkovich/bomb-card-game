import React from 'react';
import { motion } from 'framer-motion';
import type { CardInstance } from '@bomb/shared';
import { useCardDrag } from '../hooks/useCardDrag';
import { CardTile } from './CardTile';

interface DraggableCardProps {
  card: CardInstance;
  index: number;
  totalCount: number;
  selected: boolean;
  playable: boolean;
  disabledReason?: string;
  baseRotate: number;
  anyCardDragging: boolean;
  interruptKey: string;
  handContainerRef: React.RefObject<HTMLDivElement | null>;
  onSelect: () => void;
  onDragStart: (card: CardInstance) => void;
  onDragEnd: () => void;
  onDropPlay: (card: CardInstance, targetPlayerId?: string) => void;
  onInvalidDrop: (reason: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
}

/**
 * Decoupled Outer Drag Wrapper:
 * - Handles ONLY screen-space x/y drag offset & velocity sway (NO `layout` animation while dragging!).
 * - Freezes inner 3D tilt/hover/idle bobbing immediately when `isDragging === true`.
 * - Isolates pointer events on visual subtree & sibling cards while dragging so drop zones never flicker.
 */
export const DraggableCard: React.FC<DraggableCardProps> = ({
  card,
  index,
  totalCount,
  selected,
  playable,
  disabledReason,
  baseRotate,
  anyCardDragging,
  interruptKey,
  handContainerRef,
  onSelect,
  onDragStart,
  onDragEnd,
  onDropPlay,
  onInvalidDrop,
  onReorder,
}) => {
  const { dragState, bind } = useCardDrag({
    cardId: card.id,
    index,
    totalCount,
    playable,
    disabledReason,
    interruptKey,
    handContainerRef,
    onTap: onSelect,
    onDragStart: () => onDragStart(card),
    onDragEnd,
    onDropPlay: (targetId) => onDropPlay(card, targetId),
    onInvalidDrop,
    onReorder,
  });

  const isThisDragging = dragState.isDragging;
  const disableSiblingPointers = anyCardDragging && !isThisDragging;

  return (
    <motion.div
      {...bind}
      layout={!isThisDragging}
      animate={
        isThisDragging
          ? {
              x: dragState.dx,
              y: dragState.dy,
              scale: 1.14,
              rotate: dragState.rotateZ,
            }
          : dragState.errorShake
          ? {
              x: [0, -12, 12, -8, 8, -4, 0],
              y: 0,
              scale: 1,
              rotate: 0,
            }
          : {
              x: 0,
              y: 0,
              scale: 1,
              rotate: 0,
            }
      }
      transition={
        isThisDragging
          ? {
              x: { duration: 0 },
              y: { duration: 0 },
              scale: { type: 'spring', stiffness: 520, damping: 28 },
              rotate: { type: 'spring', stiffness: 360, damping: 24 },
            }
          : { type: 'spring', stiffness: 420, damping: 26, mass: 0.7 }
      }
      style={{
        touchAction: 'none',
        userSelect: 'none',
        zIndex: isThisDragging ? 9999 : selected ? 40 : index + 1,
        pointerEvents: disableSiblingPointers ? 'none' : 'auto',
        filter: isThisDragging
          ? 'drop-shadow(0px 28px 10px rgba(0,0,0,0.82))'
          : undefined,
      }}
      className="relative cursor-grab active:cursor-grabbing"
    >
      {/* Visual subtree has pointer-events: none while dragging so drop zones below receive hit-tests cleanly */}
      <div style={{ pointerEvents: isThisDragging ? 'none' : 'auto' }}>
        <CardTile
          card={card}
          index={index}
          selected={selected && !isThisDragging}
          playable={playable}
          disabledReason={disabledReason}
          baseRotate={isThisDragging ? 0 : baseRotate}
          frozen={isThisDragging || anyCardDragging}
          showTooltip={!anyCardDragging}
        />
      </div>
    </motion.div>
  );
};
