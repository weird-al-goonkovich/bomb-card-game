import React, { useState } from 'react';
import {
  CARD_METADATA,
  GROUP_LABELS,
  isBoosterCardType,
  type CardInstance,
} from '@bomb/shared';
import { CardArtwork } from './CardArtwork';
import { CardMotion, type SheenTier } from './CardMotion';
import { audioEngine } from '../audio/AudioEngine';

interface CardTileProps {
  card: CardInstance;
  index?: number;
  selected?: boolean;
  playable?: boolean;
  disabledReason?: string;
  compact?: boolean;
  baseRotate?: number;
  frozen?: boolean;
  onSelect?: () => void;
  showTooltip?: boolean;
}

export const CardTile: React.FC<CardTileProps> = ({
  card,
  index = 0,
  selected = false,
  playable = true,
  disabledReason,
  compact = false,
  baseRotate = 0,
  frozen = false,
  onSelect,
  showTooltip = true,
}) => {
  const [hovered, setHovered] = useState(false);
  const meta = CARD_METADATA[card.type];

  const sheenTier: SheenTier =
    card.type === 'MEGA_PACK' || card.type === 'RESET'
      ? 'POLYCHROME'
      : card.type === 'BOMB' || isBoosterCardType(card.type)
      ? 'HOLO'
      : 'GLOSS';

  return (
    <div
      className="relative select-none"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {showTooltip && hovered && (
        <div
          className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-4 w-64 -translate-x-1/2 bg-[#0D0D14] p-3 text-left"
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
          {disabledReason && (
            <div className="mt-2 border border-[#FF9900] bg-[#241604] px-2 py-1 font-pixel text-[7px] leading-snug text-[#FF9900]">
              {disabledReason}
            </div>
          )}
          <p className="mt-2 font-retro text-base leading-snug text-slate-100">
            {meta.description}
          </p>
          <div className="mt-2 border-t border-slate-700 pt-1.5 font-retro text-sm leading-tight text-cyan-300">
            COUNTERS: {meta.counterRules}
          </div>
        </div>
      )}

      <CardMotion
        index={index}
        selected={selected}
        disabled={!playable}
        frozen={frozen}
        sheenTier={sheenTier}
        baseRotate={baseRotate}
        onClick={onSelect}
        onHover={() => audioEngine.hoverTick()}
      >
        <div
          className={`relative aspect-[71/95] ${
            selected ? 'ring-2 ring-white ring-offset-2 ring-offset-[#09090D]' : ''
          }`}
        >
          <CardArtwork
            type={card.type}
            scale={compact ? 1 : 2}
            className={compact ? '' : 'h-[152px] w-[114px] sm:h-[190px] sm:w-[142px]'}
          />
          {/* Subtle bottom label pill for instant readability */}
          {!compact && (
            <div className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap bg-[#09090D]/90 px-1.5 py-0.5 font-pixel text-[6px] tracking-tight" style={{ color: meta.color }}>
              {meta.shortLabel}
            </div>
          )}
        </div>
      </CardMotion>
    </div>
  );
};
