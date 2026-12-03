import React from 'react';
import { CARD_METADATA, type CardType } from '@bomb/shared';

interface CardArtworkProps {
  type: CardType;
  size?: number;
  className?: string;
}

/**
 * Custom 16x16 pixel-art SVG illustrations for all 19 BOMB! cards.
 * Strictly crispEdges vector pixel art — ZERO Unicode emojis.
 */
export const CardArtwork: React.FC<CardArtworkProps> = ({
  type,
  size = 64,
  className = '',
}) => {
  const accent = CARD_METADATA[type].color;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-label={CARD_METADATA[type].label}
    >
      {type === 'BOMB' && (
        <>
          {/* Spark */}
          <rect x="12" y="1" width="1" height="1" fill="#FFF066" />
          <rect x="14" y="2" width="1" height="1" fill="#FF9900" />
          <rect x="13" y="3" width="1" height="1" fill="#FF2A55" />
          <rect x="11" y="2" width="2" height="1" fill="#FFF066" />
          {/* Fuse */}
          <rect x="10" y="3" width="1" height="1" fill="#CBD5E1" />
          <rect x="9" y="4" width="1" height="1" fill="#CBD5E1" />
          <rect x="8" y="4" width="1" height="1" fill="#94A3B8" />
          {/* Cap */}
          <rect x="6" y="5" width="4" height="1" fill="#475569" />
          {/* Bomb Body */}
          <rect x="5" y="6" width="6" height="1" fill="#1E293B" />
          <rect x="4" y="7" width="8" height="6" fill="#1E293B" />
          <rect x="3" y="8" width="10" height="4" fill="#1E293B" />
          <rect x="5" y="13" width="6" height="1" fill="#1E293B" />
          {/* Crimson Neon Outline & Core */}
          <rect x="5" y="6" width="6" height="1" fill={accent} />
          <rect x="4" y="7" width="1" height="6" fill={accent} />
          <rect x="11" y="7" width="1" height="6" fill={accent} />
          <rect x="5" y="13" width="6" height="1" fill={accent} />
          <rect x="6" y="8" width="2" height="2" fill="#FF7A95" />
          <rect x="6" y="8" width="1" height="1" fill="#FFFFFF" />
          {/* Warning X */}
          <rect x="8" y="10" width="1" height="1" fill={accent} />
          <rect x="9" y="11" width="1" height="1" fill={accent} />
          <rect x="9" y="10" width="1" height="1" fill={accent} />
          <rect x="8" y="11" width="1" height="1" fill={accent} />
        </>
      )}

      {type === 'DEFUSE' && (
        <>
          {/* Cut Red & Green Wires */}
          <rect x="1" y="4" width="5" height="1" fill="#FF2A55" />
          <rect x="10" y="4" width="5" height="1" fill="#FF2A55" />
          <rect x="7" y="3" width="2" height="1" fill="#FFF066" />
          {/* Wire Cutter Jaws */}
          <rect x="5" y="2" width="2" height="2" fill="#E2E8F0" />
          <rect x="9" y="2" width="2" height="2" fill="#E2E8F0" />
          <rect x="6" y="4" width="4" height="3" fill="#94A3B8" />
          <rect x="7" y="5" width="2" height="1" fill={accent} />
          {/* Neon Cyan Handles */}
          <rect x="5" y="7" width="2" height="2" fill={accent} />
          <rect x="9" y="7" width="2" height="2" fill={accent} />
          <rect x="4" y="9" width="2" height="4" fill={accent} />
          <rect x="10" y="9" width="2" height="4" fill={accent} />
          <rect x="3" y="13" width="2" height="2" fill="#0099AA" />
          <rect x="11" y="13" width="2" height="2" fill="#0099AA" />
        </>
      )}

      {type === 'MIRROR' && (
        <>
          {/* Prism Shield Frame */}
          <rect x="4" y="2" width="8" height="1" fill={accent} />
          <rect x="3" y="3" width="1" height="7" fill={accent} />
          <rect x="12" y="3" width="1" height="7" fill={accent} />
          <rect x="4" y="10" width="1" height="2" fill={accent} />
          <rect x="11" y="10" width="1" height="2" fill={accent} />
          <rect x="5" y="12" width="2" height="1" fill={accent} />
          <rect x="9" y="12" width="2" height="1" fill={accent} />
          <rect x="7" y="13" width="2" height="1" fill={accent} />
          {/* Reflective Glass Fill */}
          <rect x="4" y="3" width="8" height="7" fill="#0B3B49" />
          <rect x="5" y="10" width="6" height="2" fill="#0B3B49" />
          <rect x="7" y="12" width="2" height="1" fill="#0B3B49" />
          {/* Diagonal Prism Gleam */}
          <rect x="5" y="4" width="2" height="1" fill="#FFFFFF" />
          <rect x="6" y="5" width="2" height="1" fill="#B8FBFF" />
          <rect x="7" y="6" width="2" height="1" fill="#FFFFFF" />
          <rect x="8" y="7" width="2" height="1" fill="#B8FBFF" />
          <rect x="9" y="8" width="2" height="1" fill="#FFFFFF" />
        </>
      )}

      {type === 'DISABLE' && (
        <>
          {/* Broken Circuit Nodes */}
          <rect x="2" y="7" width="3" height="2" fill="#475569" />
          <rect x="11" y="7" width="3" height="2" fill="#475569" />
          <rect x="1" y="6" width="2" height="4" fill={accent} />
          <rect x="13" y="6" width="2" height="4" fill={accent} />
          {/* Severed Lightning Bolt */}
          <rect x="8" y="2" width="3" height="1" fill={accent} />
          <rect x="7" y="3" width="2" height="2" fill={accent} />
          <rect x="6" y="5" width="4" height="1" fill="#FFFFFF" />
          {/* Red Cut Slash */}
          <rect x="4" y="11" width="1" height="1" fill="#FF2A55" />
          <rect x="5" y="10" width="1" height="1" fill="#FF2A55" />
          <rect x="6" y="9" width="1" height="1" fill="#FF2A55" />
          <rect x="7" y="8" width="2" height="1" fill="#FF2A55" />
          <rect x="9" y="7" width="1" height="1" fill="#FF2A55" />
          <rect x="10" y="6" width="1" height="1" fill="#FF2A55" />
          <rect x="11" y="5" width="1" height="1" fill="#FF2A55" />
          {/* Bottom Half Bolt */}
          <rect x="7" y="10" width="2" height="2" fill={accent} />
          <rect x="6" y="12" width="2" height="2" fill={accent} />
        </>
      )}

      {type === 'SKIP' && (
        <>
          {/* Fast Forward >>| */}
          <rect x="2" y="4" width="1" height="8" fill={accent} />
          <rect x="3" y="5" width="1" height="6" fill={accent} />
          <rect x="4" y="6" width="1" height="4" fill={accent} />
          <rect x="5" y="7" width="1" height="2" fill="#FFF066" />

          <rect x="7" y="4" width="1" height="8" fill={accent} />
          <rect x="8" y="5" width="1" height="6" fill={accent} />
          <rect x="9" y="6" width="1" height="4" fill={accent} />
          <rect x="10" y="7" width="1" height="2" fill="#FFF066" />

          {/* Stop Bar */}
          <rect x="12" y="3" width="2" height="10" fill="#FFFFFF" />
          <rect x="12" y="4" width="1" height="8" fill={accent} />
        </>
      )}

      {type === 'BLOCK' && (
        <>
          {/* Padlock Shackle */}
          <rect x="5" y="2" width="6" height="1" fill="#CBD5E1" />
          <rect x="4" y="3" width="2" height="4" fill="#CBD5E1" />
          <rect x="10" y="3" width="2" height="4" fill="#CBD5E1" />
          {/* Padlock Body */}
          <rect x="3" y="7" width="10" height="7" fill={accent} />
          <rect x="4" y="8" width="8" height="5" fill="#432300" />
          {/* Keyhole */}
          <rect x="7" y="9" width="2" height="2" fill="#FFF066" />
          <rect x="7" y="11" width="2" height="2" fill={accent} />
        </>
      )}

      {type === 'GRAB' && (
        <>
          {/* Mechanical Claw Stem */}
          <rect x="7" y="1" width="2" height="4" fill="#94A3B8" />
          <rect x="5" y="4" width="6" height="2" fill={accent} />
          {/* Left Pincer */}
          <rect x="3" y="6" width="2" height="3" fill={accent} />
          <rect x="2" y="8" width="2" height="3" fill={accent} />
          <rect x="4" y="11" width="2" height="2" fill="#FFF066" />
          {/* Right Pincer */}
          <rect x="11" y="6" width="2" height="3" fill={accent} />
          <rect x="12" y="8" width="2" height="3" fill={accent} />
          <rect x="10" y="11" width="2" height="2" fill="#FFF066" />
          {/* Hidden Card Being Grabbed */}
          <rect x="6" y="9" width="4" height="5" fill="#1E293B" />
          <rect x="6" y="9" width="4" height="1" fill="#FFFFFF" />
          <rect x="7" y="11" width="2" height="2" fill="#FF2A55" />
        </>
      )}

      {type === 'DONATION' && (
        <>
          {/* Card Offered */}
          <rect x="6" y="2" width="5" height="6" fill="#FFFFFF" />
          <rect x="7" y="3" width="3" height="4" fill={accent} />
          <rect x="8" y="4" width="1" height="2" fill="#101016" />
          {/* Outstretched Pixel Hand */}
          <rect x="2" y="10" width="4" height="3" fill={accent} />
          <rect x="6" y="9" width="6" height="3" fill="#FFD080" />
          <rect x="12" y="9" width="2" height="2" fill="#FFD080" />
          <rect x="5" y="12" width="7" height="1" fill={accent} />
        </>
      )}

      {type === 'REVEAL' && (
        <>
          {/* Glowing Cyber Eye Outline */}
          <rect x="5" y="4" width="6" height="1" fill={accent} />
          <rect x="3" y="5" width="2" height="1" fill={accent} />
          <rect x="11" y="5" width="2" height="1" fill={accent} />
          <rect x="2" y="6" width="1" height="4" fill={accent} />
          <rect x="13" y="6" width="1" height="4" fill={accent} />
          <rect x="3" y="10" width="2" height="1" fill={accent} />
          <rect x="11" y="10" width="2" height="1" fill={accent} />
          <rect x="5" y="11" width="6" height="1" fill={accent} />
          {/* Sclera & Iris */}
          <rect x="4" y="6" width="8" height="4" fill="#2A0A35" />
          <rect x="6" y="6" width="4" height="4" fill={accent} />
          <rect x="7" y="7" width="2" height="2" fill="#FFFFFF" />
          {/* Scan Beams */}
          <rect x="7" y="2" width="2" height="1" fill="#F0ABFC" />
          <rect x="7" y="13" width="2" height="1" fill="#F0ABFC" />
        </>
      )}

      {type === 'SHUFFLE' && (
        <>
          {/* Left Tilted Card */}
          <rect x="2" y="4" width="5" height="7" fill="#4A044E" />
          <rect x="2" y="4" width="5" height="1" fill={accent} />
          <rect x="2" y="10" width="5" height="1" fill={accent} />
          <rect x="2" y="4" width="1" height="7" fill={accent} />
          {/* Right Tilted Card */}
          <rect x="9" y="5" width="5" height="7" fill="#4A044E" />
          <rect x="9" y="5" width="5" height="1" fill="#FFFFFF" />
          <rect x="9" y="11" width="5" height="1" fill="#FFFFFF" />
          <rect x="13" y="5" width="1" height="7" fill="#FFFFFF" />
          {/* Cross Swap Arrows */}
          <rect x="5" y="7" width="6" height="1" fill="#FFFFFF" />
          <rect x="6" y="8" width="4" height="1" fill={accent} />
          <rect x="7" y="3" width="2" height="1" fill={accent} />
          <rect x="7" y="12" width="2" height="1" fill={accent} />
        </>
      )}

      {type === 'REVERSE' && (
        <>
          {/* Top Arrow Right -> */}
          <rect x="3" y="4" width="8" height="2" fill={accent} />
          <rect x="10" y="2" width="1" height="6" fill={accent} />
          <rect x="11" y="3" width="1" height="4" fill="#FFFFFF" />
          <rect x="12" y="4" width="1" height="2" fill="#FFFFFF" />
          {/* Bottom Arrow Left <- */}
          <rect x="5" y="10" width="8" height="2" fill={accent} />
          <rect x="5" y="8" width="1" height="6" fill={accent} />
          <rect x="4" y="9" width="1" height="4" fill="#FFFFFF" />
          <rect x="3" y="10" width="1" height="2" fill="#FFFFFF" />
        </>
      )}

      {type === 'SEARCH' && (
        <>
          {/* Deck Stack Behind */}
          <rect x="2" y="3" width="6" height="8" fill="#1E293B" />
          <rect x="2" y="3" width="6" height="1" fill="#94A3B8" />
          <rect x="2" y="10" width="6" height="1" fill="#94A3B8" />
          {/* Magnifying Glass Lens */}
          <rect x="6" y="4" width="5" height="1" fill={accent} />
          <rect x="5" y="5" width="1" height="4" fill={accent} />
          <rect x="11" y="5" width="1" height="4" fill={accent} />
          <rect x="6" y="9" width="5" height="1" fill={accent} />
          <rect x="6" y="5" width="5" height="4" fill="#2E1065" />
          <rect x="7" y="6" width="2" height="1" fill="#FFFFFF" />
          {/* Handle */}
          <rect x="11" y="10" width="2" height="2" fill={accent} />
          <rect x="12" y="11" width="2" height="2" fill="#FFFFFF" />
          <rect x="13" y="12" width="2" height="2" fill={accent} />
        </>
      )}

      {type === 'JUNKYARD' && (
        <>
          {/* Crane Cable */}
          <rect x="7" y="1" width="2" height="3" fill="#94A3B8" />
          {/* Salvage Hook */}
          <rect x="6" y="4" width="4" height="2" fill={accent} />
          <rect x="9" y="6" width="2" height="3" fill={accent} />
          <rect x="6" y="8" width="4" height="2" fill="#FFFFFF" />
          <rect x="5" y="7" width="2" height="2" fill={accent} />
          {/* Scrap Discard Pile */}
          <rect x="2" y="12" width="12" height="3" fill="#334155" />
          <rect x="3" y="11" width="4" height="2" fill={accent} />
          <rect x="9" y="11" width="4" height="2" fill="#64748B" />
          <rect x="6" y="10" width="4" height="3" fill="#1E293B" />
        </>
      )}

      {type === 'DRAW' && (
        <>
          {/* Single Neon Lime Card */}
          <rect x="4" y="2" width="8" height="12" fill="#0B2E07" />
          <rect x="4" y="2" width="8" height="1" fill={accent} />
          <rect x="4" y="13" width="8" height="1" fill={accent} />
          <rect x="4" y="2" width="1" height="12" fill={accent} />
          <rect x="11" y="2" width="1" height="12" fill={accent} />
          {/* +1 Pip */}
          <rect x="7" y="5" width="2" height="6" fill="#FFFFFF" />
          <rect x="6" y="6" width="1" height="1" fill={accent} />
          <rect x="6" y="10" width="4" height="1" fill={accent} />
        </>
      )}

      {type === 'DOUBLE_DRAW' && (
        <>
          {/* Back Card */}
          <rect x="3" y="2" width="6" height="9" fill="#0B2E07" />
          <rect x="3" y="2" width="6" height="1" fill={accent} />
          <rect x="3" y="2" width="1" height="9" fill={accent} />
          {/* Front Card */}
          <rect x="7" y="5" width="6" height="9" fill="#143F0E" />
          <rect x="7" y="5" width="6" height="1" fill={accent} />
          <rect x="7" y="13" width="6" height="1" fill={accent} />
          <rect x="7" y="5" width="1" height="9" fill={accent} />
          <rect x="12" y="5" width="1" height="9" fill={accent} />
          {/* 2 Pips */}
          <rect x="9" y="7" width="2" height="1" fill="#FFFFFF" />
          <rect x="10" y="8" width="1" height="1" fill="#FFFFFF" />
          <rect x="9" y="9" width="2" height="1" fill="#FFFFFF" />
          <rect x="9" y="10" width="1" height="1" fill="#FFFFFF" />
          <rect x="9" y="11" width="2" height="1" fill="#FFFFFF" />
        </>
      )}

      {type === 'TRIPLE_DRAW' && (
        <>
          {/* 3 Stacked Cards */}
          <rect x="2" y="2" width="5" height="8" fill="#0B2E07" />
          <rect x="2" y="2" width="5" height="1" fill={accent} />
          <rect x="2" y="2" width="1" height="8" fill={accent} />

          <rect x="5" y="4" width="6" height="8" fill="#10380B" />
          <rect x="5" y="4" width="6" height="1" fill={accent} />
          <rect x="5" y="4" width="1" height="8" fill={accent} />

          <rect x="8" y="6" width="6" height="8" fill="#184C11" />
          <rect x="8" y="6" width="6" height="1" fill="#FFFFFF" />
          <rect x="8" y="13" width="6" height="1" fill={accent} />
          <rect x="8" y="6" width="1" height="8" fill={accent} />
          <rect x="13" y="6" width="1" height="8" fill={accent} />
          {/* 3 Bar */}
          <rect x="10" y="8" width="2" height="1" fill="#FFFFFF" />
          <rect x="10" y="10" width="2" height="1" fill="#FFFFFF" />
          <rect x="10" y="12" width="2" height="1" fill="#FFFFFF" />
          <rect x="11" y="8" width="1" height="5" fill="#FFFFFF" />
        </>
      )}

      {type === 'ULTRA_DRAW' && (
        <>
          {/* 4 Stacked Cards + Lightning Aura */}
          <rect x="1" y="2" width="4" height="7" fill="#0B2E07" />
          <rect x="1" y="2" width="4" height="1" fill={accent} />
          <rect x="4" y="3" width="4" height="8" fill="#10380B" />
          <rect x="4" y="3" width="4" height="1" fill={accent} />
          <rect x="7" y="4" width="4" height="8" fill="#184C11" />
          <rect x="7" y="4" width="4" height="1" fill={accent} />
          <rect x="9" y="6" width="6" height="8" fill="#1E6015" />
          <rect x="9" y="6" width="6" height="1" fill="#FFF066" />
          <rect x="9" y="13" width="6" height="1" fill={accent} />
          <rect x="9" y="6" width="1" height="8" fill={accent} />
          <rect x="14" y="6" width="1" height="8" fill={accent} />
          {/* 4 Glyph */}
          <rect x="11" y="8" width="1" height="3" fill="#FFFFFF" />
          <rect x="12" y="10" width="1" height="1" fill="#FFFFFF" />
          <rect x="13" y="8" width="1" height="4" fill="#FFFFFF" />
          {/* Sparks */}
          <rect x="13" y="2" width="2" height="1" fill="#FFF066" />
          <rect x="2" y="12" width="2" height="1" fill="#FFF066" />
        </>
      )}

      {type === 'UNIVERSAL_DRAW' && (
        <>
          {/* Orbit Ring */}
          <rect x="5" y="4" width="6" height="1" fill={accent} />
          <rect x="4" y="5" width="1" height="6" fill={accent} />
          <rect x="11" y="5" width="1" height="6" fill={accent} />
          <rect x="5" y="11" width="6" height="1" fill={accent} />
          {/* Core */}
          <rect x="6" y="6" width="4" height="4" fill="#14532D" />
          <rect x="7" y="7" width="2" height="2" fill="#FFFFFF" />
          {/* 4 Radiating Mini Cards */}
          <rect x="7" y="1" width="2" height="2" fill={accent} />
          <rect x="7" y="13" width="2" height="2" fill={accent} />
          <rect x="1" y="7" width="2" height="2" fill={accent} />
          <rect x="13" y="7" width="2" height="2" fill={accent} />
        </>
      )}

      {type === 'RESET' && (
        <>
          {/* Circular Electric White Reset Vortex */}
          <rect x="5" y="2" width="6" height="2" fill={accent} />
          <rect x="11" y="3" width="2" height="2" fill={accent} />
          <rect x="12" y="5" width="2" height="6" fill={accent} />
          <rect x="10" y="11" width="2" height="2" fill={accent} />
          <rect x="5" y="12" width="6" height="2" fill={accent} />
          <rect x="3" y="10" width="2" height="2" fill={accent} />
          <rect x="2" y="5" width="2" height="5" fill={accent} />
          {/* Arrowhead */}
          <rect x="2" y="3" width="4" height="2" fill="#00F0FF" />
          <rect x="3" y="2" width="2" height="1" fill="#00F0FF" />
          {/* Center Vortex Core */}
          <rect x="7" y="7" width="2" height="2" fill="#FF2A55" />
          <rect x="6" y="6" width="1" height="1" fill="#00F0FF" />
          <rect x="9" y="9" width="1" height="1" fill="#00F0FF" />
        </>
      )}

      {type === 'POWER_UP' && (
        <>
          {/* Foil Gold Booster Pack */}
          <rect x="3" y="1" width="10" height="2" fill={accent} />
          <rect x="4" y="3" width="8" height="10" fill="#2B1F04" />
          <rect x="3" y="3" width="1" height="10" fill={accent} />
          <rect x="12" y="3" width="1" height="10" fill={accent} />
          <rect x="3" y="13" width="10" height="2" fill={accent} />
          {/* Inner Lightning Star */}
          <rect x="7" y="4" width="2" height="8" fill="#FFF066" />
          <rect x="5" y="7" width="6" height="2" fill="#FFF066" />
          <rect x="7" y="7" width="2" height="2" fill="#FFFFFF" />
        </>
      )}

      {type === 'MEGA_PACK' && (
        <>
          {/* Crowned Wide Foil Mega Booster */}
          <rect x="2" y="1" width="2" height="2" fill="#FFFFFF" />
          <rect x="7" y="1" width="2" height="2" fill="#FFFFFF" />
          <rect x="12" y="1" width="2" height="2" fill="#FFFFFF" />
          <rect x="2" y="3" width="12" height="2" fill={accent} />
          <rect x="2" y="5" width="12" height="8" fill="#3B1D00" />
          <rect x="2" y="5" width="1" height="8" fill={accent} />
          <rect x="13" y="5" width="1" height="8" fill={accent} />
          <rect x="2" y="13" width="12" height="2" fill={accent} />
          {/* Holographic Diamond Core */}
          <rect x="7" y="6" width="2" height="6" fill="#00F0FF" />
          <rect x="5" y="8" width="6" height="2" fill="#D946EF" />
          <rect x="7" y="8" width="2" height="2" fill="#FFFFFF" />
        </>
      )}

      {type === 'SUPPLY_DROP' && (
        <>
          {/* Parachute Canopy */}
          <rect x="4" y="1" width="8" height="2" fill={accent} />
          <rect x="2" y="3" width="12" height="2" fill="#FFF066" />
          <rect x="3" y="5" width="1" height="3" fill="#CBD5E1" />
          <rect x="12" y="5" width="1" height="3" fill="#CBD5E1" />
          <rect x="7" y="5" width="2" height="3" fill="#CBD5E1" />
          {/* Gold Supply Crate */}
          <rect x="4" y="8" width="8" height="6" fill="#2E2004" />
          <rect x="4" y="8" width="8" height="1" fill={accent} />
          <rect x="4" y="13" width="8" height="1" fill={accent} />
          <rect x="4" y="8" width="1" height="6" fill={accent} />
          <rect x="11" y="8" width="1" height="6" fill={accent} />
          <rect x="7" y="9" width="2" height="4" fill="#39FF14" />
          <rect x="6" y="10" width="4" height="2" fill="#39FF14" />
        </>
      )}

      {type === 'POWER_SIPHON' && (
        <>
          {/* Siphon Vortex Beam */}
          <rect x="2" y="2" width="4" height="4" fill="#D946EF" />
          <rect x="3" y="3" width="2" height="2" fill="#FFFFFF" />
          {/* Energy Drain Stream */}
          <rect x="6" y="5" width="2" height="2" fill={accent} />
          <rect x="8" y="7" width="2" height="2" fill="#FF2A55" />
          <rect x="10" y="9" width="2" height="2" fill={accent} />
          {/* Siphon Claw / Receiver */}
          <rect x="10" y="10" width="5" height="4" fill="#2B1F04" />
          <rect x="10" y="10" width="5" height="1" fill={accent} />
          <rect x="10" y="13" width="5" height="1" fill={accent} />
          <rect x="14" y="10" width="1" height="4" fill={accent} />
          <rect x="12" y="11" width="2" height="2" fill="#FFF066" />
        </>
      )}
    </svg>
  );
};
