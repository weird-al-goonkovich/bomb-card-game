import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  CARD_METADATA,
  GROUP_LABELS,
  type CardInstance,
} from '@bomb/shared';
import { CardArtwork } from './CardArtwork';
import { CardMotion } from './CardMotion';
import { audioEngine } from '../audio/AudioEngine';

interface RevealHandModalProps {
  targetName: string;
  cards: CardInstance[];
  onClose: () => void;
}

export const RevealHandModal: React.FC<RevealHandModalProps> = ({
  targetName,
  cards,
  onClose,
}) => {
  const [inspectedCard, setInspectedCard] = useState<CardInstance | null>(
    cards[0] ?? null
  );

  const inspectedMeta = inspectedCard
    ? CARD_METADATA[inspectedCard.type]
    : null;

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/85 p-3 sm:p-6">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 26 }}
        className="pixel-panel flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden border-[#D946EF] p-4 sm:p-5"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#2B2B3D] pb-3">
          <div>
            <h2 className="font-pixel text-xs text-[#D946EF] sm:text-sm">
              REVEALED HAND: {targetName} ({cards.length}{' '}
              {cards.length === 1 ? 'CARD' : 'CARDS'})
            </h2>
            <div className="mt-1 font-retro text-lg text-slate-300">
              PRIVATE INTEL — VISIBLE ONLY TO YOU UNTIL YOUR TURN ENDS
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn bg-[#1D0B24] px-3.5 py-2 text-[9px] text-[#D946EF]"
          >
            CLOSE (KEEP FOR THIS TURN)
          </button>
        </div>

        {/* Full 2x (142x190) Balatro Card Showcase */}
        <div className="mt-4 flex-1 overflow-y-auto px-2 py-4">
          {cards.length === 0 ? (
            <div className="flex flex-col items-center justify-center border-2 border-dashed border-[#D946EF]/50 bg-[#120A18] py-12 text-center">
              <div className="font-pixel text-xs text-[#D946EF]">
                HAND IS EMPTY
              </div>
              <div className="mt-2 font-retro text-xl text-slate-300">
                {targetName} CURRENTLY HOLDS 0 CARDS.
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-4">
              {cards.map((c, idx) => {
                const meta = CARD_METADATA[c.type];
                const isFocused = inspectedCard?.id === c.id;
                return (
                  <div
                    key={c.id}
                    onMouseEnter={() => setInspectedCard(c)}
                    onClick={() => {
                      audioEngine.hoverTick();
                      setInspectedCard(c);
                    }}
                    className="flex cursor-pointer flex-col items-center gap-1.5"
                  >
                    <CardMotion index={idx} selected={isFocused} holo>
                      <div
                        className={`transition-shadow ${
                          isFocused
                            ? 'ring-2 ring-[#D946EF] shadow-[0_0_24px_rgba(217,70,239,0.7)]'
                            : ''
                        }`}
                      >
                        <CardArtwork type={c.type} scale={2} />
                      </div>
                    </CardMotion>
                    <span
                      className="max-w-[144px] truncate font-pixel text-[8px]"
                      style={{ color: meta.color }}
                    >
                      {meta.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Inspected Card Description Bar */}
        {inspectedMeta && (
          <div className="mt-3 border-2 border-[#D946EF]/70 bg-[#0D0D14] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className="font-pixel text-[10px]"
                style={{ color: inspectedMeta.color }}
              >
                {inspectedMeta.label}
              </span>
              <span className="font-pixel text-[8px] text-slate-400">
                {GROUP_LABELS[inspectedMeta.group]}
              </span>
            </div>
            <p className="mt-1 font-retro text-lg leading-snug text-slate-100">
              {inspectedMeta.description}
            </p>
            <div className="mt-1 font-retro text-base text-[#00F0FF]">
              COUNTERS: {inspectedMeta.counterRules}
            </div>
          </div>
        )}

        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn bg-[#1D0B24] px-5 py-2.5 text-[10px] text-[#D946EF]"
          >
            CLOSE (KEEP FOR THIS TURN)
          </button>
        </div>
      </motion.div>
    </div>
  );
};
