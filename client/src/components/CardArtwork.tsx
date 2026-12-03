import React from 'react';
import { CARD_METADATA, type CardType } from '@bomb/shared';

interface CardArtworkProps {
  type: CardType;
  size?: number;
  scale?: 1 | 2 | 3;
  className?: string;
}

/**
 * Renders crisp Balatro-scale pixel-art PNG sprites (71x95 @1x, 142x190 @2x, 213x285 @3x).
 * Strictly enforces aspect-[71/95] and image-rendering: pixelated.
 */
export const CardArtwork: React.FC<CardArtworkProps> = ({
  type,
  size,
  scale,
  className = '',
}) => {
  const width = scale ? 71 * scale : size ? Math.round(size * (71 / 95)) : 106;
  const height = scale ? 95 * scale : size ? size : 142;

  return (
    <img
      src={`./sprites/2x/card_${type}.png`}
      alt={CARD_METADATA[type].label}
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

export const SpriteImage: React.FC<{
  name: string;
  alt: string;
  width: number;
  height: number;
  className?: string;
}> = ({ name, alt, width, height, className = '' }) => (
  <img
    src={`./sprites/2x/${name}.png`}
    alt={alt}
    width={width}
    height={height}
    draggable={false}
    style={{ width, height, imageRendering: 'pixelated' }}
    className={`aspect-[71/95] select-none object-contain ${className}`}
  />
);
