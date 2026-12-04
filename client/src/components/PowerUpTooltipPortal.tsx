import React from 'react';
import { createPortal } from 'react-dom';
import {
  POWER_UP_EDITION_METADATA,
  POWER_UP_METADATA,
  RARITY_COLORS,
  type PowerUpEdition,
  type PowerUpId,
} from '@bomb/shared';
import { PowerUpArtwork } from './PowerUpArtwork';

export interface PowerUpHoverTarget {
  powerUpId: PowerUpId;
  edition: PowerUpEdition;
  ownerName: string;
  anchorRect: DOMRect;
  liveStatus?: string;
}

interface PowerUpTooltipPortalProps {
  target: PowerUpHoverTarget | null;
}

const TOOLTIP_W = 420;
const TOOLTIP_H = 310;
const EDGE_PAD = 12;

export const PowerUpTooltipPortal: React.FC<PowerUpTooltipPortalProps> = ({
  target,
}) => {
  if (!target || typeof document === 'undefined') return null;

  const meta = POWER_UP_METADATA[target.powerUpId];
  const edMeta = POWER_UP_EDITION_METADATA[target.edition];
  const rColor = RARITY_COLORS[meta.rarity];
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  const spaceBelow = vh - target.anchorRect.bottom;
  const placeBelow =
    spaceBelow >= TOOLTIP_H + 16 || target.anchorRect.top < TOOLTIP_H + 16;

  let top = placeBelow
    ? target.anchorRect.bottom + 10
    : target.anchorRect.top - TOOLTIP_H - 10;
  let left =
    target.anchorRect.left + target.anchorRect.width / 2 - TOOLTIP_W / 2;

  left = Math.max(EDGE_PAD, Math.min(vw - TOOLTIP_W - EDGE_PAD, left));
  top = Math.max(EDGE_PAD, Math.min(vh - TOOLTIP_H - EDGE_PAD, top));

  const modeTag = meta.isActive
    ? 'ACTIVE'
    : meta.oneUse
    ? '1-USE'
    : 'PASSIVE';

  return createPortal(
    <div
      style={{
        position: 'fixed',
        top,
        left,
        width: TOOLTIP_W,
        zIndex: 9990,
        pointerEvents: 'none',
      }}
      className="pixel-panel border-[#FFD700] bg-[#0B0B14]/98 p-3 shadow-[0_16px_36px_rgba(0,0,0,0.92)]"
    >
      <div className="flex items-start gap-3">
        <div className="shrink-0">
          <PowerUpArtwork
            id={target.powerUpId}
            edition={target.edition}
            scale={2}
          />
        </div>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="font-pixel text-[7px] text-slate-400">
            OWNER: {target.ownerName}
          </div>
          <div
            className="font-pixel text-[10px] leading-snug"
            style={{ color: meta.color }}
          >
            {meta.name}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="border px-1.5 py-0.5 font-pixel text-[7px]"
              style={{ borderColor: rColor, color: rColor }}
            >
              {meta.rarity}
            </span>
            <span className="border border-[#00F0FF] px-1.5 py-0.5 font-pixel text-[7px] text-[#00F0FF]">
              {modeTag}
            </span>
            {target.edition !== 'BASE' && (
              <span
                className="border px-1.5 py-0.5 font-pixel text-[7px]"
                style={{ borderColor: edMeta.color, color: edMeta.color }}
              >
                {edMeta.badge}
              </span>
            )}
          </div>
          {target.liveStatus && (
            <div className="border border-[#39FF14] bg-[#0A2010] px-2 py-0.5 font-pixel text-[7px] text-[#39FF14]">
              {target.liveStatus}
            </div>
          )}
        </div>
      </div>

      <p className="mt-2.5 border-t border-[#232333] pt-2 font-retro text-lg leading-snug text-slate-100">
        {meta.description}
      </p>

      {target.edition !== 'BASE' && (
        <div
          className="mt-2 border-2 bg-[#0E0B1A] px-2.5 py-1.5"
          style={{ borderColor: edMeta.color }}
        >
          <div
            className="font-pixel text-[7px]"
            style={{ color: edMeta.color }}
          >
            EDITION BONUS — {edMeta.badge}
          </div>
          <p className="mt-0.5 font-retro text-base leading-snug text-slate-100">
            {edMeta.description}
          </p>
        </div>
      )}

      <div className="mt-1.5 font-pixel text-[6px] text-slate-400">
        CLICK / TAP FOR 3X INSPECTOR
      </div>
    </div>,
    document.body
  );
};
