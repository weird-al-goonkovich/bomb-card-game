import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  POWER_UP_EDITION_METADATA,
  POWER_UP_METADATA,
  RARITY_COLORS,
  type PowerUpId,
  type PowerUpInstance,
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
  options: PowerUpInstance[];
  currentPowerUps: PowerUpInstance[];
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
  const [hoveredId, setHoveredId] = useState<PowerUpId | null>(null);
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

  const selectedInst = pickedId
    ? options.find((o) => o.id === pickedId) ?? null
    : null;
  const effectiveNeedsReplace =
    needsReplace && selectedInst?.edition !== 'NEGATIVE';

  const canConfirm =
    pickedId !== null && (!effectiveNeedsReplace || replaceId !== null);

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

          {/* Crisp 2x (142x190) Dramatic Elevation Power-Up Fan */}
          <div className="overflow-visible pb-10 pt-24">
            <div className="flex flex-wrap items-end justify-center gap-5 overflow-visible sm:gap-6">
              {options.map((inst, idx) => {
                const pid = inst.id;
                const meta = POWER_UP_METADATA[pid];
                const edMeta = POWER_UP_EDITION_METADATA[inst.edition];
                const rColor = RARITY_COLORS[meta.rarity];
                const isSelected = pickedId === pid;
                const isHovered = hoveredId === pid;
                const hasSelection = pickedId !== null;
                const sheenTier =
                  meta.rarity === 'RARE'
                    ? 'POLYCHROME'
                    : meta.rarity === 'UNCOMMON'
                    ? 'HOLO'
                    : 'GLOSS';

                const targetY = isSelected
                  ? -52
                  : hasSelection
                  ? 10
                  : isHovered
                  ? -22
                  : 0;
                const targetScale = isSelected
                  ? 1.22
                  : hasSelection
                  ? 0.92
                  : isHovered
                  ? 1.08
                  : 1.0;

                return (
                  <motion.div
                    key={pid}
                    onMouseEnter={() => setHoveredId(pid)}
                    onMouseLeave={() =>
                      setHoveredId((cur) => (cur === pid ? null : cur))
                    }
                    onClick={() => {
                      if (inst.edition !== 'BASE') {
                        audioEngine.playEditionSfx(inst.edition);
                      } else {
                        audioEngine.powerUpSelectChime();
                      }
                      setPickedId(pid);
                    }}
                    animate={{
                      y: targetY,
                      scale: targetScale,
                      opacity: hasSelection && !isSelected ? 0.45 : 1,
                    }}
                    transition={{
                      type: 'spring',
                      stiffness: 380,
                      damping: 24,
                    }}
                    style={{
                      zIndex: isSelected ? 50 : isHovered ? 30 : idx + 1,
                      filter:
                        hasSelection && !isSelected
                          ? 'brightness(0.65)'
                          : isSelected
                          ? 'drop-shadow(0 32px 40px rgba(0,0,0,0.85))'
                          : undefined,
                    }}
                    className="relative flex cursor-pointer flex-col items-center overflow-visible"
                  >
                    {/* Bold Bouncing 8-Bit Pixel Selected Indicator Above Card */}
                    {isSelected && (
                      <motion.div
                        initial={{ y: 8, opacity: 0 }}
                        animate={{ y: [0, -7, 0], opacity: 1 }}
                        transition={{
                          y: { repeat: Infinity, duration: 0.9, ease: 'easeInOut' },
                          opacity: { duration: 0.15 },
                        }}
                        className="pointer-events-none absolute -top-14 left-1/2 z-50 flex -translate-x-1/2 flex-col items-center whitespace-nowrap"
                      >
                        <div className="border-2 border-[#FFD700] bg-[#09090D] px-2.5 py-1 font-pixel text-[8px] text-[#FFD700] shadow-[0_0_16px_rgba(255,215,0,0.75)]">
                          &gt;&gt;&gt; SELECTED &lt;&lt;&lt;
                        </div>
                        <svg
                          width="16"
                          height="10"
                          viewBox="0 0 16 10"
                          className="mt-0.5"
                          style={{ imageRendering: 'pixelated' }}
                        >
                          <polygon points="0,0 16,0 8,10" fill="#FFD700" />
                          <polygon points="3,1 13,1 8,7" fill="#FFF066" />
                        </svg>
                      </motion.div>
                    )}

                    <CardMotion
                      index={idx}
                      selected={isSelected}
                      sheenTier={sheenTier}
                    >
                      <div
                        className={`transition-shadow duration-150 ${
                          isSelected
                            ? 'animate-pulse border-[3px] border-[#FFD700] shadow-[0_0_32px_rgba(255,215,0,0.85)]'
                            : isHovered
                            ? 'border-2 border-[#00F0FF] shadow-[0_0_20px_rgba(0,240,255,0.65)]'
                            : 'border-2 border-transparent'
                        }`}
                      >
                        <PowerUpArtwork id={pid} edition={inst.edition} scale={2} />
                      </div>
                    </CardMotion>

                    <div className="mt-2 flex flex-col items-center text-center">
                      <span
                        className="max-w-[144px] truncate font-pixel text-[8px]"
                        style={{ color: isSelected ? '#FFD700' : meta.color }}
                      >
                        {meta.name}
                      </span>
                      <span
                        className="mt-0.5 font-pixel text-[6px]"
                        style={{ color: rColor }}
                      >
                        {meta.rarity}
                        {meta.oneUse ? ' | 1-USE' : ''}
                      </span>
                      {inst.edition !== 'BASE' && (
                        <span
                          className="mt-0.5 border px-1 py-0.5 font-pixel text-[6px]"
                          style={{
                            borderColor: edMeta.color,
                            color: edMeta.color,
                          }}
                        >
                          {edMeta.badge}
                        </span>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>

          {/* Pixel-Framed Detail Bar for Selected Power-Up */}
          <div className="border-2 border-[#FFD700]/70 bg-[#0D0D14] p-4">
            {selectedInst ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="font-pixel text-xs"
                    style={{ color: POWER_UP_METADATA[selectedInst.id].color }}
                  >
                    {POWER_UP_METADATA[selectedInst.id].name}
                  </span>
                  <span
                    className="border px-1.5 py-0.5 font-pixel text-[7px]"
                    style={{
                      borderColor:
                        RARITY_COLORS[POWER_UP_METADATA[selectedInst.id].rarity],
                      color:
                        RARITY_COLORS[POWER_UP_METADATA[selectedInst.id].rarity],
                    }}
                  >
                    {POWER_UP_METADATA[selectedInst.id].rarity}
                    {POWER_UP_METADATA[selectedInst.id].oneUse ? ' | 1-USE' : ''}
                  </span>
                  {selectedInst.edition !== 'BASE' && (
                    <span
                      className="border px-1.5 py-0.5 font-pixel text-[7px]"
                      style={{
                        borderColor:
                          POWER_UP_EDITION_METADATA[selectedInst.edition].color,
                        color:
                          POWER_UP_EDITION_METADATA[selectedInst.edition].color,
                      }}
                    >
                      {POWER_UP_EDITION_METADATA[selectedInst.edition].badge}
                    </span>
                  )}
                </div>
                <p className="font-retro text-lg leading-snug text-slate-100">
                  {POWER_UP_METADATA[selectedInst.id].description}
                </p>
                {selectedInst.edition !== 'BASE' && (
                  <div
                    className="border-2 bg-[#0E0B1A] px-3 py-1.5"
                    style={{
                      borderColor:
                        POWER_UP_EDITION_METADATA[selectedInst.edition].color,
                    }}
                  >
                    <span
                      className="font-pixel text-[7px]"
                      style={{
                        color:
                          POWER_UP_EDITION_METADATA[selectedInst.edition].color,
                      }}
                    >
                      EDITION BONUS:{' '}
                    </span>
                    <span className="font-retro text-lg text-slate-100">
                      {POWER_UP_EDITION_METADATA[selectedInst.edition].description}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-1 text-center font-pixel text-[9px] text-slate-400">
                CLICK OR TAP ANY POWER-UP CARD ABOVE TO INSPECT &amp; SELECT
              </div>
            )}
          </div>

          {effectiveNeedsReplace && (
            <div className="mt-4 border-2 border-[#FF2A55] bg-[#260911] p-3.5">
              <div className="font-pixel text-[9px] text-[#FF2A55]">
                SELECT SLOT TO PERMANENTLY REPLACE (REPLACED POWER-UP IS EXILED FOREVER!)
              </div>
              <div className="mt-3 flex flex-wrap gap-2.5">
                {currentPowerUps.map((cInst) => {
                  const cm = POWER_UP_METADATA[cInst.id];
                  const sel = replaceId === cInst.id;
                  return (
                    <button
                      key={cInst.id}
                      type="button"
                      onClick={() => {
                        audioEngine.hoverTick();
                        setReplaceId(cInst.id);
                      }}
                      className={`flex items-center gap-2 border-2 px-3 py-2 text-left ${
                        sel
                          ? 'border-[#FF2A55] bg-[#4A0E1E] ring-2 ring-white'
                          : 'border-[#3A2229] bg-[#140B0F]'
                      }`}
                    >
                      <PowerUpArtwork
                        id={cInst.id}
                        edition={cInst.edition}
                        size={46}
                      />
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
                if (effectiveNeedsReplace && replaceId) {
                  audioEngine.exileShatter();
                } else if (selectedInst && selectedInst.edition !== 'BASE') {
                  audioEngine.playEditionSfx(selectedInst.edition);
                } else {
                  audioEngine.powerUpEquipFanfare();
                }
                onEquip(
                  pickedId,
                  effectiveNeedsReplace ? replaceId ?? undefined : undefined
                );
              }}
              className="pixel-btn bg-[#241B03] px-5 py-2.5 text-[10px] text-[#FFD700]"
            >
              {effectiveNeedsReplace
                ? 'EXILE & EQUIP'
                : needsReplace && selectedInst?.edition === 'NEGATIVE'
                ? 'EQUIP (+1 FREE SLOT)'
                : 'EQUIP POWER-UP'}
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
};
