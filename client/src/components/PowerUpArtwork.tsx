import React from 'react';
import { POWER_UP_METADATA, type PowerUpId } from '@bomb/shared';

interface PowerUpArtworkProps {
  id: PowerUpId;
  size?: number;
  className?: string;
}

/**
 * Custom 16x16 crispEdges pixel-art SVG illustrations for all 24 unique BOMB! Power-Ups.
 * Strictly zero Unicode emojis.
 */
export const PowerUpArtwork: React.FC<PowerUpArtworkProps> = ({
  id,
  size = 40,
  className = '',
}) => {
  const accent = POWER_UP_METADATA[id].color;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={className}
      aria-label={POWER_UP_METADATA[id].name}
    >
      {id === 'BLAST_VEST' && (
        <>
          <rect x="3" y="2" width="3" height="3" fill={accent} />
          <rect x="10" y="2" width="3" height="3" fill={accent} />
          <rect x="3" y="5" width="10" height="9" fill="#334155" />
          <rect x="4" y="6" width="8" height="7" fill={accent} />
          <rect x="6" y="7" width="4" height="5" fill="#1E293B" />
          <rect x="7" y="8" width="2" height="3" fill="#FFF066" />
        </>
      )}

      {id === 'BOMB_RADAR' && (
        <>
          <rect x="5" y="2" width="6" height="1" fill={accent} />
          <rect x="3" y="3" width="2" height="2" fill={accent} />
          <rect x="11" y="3" width="2" height="2" fill={accent} />
          <rect x="2" y="5" width="1" height="6" fill={accent} />
          <rect x="13" y="5" width="1" height="6" fill={accent} />
          <rect x="3" y="11" width="2" height="2" fill={accent} />
          <rect x="11" y="11" width="2" height="2" fill={accent} />
          <rect x="5" y="13" width="6" height="1" fill={accent} />
          <rect x="3" y="5" width="10" height="6" fill="#1F0810" />
          <rect x="7" y="4" width="2" height="8" fill="#4C1022" />
          <rect x="4" y="7" width="8" height="2" fill="#4C1022" />
          <rect x="8" y="6" width="3" height="2" fill="#FFF066" />
          <rect x="10" y="5" width="2" height="2" fill="#FF2A55" />
        </>
      )}

      {id === 'KEVLAR_POCKET' && (
        <>
          <rect x="3" y="3" width="10" height="10" fill="#0F2A36" />
          <rect x="3" y="3" width="10" height="2" fill={accent} />
          <rect x="3" y="3" width="1" height="10" fill={accent} />
          <rect x="12" y="3" width="1" height="10" fill={accent} />
          <rect x="4" y="12" width="8" height="2" fill={accent} />
          <rect x="6" y="7" width="4" height="4" fill="#FFFFFF" />
          <rect x="7" y="8" width="2" height="2" fill={accent} />
        </>
      )}

      {id === 'AUTO_DEFLECTOR' && (
        <>
          <rect x="2" y="7" width="4" height="2" fill="#FF9900" />
          <rect x="7" y="2" width="2" height="12" fill={accent} />
          <rect x="8" y="3" width="1" height="10" fill="#FFFFFF" />
          <rect x="10" y="5" width="3" height="2" fill="#39FF14" />
          <rect x="12" y="4" width="2" height="4" fill="#39FF14" />
        </>
      )}

      {id === 'CARD_SHARK' && (
        <>
          <rect x="7" y="2" width="2" height="2" fill={accent} />
          <rect x="6" y="4" width="4" height="3" fill={accent} />
          <rect x="4" y="7" width="8" height="4" fill={accent} />
          <rect x="2" y="11" width="12" height="2" fill="#00F0FF" />
          <rect x="9" y="6" width="2" height="2" fill="#FFFFFF" />
          <rect x="10" y="6" width="1" height="1" fill="#09090D" />
        </>
      )}

      {id === 'SCAVENGER' && (
        <>
          <rect x="3" y="3" width="5" height="6" fill="#14532D" />
          <rect x="3" y="3" width="5" height="1" fill={accent} />
          <rect x="8" y="5" width="5" height="7" fill="#0B2E07" />
          <rect x="8" y="5" width="5" height="1" fill="#FFFFFF" />
          <rect x="6" y="9" width="4" height="4" fill={accent} />
          <rect x="7" y="10" width="2" height="2" fill="#FFFFFF" />
        </>
      )}

      {id === 'RESET_ANCHOR' && (
        <>
          <rect x="6" y="2" width="4" height="2" fill={accent} />
          <rect x="7" y="4" width="2" height="8" fill={accent} />
          <rect x="4" y="5" width="8" height="2" fill="#00F0FF" />
          <rect x="3" y="10" width="2" height="3" fill={accent} />
          <rect x="11" y="10" width="2" height="3" fill={accent} />
          <rect x="5" y="12" width="6" height="2" fill={accent} />
        </>
      )}

      {id === 'SAFE_HANDS' && (
        <>
          <rect x="3" y="6" width="4" height="6" fill={accent} />
          <rect x="9" y="6" width="4" height="6" fill={accent} />
          <rect x="5" y="11" width="6" height="2" fill={accent} />
          <rect x="6" y="4" width="4" height="4" fill="#FF2A55" />
          <rect x="7" y="2" width="2" height="2" fill="#FFF066" />
        </>
      )}

      {id === 'CHAIN_REACTION' && (
        <>
          <rect x="2" y="5" width="4" height="6" fill={accent} />
          <rect x="3" y="6" width="2" height="4" fill="#09090D" />
          <rect x="6" y="7" width="4" height="2" fill="#FFF066" />
          <rect x="10" y="5" width="4" height="6" fill={accent} />
          <rect x="11" y="6" width="2" height="4" fill="#09090D" />
        </>
      )}

      {id === 'UNBREAKABLE_PRISM' && (
        <>
          <rect x="7" y="1" width="2" height="2" fill="#FFFFFF" />
          <rect x="5" y="3" width="6" height="2" fill={accent} />
          <rect x="3" y="5" width="10" height="5" fill={accent} />
          <rect x="5" y="10" width="6" height="2" fill={accent} />
          <rect x="7" y="12" width="2" height="2" fill="#FFFFFF" />
          <rect x="6" y="5" width="4" height="4" fill="#FFFFFF" />
          <rect x="7" y="6" width="2" height="2" fill="#D946EF" />
        </>
      )}

      {id === 'HOT_POTATO' && (
        <>
          <rect x="6" y="1" width="2" height="2" fill="#FF2A55" />
          <rect x="9" y="2" width="2" height="2" fill="#FFF066" />
          <rect x="4" y="4" width="8" height="2" fill={accent} />
          <rect x="3" y="6" width="10" height="5" fill={accent} />
          <rect x="4" y="11" width="8" height="2" fill="#B45309" />
          <rect x="5" y="7" width="2" height="2" fill="#FFF066" />
          <rect x="9" y="8" width="2" height="2" fill="#FF2A55" />
        </>
      )}

      {id === 'REVERSE_ENGINE' && (
        <>
          <rect x="4" y="3" width="8" height="10" fill="#2E1065" />
          <rect x="3" y="5" width="10" height="6" fill={accent} />
          <rect x="6" y="2" width="4" height="2" fill="#FFFFFF" />
          <rect x="6" y="12" width="4" height="2" fill="#FFFFFF" />
          <rect x="6" y="6" width="4" height="4" fill="#09090D" />
          <rect x="7" y="7" width="2" height="2" fill="#00F0FF" />
        </>
      )}

      {id === 'OVERCLOCK' && (
        <>
          <rect x="4" y="2" width="8" height="2" fill={accent} />
          <rect x="2" y="4" width="2" height="8" fill={accent} />
          <rect x="12" y="4" width="2" height="8" fill={accent} />
          <rect x="4" y="12" width="8" height="2" fill={accent} />
          <rect x="4" y="4" width="8" height="8" fill="#1F1603" />
          <rect x="7" y="5" width="2" height="4" fill="#FF2A55" />
          <rect x="7" y="8" width="4" height="2" fill="#FFFFFF" />
        </>
      )}

      {id === 'MIMIC' && (
        <>
          <rect x="2" y="3" width="6" height="10" fill="#00F0FF" />
          <rect x="3" y="4" width="4" height="8" fill="#09090D" />
          <rect x="8" y="3" width="6" height="10" fill={accent} />
          <rect x="9" y="4" width="4" height="8" fill="#2B1F04" />
          <rect x="6" y="7" width="4" height="2" fill="#FFFFFF" />
          <rect x="4" y="6" width="2" height="2" fill="#00F0FF" />
          <rect x="10" y="6" width="2" height="2" fill={accent} />
        </>
      )}

      {id === 'GLASS_CANNON' && (
        <>
          <rect x="2" y="6" width="9" height="4" fill="#B8FBFF" />
          <rect x="3" y="7" width="7" height="2" fill={accent} />
          <rect x="11" y="5" width="3" height="6" fill="#FF2A55" />
          <rect x="13" y="6" width="2" height="4" fill="#FFF066" />
          <rect x="4" y="10" width="3" height="3" fill="#CBD5E1" />
        </>
      )}

      {id === 'BOMB_MAGNET' && (
        <>
          <rect x="3" y="2" width="3" height="9" fill={accent} />
          <rect x="10" y="2" width="3" height="9" fill={accent} />
          <rect x="3" y="10" width="10" height="3" fill={accent} />
          <rect x="3" y="2" width="3" height="2" fill="#FFFFFF" />
          <rect x="10" y="2" width="3" height="2" fill="#FFFFFF" />
          <rect x="7" y="4" width="2" height="2" fill="#FFF066" />
        </>
      )}

      {id === 'POCKET_SAND' && (
        <>
          <rect x="3" y="10" width="10" height="3" fill={accent} />
          <rect x="5" y="8" width="6" height="2" fill="#FDE047" />
          <rect x="3" y="5" width="2" height="2" fill="#FDE047" />
          <rect x="7" y="4" width="2" height="2" fill={accent} />
          <rect x="11" y="5" width="2" height="2" fill="#FFFFFF" />
          <rect x="9" y="2" width="2" height="2" fill="#FDE047" />
        </>
      )}

      {id === 'SECOND_WIND' && (
        <>
          <rect x="2" y="4" width="9" height="2" fill={accent} />
          <rect x="10" y="3" width="3" height="2" fill="#FFFFFF" />
          <rect x="4" y="8" width="10" height="2" fill={accent} />
          <rect x="2" y="12" width="8" height="2" fill="#00F0FF" />
          <rect x="9" y="11" width="3" height="2" fill="#FFFFFF" />
        </>
      )}

      {id === 'TAX_COLLECTOR' && (
        <>
          <rect x="5" y="2" width="6" height="2" fill={accent} />
          <rect x="3" y="4" width="10" height="8" fill={accent} />
          <rect x="5" y="12" width="6" height="2" fill={accent} />
          <rect x="5" y="5" width="6" height="6" fill="#2B1F04" />
          <rect x="7" y="4" width="2" height="8" fill="#FFF066" />
          <rect x="6" y="6" width="4" height="1" fill="#FFF066" />
          <rect x="6" y="9" width="4" height="1" fill="#FFF066" />
        </>
      )}

      {id === 'SILENCER' && (
        <>
          <rect x="2" y="6" width="12" height="4" fill="#1E293B" />
          <rect x="2" y="6" width="12" height="1" fill={accent} />
          <rect x="2" y="9" width="12" height="1" fill={accent} />
          <rect x="5" y="7" width="1" height="2" fill="#FFFFFF" />
          <rect x="8" y="7" width="1" height="2" fill="#FFFFFF" />
          <rect x="11" y="7" width="1" height="2" fill="#FFFFFF" />
          <rect x="6" y="3" width="4" height="2" fill="#FF2A55" />
        </>
      )}

      {id === 'PHANTOM_SHROUD' && (
        <>
          <rect x="5" y="2" width="6" height="2" fill={accent} />
          <rect x="3" y="4" width="10" height="8" fill="#3B0764" />
          <rect x="3" y="4" width="1" height="9" fill={accent} />
          <rect x="12" y="4" width="1" height="9" fill={accent} />
          <rect x="5" y="6" width="2" height="2" fill="#FFFFFF" />
          <rect x="9" y="6" width="2" height="2" fill="#FFFFFF" />
          <rect x="4" y="12" width="2" height="2" fill={accent} />
          <rect x="7" y="12" width="2" height="2" fill={accent} />
          <rect x="10" y="12" width="2" height="2" fill={accent} />
        </>
      )}

      {id === 'VAMPIRE_DECK' && (
        <>
          <rect x="3" y="2" width="10" height="11" fill="#1F0810" />
          <rect x="3" y="2" width="10" height="1" fill={accent} />
          <rect x="3" y="12" width="10" height="1" fill={accent} />
          {/* Fangs */}
          <rect x="5" y="5" width="2" height="4" fill="#FFFFFF" />
          <rect x="9" y="5" width="2" height="4" fill="#FFFFFF" />
          <rect x="6" y="9" width="1" height="2" fill={accent} />
          <rect x="9" y="9" width="1" height="2" fill={accent} />
        </>
      )}

      {id === 'BYPASS_CHIP' && (
        <>
          <rect x="4" y="4" width="8" height="8" fill="#0B2D3A" />
          <rect x="4" y="4" width="8" height="1" fill={accent} />
          <rect x="4" y="11" width="8" height="1" fill={accent} />
          <rect x="4" y="4" width="1" height="8" fill={accent} />
          <rect x="11" y="4" width="1" height="8" fill={accent} />
          {/* Pins */}
          <rect x="6" y="2" width="1" height="2" fill="#FFD700" />
          <rect x="9" y="2" width="1" height="2" fill="#FFD700" />
          <rect x="6" y="12" width="1" height="2" fill="#FFD700" />
          <rect x="9" y="12" width="1" height="2" fill="#FFD700" />
          <rect x="2" y="6" width="2" height="1" fill="#FFD700" />
          <rect x="2" y="9" width="2" height="1" fill="#FFD700" />
          <rect x="12" y="6" width="2" height="1" fill="#FFD700" />
          <rect x="12" y="9" width="2" height="1" fill="#FFD700" />
          <rect x="7" y="7" width="2" height="2" fill="#39FF14" />
        </>
      )}

      {id === 'CHAOS_CORE' && (
        <>
          <rect x="6" y="1" width="4" height="2" fill={accent} />
          <rect x="6" y="13" width="4" height="2" fill={accent} />
          <rect x="1" y="6" width="2" height="4" fill={accent} />
          <rect x="13" y="6" width="2" height="4" fill={accent} />
          <rect x="4" y="4" width="8" height="8" fill="#3B1D00" />
          <rect x="5" y="5" width="6" height="6" fill="#D946EF" />
          <rect x="6" y="6" width="4" height="4" fill={accent} />
          <rect x="7" y="7" width="2" height="2" fill="#FFFFFF" />
        </>
      )}
    </svg>
  );
};
