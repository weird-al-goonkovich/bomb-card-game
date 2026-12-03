import React from 'react';
import {
  ALL_CARD_TYPES,
  CARD_METADATA,
  GROUP_COLORS,
  GROUP_LABELS,
  isBoosterCardType,
  validateDeckConfig,
  type CardGroup,
  type CardType,
  type DeckConfig,
  type GameMode,
} from '@bomb/shared';
import { CardArtwork } from './CardArtwork';

interface DeckEditorProps {
  deckConfig: DeckConfig;
  playerCount: number;
  gameMode: GameMode;
  isHost: boolean;
  onChange: (next: DeckConfig) => void;
  onPreset: (preset: 'STANDARD' | 'CHAOS' | 'RESET') => void;
  onAutoScale: () => void;
}

const GROUP_ORDER: CardGroup[] = [
  'BOOSTER',
  'HAZARD',
  'DEFENSE',
  'AGGRESSIVE',
  'DRAW_RISK',
  'CONTROL',
  'CHAOS',
];

export const DeckEditor: React.FC<DeckEditorProps> = ({
  deckConfig,
  playerCount,
  gameMode,
  isHost,
  onChange,
  onPreset,
  onAutoScale,
}) => {
  const validation = validateDeckConfig(deckConfig, playerCount, gameMode);

  const adjust = (type: CardType, delta: number) => {
    if (!isHost) return;
    if (gameMode === 'CLASSIC' && isBoosterCardType(type)) return;
    const current = deckConfig[type] ?? 0;
    const nextVal = Math.max(0, Math.min(60, current + delta));
    if (nextVal === current) return;
    onChange({ ...deckConfig, [type]: nextVal });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#232333] pb-3">
        <div className="space-y-1">
          <div className="font-pixel text-[10px] text-[#00F0FF]">
            TOTAL CARDS: {validation.totalCards} / 300 ({gameMode} MODE)
          </div>
          <div className="font-retro text-lg text-slate-300">
            BOMBS: {deckConfig.BOMB} (MIN 1) | NON-BOMBS:{' '}
            {validation.nonBombCards} (MIN {validation.requiredNonBombCards})
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!isHost}
            onClick={onAutoScale}
            className="pixel-btn bg-[#241B03] px-3 py-2 text-[9px] text-[#FFD700]"
          >
            AUTO-SCALE FOR {Math.max(2, playerCount)}P
          </button>
          <button
            type="button"
            disabled={!isHost}
            onClick={() => onPreset('STANDARD')}
            className="pixel-btn bg-[#101016] px-3 py-2 text-[9px] text-[#00F0FF]"
          >
            STANDARD
          </button>
          <button
            type="button"
            disabled={!isHost}
            onClick={() => onPreset('CHAOS')}
            className="pixel-btn bg-[#101016] px-3 py-2 text-[9px] text-[#FF2A55]"
          >
            CHAOS
          </button>
          <button
            type="button"
            disabled={!isHost}
            onClick={() => onPreset('RESET')}
            className="pixel-btn bg-[#101016] px-3 py-2 text-[9px] text-[#F8FAFC]"
          >
            RESET DEFAULTS
          </button>
        </div>
      </div>

      {!validation.valid ? (
        <div className="border-2 border-[#FF2A55] bg-[#2A0B14] p-2.5 font-retro text-lg text-[#FF8CA3]">
          {validation.errors.map((err, i) => (
            <div key={i}>[ERROR] {err}</div>
          ))}
        </div>
      ) : (
        <div className="border-2 border-[#39FF14] bg-[#0B2208] px-3 py-1.5 font-retro text-lg text-[#39FF14]">
          [VALID] DECK READY FOR DEPLOYMENT
        </div>
      )}

      {!isHost && (
        <div className="font-retro text-base text-slate-400">
          VIEW-ONLY MODE: HOST CONTROLS DECK CONFIGURATION.
        </div>
      )}

      <div className="max-h-[420px] space-y-4 overflow-y-auto pr-1">
        {GROUP_ORDER.map((group) => {
          const cards = ALL_CARD_TYPES.filter(
            (t) => CARD_METADATA[t].group === group
          );
          const lockedGroup = group === 'BOOSTER' && gameMode === 'CLASSIC';
          return (
            <div key={group} className="space-y-2">
              <div className="flex items-center justify-between">
                <div
                  className="font-pixel text-[9px] uppercase tracking-wider"
                  style={{ color: GROUP_COLORS[group] }}
                >
                  {GROUP_LABELS[group]}
                </div>
                {lockedGroup && (
                  <span className="font-pixel text-[7px] text-slate-500">
                    LOCKED AT 0 IN CLASSIC MODE
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {cards.map((type) => {
                  const meta = CARD_METADATA[type];
                  const qty = deckConfig[type] ?? 0;
                  const locked = lockedGroup;
                  return (
                    <div
                      key={type}
                      className={`flex items-center justify-between border-2 border-[#242436] bg-[#101016] px-2.5 py-2 ${
                        locked ? 'opacity-45' : ''
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <CardArtwork type={type} size={32} />
                        <div className="min-w-0">
                          <div
                            className="truncate font-pixel text-[9px]"
                            style={{ color: meta.color }}
                          >
                            {meta.label}
                          </div>
                          <div className="font-retro text-sm text-slate-400">
                            DEFAULT: {locked ? 0 : meta.defaultCount}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!isHost || locked || qty <= 0}
                          onClick={() => adjust(type, -1)}
                          className="pixel-btn h-7 w-7 bg-[#14141C] text-[10px] text-[#FF2A55]"
                        >
                          -
                        </button>
                        <span className="w-7 text-center font-pixel text-[11px] text-white">
                          {qty}
                        </span>
                        <button
                          type="button"
                          disabled={!isHost || locked || qty >= 60}
                          onClick={() => adjust(type, 1)}
                          className="pixel-btn h-7 w-7 bg-[#14141C] text-[10px] text-[#39FF14]"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
