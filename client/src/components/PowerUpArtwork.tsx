import React from 'react';
import { POWER_UP_METADATA, type PowerUpId } from '@bomb/shared';

interface PowerUpArtworkProps {
  id: PowerUpId;
  size?: number;
  scale?: 1 | 2 | 3;
  className?: string;
}

/**
 * Renders crisp full-bleed 69x93 (71x95 padded) Power-Up ("Joker") PNG sprites.
 */
export const PowerUpArtwork: React.FC<PowerUpArtworkProps> = ({
  id,
  size,
  scale,
  className = '',
}) => {
  const height = scale ? 95 * scale : size ? size : 95;
  const width = scale ? 71 * scale : Math.round(height * (71 / 95));

  return (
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
      className={`aspect-[71/95] select-none object-contain ${className}`}
    />
  );
};
