import React from 'react';

export type AvatarMood = 'IDLE' | 'ACTIVE' | 'DANGER' | 'ELIMINATED';

interface AvatarArtworkProps {
  seed: number;
  isBot: boolean;
  mood: AvatarMood;
  size?: number;
}

const PALETTES = [
  { rim: '#00F0FF', mid: '#0C4A6E', visor: '#7DD3FC' },
  { rim: '#FF9900', mid: '#78350F', visor: '#FDE047' },
  { rim: '#39FF14', mid: '#14532D', visor: '#BBF7D0' },
  { rim: '#D946EF', mid: '#581C87', visor: '#F5D0FE' },
  { rim: '#FFD700', mid: '#713F12', visor: '#FEF08A' },
  { rim: '#FF2A55', mid: '#881337', visor: '#FDA4AF' },
  { rim: '#38BDF8', mid: '#1E3A8A', visor: '#BAE6FD' },
  { rim: '#F8FAFC', mid: '#334155', visor: '#E2E8F0' },
];

/**
 * Crisp 32x32 shaded 8-bit robot/cyber character portrait (rendered at 64x64 integer scale)
 * with 4 reactive moods: IDLE, ACTIVE, DANGER, ELIMINATED.
 */
export const AvatarArtwork: React.FC<AvatarArtworkProps> = ({
  seed,
  isBot,
  mood,
  size = 48,
}) => {
  const pal = PALETTES[Math.abs(seed) % PALETTES.length];
  const rim = mood === 'ELIMINATED' ? '#475569' : mood === 'DANGER' ? '#FF2A55' : pal.rim;
  const mid = mood === 'ELIMINATED' ? '#1E293B' : pal.mid;
  const visor = mood === 'ELIMINATED' ? '#334155' : mood === 'DANGER' ? '#FF2A55' : pal.visor;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      shapeRendering="crispEdges"
      className={mood === 'ELIMINATED' ? 'opacity-65' : ''}
      aria-label={`Avatar ${mood}`}
    >
      {/* Background Frame */}
      <rect x="1" y="1" width="30" height="30" fill="#0B0B12" />
      <rect x="2" y="2" width="28" height="28" fill="#131320" />
      <rect x="1" y="1" width="30" height="1" fill={rim} />
      <rect x="1" y="30" width="30" height="1" fill={rim} />
      <rect x="1" y="1" width="1" height="30" fill={rim} />
      <rect x="30" y="1" width="1" height="30" fill={rim} />

      {/* Bot Antenna or Human Helmet Crest */}
      {isBot ? (
        <>
          <rect x="15" y="3" width="2" height="4" fill="#94A3B8" />
          <rect x="14" y="2" width="4" height="2" fill={mood === 'ACTIVE' ? '#39FF14' : rim} />
        </>
      ) : (
        <>
          <rect x="11" y="4" width="10" height="3" fill={rim} />
          <rect x="13" y="3" width="6" height="2" fill="#FFFFFF" />
        </>
      )}

      {/* Helmet / Chassis */}
      <rect x="7" y="7" width="18" height="18" fill={mid} />
      <rect x="8" y="8" width="16" height="16" fill="#1E293B" />
      <rect x="7" y="7" width="18" height="2" fill={rim} />
      <rect x="6" y="12" width="2" height="7" fill={rim} />
      <rect x="24" y="12" width="2" height="7" fill={rim} />

      {/* Shoulders */}
      <rect x="5" y="25" width="22" height="5" fill={mid} />
      <rect x="7" y="25" width="18" height="2" fill={rim} />

      {/* Visor Window */}
      <rect x="9" y="11" width="14" height="8" fill="#09090D" />
      <rect x="10" y="12" width="12" height="6" fill={mood === 'ACTIVE' ? '#0C2D3A' : '#10101A'} />

      {/* Reactive Eyes / Expression */}
      {mood === 'ELIMINATED' ? (
        <>
          {/* X-Eyes + Cracked Visor */}
          <rect x="11" y="13" width="1" height="1" fill="#FF2A55" />
          <rect x="13" y="13" width="1" height="1" fill="#FF2A55" />
          <rect x="12" y="14" width="1" height="1" fill="#FF2A55" />
          <rect x="11" y="15" width="1" height="1" fill="#FF2A55" />
          <rect x="13" y="15" width="1" height="1" fill="#FF2A55" />

          <rect x="18" y="13" width="1" height="1" fill="#FF2A55" />
          <rect x="20" y="13" width="1" height="1" fill="#FF2A55" />
          <rect x="19" y="14" width="1" height="1" fill="#FF2A55" />
          <rect x="18" y="15" width="1" height="1" fill="#FF2A55" />
          <rect x="20" y="15" width="1" height="1" fill="#FF2A55" />

          <rect x="15" y="11" width="1" height="4" fill="#64748B" />
          <rect x="16" y="15" width="1" height="3" fill="#64748B" />
        </>
      ) : mood === 'DANGER' ? (
        <>
          {/* Alarmed Wide Eyes + Sweat Drop */}
          <rect x="11" y="13" width="3" height="4" fill="#FFFFFF" />
          <rect x="12" y="14" width="1" height="2" fill="#FF2A55" />
          <rect x="18" y="13" width="3" height="4" fill="#FFFFFF" />
          <rect x="19" y="14" width="1" height="2" fill="#FF2A55" />
          {/* Sweat Drop */}
          <rect x="26" y="8" width="2" height="3" fill="#00F0FF" />
          <rect x="26" y="11" width="2" height="1" fill="#FFFFFF" />
          {/* Open Shocked Mouth */}
          <rect x="13" y="21" width="6" height="3" fill="#FF2A55" />
          <rect x="14" y="22" width="4" height="1" fill="#09090D" />
        </>
      ) : mood === 'ACTIVE' ? (
        <>
          {/* Glowing Neon Active Visor */}
          <rect x="10" y="13" width="5" height="3" fill={visor} />
          <rect x="17" y="13" width="5" height="3" fill={visor} />
          <rect x="11" y="13" width="2" height="1" fill="#FFFFFF" />
          <rect x="18" y="13" width="2" height="1" fill="#FFFFFF" />
          <rect x="12" y="21" width="8" height="2" fill="#39FF14" />
        </>
      ) : (
        <>
          {/* Calm IDLE LED Eyes */}
          <rect x="11" y="14" width="3" height="2" fill={visor} />
          <rect x="18" y="14" width="3" height="2" fill={visor} />
          <rect x="13" y="21" width="6" height="1" fill={rim} />
        </>
      )}
    </svg>
  );
};
