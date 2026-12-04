import React, { useState } from 'react';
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
 * Balatro-grade DraggableCard:
 * - Zero Framer Motion `layout` / `whileHover` fighting pointer coordinates.
 * - 3-state scale: 1.0x idle, 1.10x hover (0.125s ease-out), 1.30x drag (in RAF portal).
 * - While dragging, the in-hand slot becomes a translucent ghost placeholder while
 *   DragContext renders the smooth RAF-lerped card + rotated drop shadow on top.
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
  const [hovered, setHovered] = useState(false);

  const { dragState, bind } = useCardDrag({
    card,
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

  const hoverScale = !anyCardDragging && hovered ? 1.1 : 1.0;

  return (
    <div
      {...bind}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      style={{
        touchAction: 'none',
        userSelect: 'none',
        zIndex: selected ? 45 : hovered && !anyCardDragging ? 35 : index + 1,
        pointerEvents: disableSiblingPointers ? 'none' : 'auto',
        opacity: isThisDragging ? 0.18 : 1,
        transform: isThisDragging
          ? 'scale(0.95)'
          : dragState.errorShake
          ? 'translateX(-6px)'
          : `scale(${hoverScale})`,
        transition: isThisDragging
          ? 'none'
          : 'transform 0.125s ease-out, opacity 0.125s ease-out',
      }}
      className={`relative cursor-grab active:cursor-grabbing ${
        dragState.errorShake ? 'animate-shake' : ''
      }`}
    >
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
    </div>
  );
};
