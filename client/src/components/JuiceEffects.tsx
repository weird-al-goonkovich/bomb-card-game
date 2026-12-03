import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  POWER_UP_METADATA,
  RARITY_COLORS,
  type PowerUpId,
} from '@bomb/shared';
import { PowerUpArtwork } from './PowerUpArtwork';
import { CardMotion } from './CardMotion';
import { sfx } from '../sfx';

export interface PowerUpCalloutEvent {
  uid: number;
  playerId: string;
  powerUpId: PowerUpId;
  label: string;
  exiled?: boolean;
}

/**
 * Bomb crimson vignette + pixel spark burst (pure SVG, zero emojis).
 */
export const BombImpactOverlay: React.FC<{ active: boolean }> = ({
  active,
}) => {
  const sparks = Array.from({ length: 18 }, (_, i) => {
    const angle = (i / 18) * Math.PI * 2;
    const dist = 90 + (i % 3) * 55;
    return {
      id: i,
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist,
      color: i % 3 === 0 ? '#FF2A55' : i % 3 === 1 ? '#FFF066' : '#FF9900',
    };
  });

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 0.9, 0] }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.65 }}
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center"
          style={{
            boxShadow: 'inset 0 0 120px 36px rgba(255, 42, 85, 0.72)',
          }}
        >
          <div className="relative">
            {sparks.map((sp) => (
              <motion.div
                key={sp.id}
                initial={{ x: 0, y: 0, scale: 1.5, opacity: 1 }}
                animate={{ x: sp.x, y: sp.y, scale: 0.2, opacity: 0 }}
                transition={{ duration: 0.55, ease: 'easeOut' }}
                style={{ backgroundColor: sp.color }}
                className="absolute h-3 w-3"
              />
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/**
 * Foil Booster Pack opening modal with tear animation, gold pixel confetti,
 * 3D-tilting holographic Power-Up cards, and permanent-exile replacement selector.
 */
interface BoosterPackModalProps {
  packType: 'POWER_UP' | 'MEGA_PACK' | 'SUPPLY_DROP' | 'CHAOS_CORE';
  options: PowerUpId[];
  currentPowerUps: PowerUpId[];
  needsReplace: boolean;
  onEquip: (powerUpId: PowerUpId, replacePowerUpId?: PowerUpId) => void;
  onSkip: () => void;
}

export const BoosterPackModal: React.FC<BoosterPackModalProps> = ({
  packType,
  options,
  currentPowerUps,
  needsReplace,
  onEquip,
  onSkip,
}) => {
  const [torn, setTorn] = useState(false);
  const [pickedId, setPickedId] = useState<PowerUpId | null>(null);
  const [replaceId, setReplaceId] = useState<PowerUpId | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      sfx.packTearFanfare();
      setTorn(true);
    }, 680);
    return () => clearTimeout(timer);
  }, []);

  const confetti = Array.from({ length: 20 }, (_, i) => ({
    id: i,
    x: ((i % 10) - 4.5) * 44,
    y: -60 - (i % 4) * 35,
    color: i % 3 === 0 ? '#FFD700' : i % 3 === 1 ? '#00F0FF' : '#D946EF',
  }));

  const packTitle =
    packType === 'MEGA_PACK'
      ? 'MEGA BOOSTER PACK (5)'
      : packType === 'SUPPLY_DROP'
      ? 'GLOBAL SUPPLY DROP'
      : packType === 'CHAOS_CORE'
      ? 'CHAOS CORE FREE PACK'
      : 'POWER-UP BOOSTER PACK';

  const canConfirm =
    pickedId !== null && (!needsReplace || replaceId !== null);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
      {!torn ? (
        <motion.div
          initial={{ scale: 0.4, rotate: -10 }}
          animate={{
            scale: [0.4, 1.12, 1.05],
            rotate: [-10, 8, -8, 6, -6, 0],
          }}
          transition={{ duration: 0.65 }}
          className="holo-sheen relative flex h-64 w-48 flex-col items-center justify-center border-4 border-[#FFD700] bg-[#241803] p-4 text-center shadow-[0_0_40px_rgba(255,215,0,0.6)]"
        >
          <div className="font-pixel text-xs text-[#FFD700]">{packTitle}</div>
          <div className="mt-4 font-pixel text-[9px] text-white">
            RIPPING FOIL...
          </div>
        </motion.div>
      ) : (
        <motion.div
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 26 }}
          className="pixel-panel relative max-h-[92vh] w-full max-w-4xl overflow-y-auto border-[#FFD700] p-5"
        >
          {/* Gold Pixel Confetti */}
          <div className="pointer-events-none absolute left-1/2 top-8">
            {confetti.map((c) => (
              <motion.div
                key={c.id}
                initial={{ x: 0, y: 0, opacity: 1 }}
                animate={{ x: c.x, y: c.y + 120, opacity: 0 }}
                transition={{ duration: 0.85, ease: 'easeOut' }}
                style={{ backgroundColor: c.color }}
                className="absolute h-2.5 w-2.5"
              />
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#2B2B3D] pb-3">
            <div>
              <h2 className="font-pixel text-xs text-[#FFD700] sm:text-sm">
                {packTitle}
              </h2>
              <div className="mt-1 font-retro text-lg text-slate-300">
                PICK 1 UNIQUE POWER-UP TO EQUIP (UNCHOSEN RETURN TO BOOSTER PILE)
              </div>
            </div>
            <button
              type="button"
              onClick={onSkip}
              className="pixel-btn bg-[#101016] px-3 py-2 text-[9px] text-slate-300"
            >
              SKIP PACK
            </button>
          </div>

          {/* Fanned Holographic Power-Up Choices */}
          <div className="mt-5 flex flex-wrap justify-center gap-4">
            {options.map((pid, idx) => {
              const meta = POWER_UP_METADATA[pid];
              const rColor = RARITY_COLORS[meta.rarity];
              const isSelected = pickedId === pid;
              return (
                <CardMotion
                  key={pid}
                  index={idx}
                  selected={isSelected}
                  holo
                  onClick={() => {
                    sfx.hoverTick();
                    setPickedId(pid);
                  }}
                >
                  <div
                    className={`flex w-44 cursor-pointer flex-col justify-between bg-[#101018] p-3 text-left ${
                      isSelected
                        ? 'ring-2 ring-white ring-offset-2 ring-offset-[#09090D]'
                        : ''
                    }`}
                    style={{
                      border: `3px solid ${rColor}`,
                      boxShadow: `0 0 18px ${rColor}55, 4px 4px 0 0 #000`,
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="font-pixel text-[7px]"
                        style={{ color: rColor }}
                      >
                        {meta.rarity}
                      </span>
                      {meta.oneUse && (
                        <span className="border border-[#FF2A55] px-1 py-0.5 font-pixel text-[6px] text-[#FF2A55]">
                          1-USE
                        </span>
                      )}
                    </div>

                    <div className="my-3 flex justify-center">
                      <PowerUpArtwork id={pid} size={52} />
                    </div>

                    <div
                      className="font-pixel text-[9px] leading-tight"
                      style={{ color: meta.color }}
                    >
                      {meta.name}
                    </div>

                    <p className="mt-2 font-retro text-base leading-snug text-slate-200">
                      {meta.description}
                    </p>
                  </div>
                </CardMotion>
              );
            })}
          </div>

          {/* Full 3/3 Tray Permanent Exile Replacement Selector */}
          {needsReplace && (
            <div className="mt-5 border-2 border-[#FF2A55] bg-[#260911] p-3.5">
              <div className="font-pixel text-[9px] text-[#FF2A55]">
                TRAY FULL (3/3) - REPLACED POWER-UP WILL BE LOST FOREVER!
              </div>
              <div className="mt-1 font-retro text-lg text-[#FFA8BA]">
                SELECT WHICH EQUIPPED POWER-UP TO PERMANENTLY EXILE:
              </div>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {currentPowerUps.map((cid) => {
                  const cm = POWER_UP_METADATA[cid];
                  const sel = replaceId === cid;
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => setReplaceId(cid)}
                      className={`flex items-center gap-2 border-2 px-3 py-2 text-left ${
                        sel
                          ? 'border-[#FF2A55] bg-[#4A0E1E] ring-2 ring-white'
                          : 'border-[#3A2229] bg-[#140B0F]'
                      }`}
                    >
                      <PowerUpArtwork id={cid} size={28} />
                      <div>
                        <div className="font-pixel text-[8px] text-white">
                          {cm.name}
                        </div>
                        <div className="font-pixel text-[7px] text-[#FF2A55]">
                          {sel ? 'WILL BE EXILED' : 'CLICK TO REPLACE'}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-5 flex justify-end gap-3">
            <button
              type="button"
              onClick={onSkip}
              className="pixel-btn bg-[#101016] px-4 py-2.5 text-[10px] text-slate-300"
            >
              SKIP PACK
            </button>
            <button
              type="button"
              disabled={!canConfirm}
              onClick={() => {
                if (!pickedId) return;
                if (needsReplace && replaceId) {
                  sfx.exileShatter();
                } else {
                  sfx.powerUpPop();
                }
                onEquip(pickedId, replaceId ?? undefined);
              }}
              className="pixel-btn bg-[#241B03] px-5 py-2.5 text-[10px] text-[#FFD700]"
            >
              {needsReplace ? 'EXILE & EQUIP' : 'EQUIP POWER-UP'}
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
};
