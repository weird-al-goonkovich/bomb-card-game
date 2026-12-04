import React from 'react';
import {
  POWER_UP_METADATA,
  type PowerUpEdition,
  type PowerUpId,
} from '@bomb/shared';

interface PowerUpArtworkProps {
  id: PowerUpId;
  edition?: PowerUpEdition;
  showEditionBadge?: boolean;
  size?: number;
  scale?: 1 | 2 | 3;
  className?: string;
}

const EDITION_CLASS: Record<PowerUpEdition, string> = {
  BASE: '',
  HOLOFOIL: 'edition-holofoil',
  NEGATIVE: 'edition-negative',
  POLYCHROME: 'edition-polychrome',
  MONOCHROME: 'edition-monochrome',
};

const EDITION_SHORT_BADGE: Record<PowerUpEdition, { label: string; bg: string; fg: string } | null> = {
  BASE: null,
  HOLOFOIL: { label: 'HOLO', bg: '#06262E', fg: '#00F0FF' },
  NEGATIVE: { label: 'NEG +1', bg: '#1B0B33', fg: '#C084FC' },
  POLYCHROME: { label: 'POLY', bg: '#2B0718', fg: '#FFD700' },
  MONOCHROME: { label: 'MONO', bg: '#111116', fg: '#F8FAFC' },
};

/**
 * Renders crisp full-bleed 69x93 (71x95 padded) Power-Up ("Joker") PNG sprites
 * with optional Balatro-style tilt-reactive Edition shader overlay and micro-badge.
 */
export const PowerUpArtwork: React.FC<PowerUpArtworkProps> = ({
  id,
  edition = 'BASE',
  showEditionBadge = true,
  size,
  scale,
  className = '',
}) => {
  const height = scale ? 95 * scale : size ? size : 95;
  const width = scale ? 71 * scale : Math.round(height * (71 / 95));
  const edClass = EDITION_CLASS[edition];
  const badge = showEditionBadge && height >= 48 ? EDITION_SHORT_BADGE[edition] : null;

  return (
    <div
      style={{ width, height }}
      className={`relative inline-block overflow-hidden select-none ${edClass} ${className}`}
    >
      <img
        src={`./sprites/2x/powerup_${id}.png`}
        alt={POWER_UP_METADATA[id].name}
        width={width}
        height={height}
        draggable={false}
        style={{
          width,
          height,
          imageRendering: 'pixelated',
        }}
        className="block aspect-[71/95] select-none object-contain"
      />
      {badge && (
        <span
          style={{
            backgroundColor: badge.bg,
            color: badge.fg,
            borderColor: badge.fg,
          }}
          className="pointer-events-none absolute bottom-0.5 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap border px-1 py-0.5 font-pixel text-[5px] leading-none shadow-[0_2px_4px_rgba(0,0,0,0.9)]"
        >
          {badge.label}
        </span>
      )}
    </div>
  );
};
