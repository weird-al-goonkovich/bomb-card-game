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
  onSelect: () => void;
  onDragStart: (card: CardInstance) => void;
  onDragEnd: () => void;
  onDropPlay: (card: CardInstance, targetPlayerId?: string) => void;
  onInvalidDrop: (reason: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
}

export const DraggableCard: React.FC<DraggableCardProps> = ({
  card,
  index,
  totalCount,
  selected,
  playable,
  disabledReason,
  baseRotate,
  onSelect,
  onDragStart,
  onDragEnd,
  onDropPlay,
  onInvalidDrop,
  onReorder,
}) => {
  const { dragState, bind } = useCardDrag({
    index,
    totalCount,
    playable,
    disabledReason,
    onTap: onSelect,
    onDragStart: () => onDragStart(card),
    onDragEnd,
    onDropPlay: (targetId) => onDropPlay(card, targetId),
    onInvalidDrop,
    onReorder,
  });

  return (
    <motion.div
      layout
      {...bind}
      animate={
        dragState.isDragging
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
        dragState.isDragging
          ? { type: 'spring', stiffness: 650, damping: 32, mass: 0.45 }
          : { type: 'spring', stiffness: 420, damping: 26, mass: 0.7 }
      }
      style={{
        touchAction: 'none',
        userSelect: 'none',
        zIndex: dragState.isDragging ? 1000 : selected ? 40 : index + 1,
        filter: dragState.isDragging
          ? 'drop-shadow(0px 28px 10px rgba(0,0,0,0.82))'
          : undefined,
      }}
      className="relative cursor-grab active:cursor-grabbing"
    >
      <CardTile
        card={card}
        index={index}
        selected={selected && !dragState.isDragging}
        playable={playable}
        disabledReason={disabledReason}
        baseRotate={dragState.isDragging ? 0 : baseRotate}
        showTooltip={!dragState.isDragging}
      />
    </motion.div>
  );
};
