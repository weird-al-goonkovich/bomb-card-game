import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  POWER_UP_METADATA,
  RARITY_COLORS,
  type PowerUpId,
} from '@bomb/shared';
import { PowerUpArtwork } from './PowerUpArtwork';
import { SpriteImage } from './CardArtwork';
import { CardMotion } from './CardMotion';
import { audioEngine } from '../audio/AudioEngine';

export interface PowerUpCalloutEvent {
  uid: number;
  playerId: string;
  powerUpId: PowerUpId;
  label: string;
  exiled?: boolean;
}

export const BombImpactOverlay: React.FC<{ active: boolean }> = ({
  active,
}) => {
  const sparks = Array.from({ length: 20 }, (_, i) => {
    const angle = (i / 20) * Math.PI * 2;
    const dist = 95 + (i % 3) * 58;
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
          animate={{ opacity: [0, 0.92, 0] }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.65 }}
          className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center"
          style={{
            boxShadow: 'inset 0 0 130px 40px rgba(255, 42, 85, 0.76)',
          }}
        >
          <div className="relative">
            {sparks.map((sp) => (
              <motion.div
                key={sp.id}
                initial={{ x: 0, y: 0, scale: 1.6, opacity: 1 }}
                animate={{ x: sp.x, y: sp.y, scale: 0.2, opacity: 0 }}
                transition={{ duration: 0.58, ease: 'easeOut' }}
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
      audioEngine.packTearFanfare();
      setTorn(true);
    }, 780);
    return () => clearTimeout(timer);
  }, []);

  const prefix =
    packType === 'MEGA_PACK'
      ? 'PACK_MEGA'
      : packType === 'SUPPLY_DROP'
      ? 'PACK_SUPPLY'
      : 'PACK_STANDARD';

  const confetti = Array.from({ length: 24 }, (_, i) => ({
    id: i,
    x: ((i % 12) - 5.5) * 42,
    y: -65 - (i % 4) * 35,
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
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/85 p-4">
      {!torn ? (
        <div className="relative flex flex-col items-center">
          {/* Separate top tear-strip & bottom pouch rip animation */}
          <motion.div
            initial={{ y: 0, rotate: 0, opacity: 1 }}
            animate={{
              x: [0, -6, 6, -4, 4, 26],
              y: [0, 0, 0, 0, -4, -36],
              rotate: [0, -4, 4, -3, 3, 18],
              opacity: [1, 1, 1, 1, 1, 0],
            }}
            transition={{ duration: 0.76 }}
            className="absolute inset-0 z-20"
          >
            <SpriteImage
              name={`${prefix}_TOP`}
              alt="Booster Top Strip"
              width={142}
              height={190}
            />
          </motion.div>
          <motion.div
            initial={{ scale: 0.6 }}
            animate={{ scale: [0.6, 1.15, 1.08] }}
            transition={{ duration: 0.7 }}
            className="sheen-polychrome relative overflow-hidden"
          >
            <SpriteImage
              name={`${prefix}_BOTTOM`}
              alt="Booster Pouch"
              width={142}
              height={190}
            />
          </motion.div>
          <div className="mt-4 font-pixel text-[10px] text-[#FFD700]">
            RIPPING {packTitle}...
          </div>
        </div>
      ) : (
        <motion.div
          initial={{ scale: 0.86, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 420, damping: 26 }}
          className="pixel-panel relative max-h-[92vh] w-full max-w-5xl overflow-y-auto border-[#FFD700] p-5"
        >
          <div className="pointer-events-none absolute left-1/2 top-8">
            {confetti.map((c) => (
              <motion.div
                key={c.id}
                initial={{ x: 0, y: 0, opacity: 1 }}
                animate={{ x: c.x, y: c.y + 130, opacity: 0 }}
                transition={{ duration: 0.9, ease: 'easeOut' }}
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

          {/* Crisp 2x (142x190) Holographic/Polychrome Power-Up Choices */}
          <div className="mt-5 flex flex-wrap justify-center gap-4">
            {options.map((pid, idx) => {
              const meta = POWER_UP_METADATA[pid];
              const rColor = RARITY_COLORS[meta.rarity];
              const isSelected = pickedId === pid;
              const sheenTier =
                meta.rarity === 'RARE'
                  ? 'POLYCHROME'
                  : meta.rarity === 'UNCOMMON'
                  ? 'HOLO'
                  : 'GLOSS';

              return (
                <div key={pid} className="flex w-44 flex-col items-center gap-2">
                  <CardMotion
                    index={idx}
                    selected={isSelected}
                    sheenTier={sheenTier}
                    onClick={() => {
                      audioEngine.hoverTick();
                      setPickedId(pid);
                    }}
                  >
                    <div
                      className={`cursor-pointer ${
                        isSelected
                          ? 'ring-2 ring-white ring-offset-2 ring-offset-[#09090D]'
                          : ''
                      }`}
                    >
                      <PowerUpArtwork id={pid} scale={2} />
                    </div>
                  </CardMotion>
                  <div className="w-full border border-[#2B2B3D] bg-[#0D0D14] p-2 text-left">
                    <div className="flex items-center justify-between">
                      <span
                        className="truncate font-pixel text-[8px]"
                        style={{ color: meta.color }}
                      >
                        {meta.name}
                      </span>
                      <span
                        className="font-pixel text-[6px]"
                        style={{ color: rColor }}
                      >
                        {meta.rarity}
                      </span>
                    </div>
                    <p className="mt-1 font-retro text-sm leading-snug text-slate-200">
                      {meta.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>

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
                      <PowerUpArtwork id={cid} size={46} />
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
                  audioEngine.exileShatter();
                } else {
                  audioEngine.powerUpPop();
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
