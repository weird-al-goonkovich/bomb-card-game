import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { CARD_METADATA, GROUP_LABELS, type CardInstance } from '@bomb/shared';
import { CardArtwork } from './CardArtwork';

interface CardTileProps {
  card: CardInstance;
  selected?: boolean;
  playable?: boolean;
  compact?: boolean;
  onSelect?: () => void;
  showTooltip?: boolean;
}

export const CardTile: React.FC<CardTileProps> = ({
  card,
  selected = false,
  playable = true,
  compact = false,
  onSelect,
  showTooltip = true,
}) => {
  const [hovered, setHovered] = useState(false);
  const meta = CARD_METADATA[card.type];

  return (
    <div
      className="relative select-none"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Hover Pixel-Bordered Tooltip */}
      {showTooltip && hovered && (
        <div
          className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-3 w-60 -translate-x-1/2 bg-[#0D0D14] p-3 text-left"
          style={{
            border: `3px solid ${meta.color}`,
            boxShadow: `0 0 18px ${meta.color}66, 4px 4px 0 0 #000`,
          }}
        >
          <div
            className="font-pixel text-[10px] leading-tight"
            style={{ color: meta.color }}
          >
            {meta.label}
          </div>
          <div className="mt-1 font-pixel text-[8px] text-slate-400">
            {GROUP_LABELS[meta.group]}
          </div>
          <p className="mt-2 font-retro text-base leading-snug text-slate-100">
            {meta.description}
          </p>
          <div className="mt-2 border-t border-slate-700 pt-1.5 font-retro text-sm leading-tight text-cyan-300">
            COUNTERS: {meta.counterRules}
          </div>
        </div>
      )}

      <motion.button
        type="button"
        onClick={onSelect}
        animate={{ y: selected ? -10 : 0 }}
        whileHover={{ y: compact ? -4 : -10, scale: 1.03 }}
        whileTap={{ scale: 0.97 }}
        transition={{ duration: 0.12 }}
        className={`pixel-card relative flex flex-col items-center justify-between text-center transition-opacity ${
          compact ? 'h-28 w-20 p-1.5' : 'h-40 w-28 p-2 sm:h-44 sm:w-32'
        } ${selected ? 'ring-2 ring-white ring-offset-2 ring-offset-[#09090D]' : ''} ${
          playable ? 'opacity-100' : 'opacity-65'
        }`}
        style={{ ['--card-accent' as string]: meta.color }}
      >
        {/* Top Corner Tag */}
        <div className="flex w-full items-center justify-between">
          <span
            className="inline-block h-2 w-2"
            style={{ backgroundColor: meta.color }}
          />
          <span
            className="font-pixel text-[7px] uppercase tracking-tight"
            style={{ color: meta.color }}
          >
            {meta.group === 'DRAW_RISK'
              ? 'DRAW'
              : meta.group === 'AGGRESSIVE'
              ? 'ATK'
              : meta.group === 'DEFENSE'
              ? 'DEF'
              : meta.group === 'CONTROL'
              ? 'CTRL'
              : meta.group}
          </span>
          <span
            className="inline-block h-2 w-2"
            style={{ backgroundColor: meta.color }}
          />
        </div>

        {/* Pixel Artwork */}
        <div className="my-1 flex flex-1 items-center justify-center">
          <CardArtwork type={card.type} size={compact ? 42 : 64} />
        </div>

        {/* Card Label */}
        <div
          className={`w-full truncate border-t-2 border-[#232333] pt-1 font-pixel leading-tight ${
            compact ? 'text-[7px]' : 'text-[8px] sm:text-[9px]'
          }`}
          style={{ color: meta.color }}
        >
          {meta.shortLabel}
        </div>
      </motion.button>
    </div>
  );
};
