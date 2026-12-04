import React from 'react';
import { motion } from 'framer-motion';
import {
  POWER_UP_METADATA,
  RARITY_COLORS,
  type PowerUpId,
} from '@bomb/shared';
import { PowerUpArtwork } from './PowerUpArtwork';
import { CardMotion } from './CardMotion';

export interface PowerUpInspectTarget {
  powerUpId: PowerUpId;
  ownerName: string;
  liveStatus?: string;
}

interface PowerUpInspectorModalProps {
  target: PowerUpInspectTarget;
  onClose: () => void;
}

export const PowerUpInspectorModal: React.FC<PowerUpInspectorModalProps> = ({
  target,
  onClose,
}) => {
  const meta = POWER_UP_METADATA[target.powerUpId];
  const rColor = RARITY_COLORS[meta.rarity];
  const sheenTier =
    meta.rarity === 'RARE'
      ? 'POLYCHROME'
      : meta.rarity === 'UNCOMMON'
      ? 'HOLO'
      : 'GLOSS';
  const modeTag = meta.isActive
    ? 'ACTIVE ABILITY'
    : meta.oneUse
    ? '1-USE (EXILES ON TRIGGER)'
    : 'PASSIVE';

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/85 p-4"
    >
      <motion.div
        onClick={(e) => e.stopPropagation()}
        initial={{ scale: 0.88, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 26 }}
        className="pixel-panel w-full max-w-md border-[#FFD700] bg-[#0B0B14] p-5"
      >
        <div className="flex items-center justify-between border-b-2 border-[#2B2B3D] pb-3">
          <div>
            <div className="font-pixel text-[8px] text-slate-400">
              EQUIPPED BY {target.ownerName}
            </div>
            <h3
              className="mt-1 font-pixel text-xs"
              style={{ color: meta.color }}
            >
              {meta.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn bg-[#101016] px-2.5 py-1.5 text-[9px] text-[#FF2A55]"
          >
            CLOSE
          </button>
        </div>

        {/* Crisp 3x (213x285) Showcase Sprite */}
        <div className="my-5 flex justify-center">
          <CardMotion holo sheenTier={sheenTier}>
            <PowerUpArtwork id={target.powerUpId} scale={3} />
          </CardMotion>
        </div>

        <div className="space-y-2.5 border-2 border-[#2B2B3D] bg-[#0D0D16] p-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="border px-2 py-0.5 font-pixel text-[8px]"
              style={{ borderColor: rColor, color: rColor }}
            >
              {meta.rarity}
            </span>
            <span className="border border-[#00F0FF] px-2 py-0.5 font-pixel text-[8px] text-[#00F0FF]">
              {modeTag}
            </span>
          </div>

          {target.liveStatus && (
            <div className="border border-[#39FF14] bg-[#0A2010] px-2.5 py-1 font-pixel text-[8px] text-[#39FF14]">
              STATUS: {target.liveStatus}
            </div>
          )}

          <p className="font-retro text-xl leading-snug text-slate-100">
            {meta.description}
          </p>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn bg-[#241B03] px-5 py-2.5 text-[10px] text-[#FFD700]"
          >
            CLOSE
          </button>
        </div>
      </motion.div>
    </div>
  );
};
