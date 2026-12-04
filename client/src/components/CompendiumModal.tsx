import React, { useState } from 'react';
import {
  ALL_CARD_TYPES,
  ALL_POWER_UP_EDITIONS,
  ALL_POWER_UP_IDS,
  CARD_METADATA,
  GROUP_LABELS,
  POWER_UP_EDITION_METADATA,
  POWER_UP_METADATA,
  RARITY_COLORS,
  type CardType,
  type PowerUpEdition,
  type PowerUpId,
} from '@bomb/shared';
import { CardArtwork } from './CardArtwork';
import { PowerUpArtwork } from './PowerUpArtwork';
import { CardMotion } from './CardMotion';
import { audioEngine } from '../audio/AudioEngine';

interface CompendiumModalProps {
  onClose: () => void;
}

export const CompendiumModal: React.FC<CompendiumModalProps> = ({ onClose }) => {
  const [tab, setTab] = useState<'CARDS' | 'POWERUPS'>('CARDS');
  const [selectedCard, setSelectedCard] = useState<CardType>('BOMB');
  const [selectedPowerUp, setSelectedPowerUp] = useState<PowerUpId>('BLAST_VEST');
  const [previewEdition, setPreviewEdition] = useState<PowerUpEdition>('BASE');

  const cardMeta = CARD_METADATA[selectedCard];
  const puMeta = POWER_UP_METADATA[selectedPowerUp];
  const edMeta = POWER_UP_EDITION_METADATA[previewEdition];

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/85 p-3 sm:p-6">
      <div className="pixel-panel flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden border-[#FFD700] p-4 sm:p-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#2B2B3D] pb-3">
          <div>
            <h2 className="font-pixel text-xs text-[#FFD700] sm:text-sm">
              BOMB! CARD COMPENDIUM (3X PIXEL SHOWCASE)
            </h2>
            <div className="mt-1 font-retro text-lg text-slate-300">
              {ALL_CARD_TYPES.length} MAIN-DECK CARDS &amp; {ALL_POWER_UP_IDS.length} UNIQUE CHAOS POWER-UPS (71X95 / 142X190 / 213X285)
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="pixel-btn bg-[#101016] px-3 py-1.5 text-[9px] text-[#FF2A55]"
          >
            CLOSE
          </button>
        </div>

        {/* Tabs */}
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={() => setTab('CARDS')}
            className={`pixel-btn px-4 py-2 text-[9px] ${
              tab === 'CARDS'
                ? 'bg-[#1D1D2B] text-[#00F0FF]'
                : 'bg-[#101016] text-slate-400'
            }`}
          >
            MAIN CARDS ({ALL_CARD_TYPES.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('POWERUPS')}
            className={`pixel-btn px-4 py-2 text-[9px] ${
              tab === 'POWERUPS'
                ? 'bg-[#261B04] text-[#FFD700]'
                : 'bg-[#101016] text-slate-400'
            }`}
          >
            POWER-UPS ({ALL_POWER_UP_IDS.length})
          </button>
        </div>

        {/* Content: Grid Left + 3x Showcase Right */}
        <div className="mt-4 grid flex-1 grid-cols-1 gap-4 overflow-hidden lg:grid-cols-12">
          {/* Selector Grid */}
          <div className="grid max-h-[55vh] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4 lg:col-span-7 lg:max-h-[62vh]">
            {tab === 'CARDS'
              ? ALL_CARD_TYPES.map((ct) => {
                  const m = CARD_METADATA[ct];
                  const active = selectedCard === ct;
                  return (
                    <button
                      key={ct}
                      type="button"
                      onClick={() => setSelectedCard(ct)}
                      className={`flex flex-col items-center gap-1.5 border-2 bg-[#101018] p-2 text-center ${
                        active
                          ? 'border-white ring-2 ring-[#00F0FF]'
                          : 'border-[#242436] hover:border-slate-500'
                      }`}
                    >
                      <CardArtwork type={ct} scale={1} />
                      <span
                        className="w-full truncate font-pixel text-[7px]"
                        style={{ color: m.color }}
                      >
                        {m.shortLabel}
                      </span>
                    </button>
                  );
                })
              : ALL_POWER_UP_IDS.map((pid) => {
                  const pm = POWER_UP_METADATA[pid];
                  const active = selectedPowerUp === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => setSelectedPowerUp(pid)}
                      className={`flex flex-col items-center gap-1.5 border-2 bg-[#101018] p-2 text-center ${
                        active
                          ? 'border-white ring-2 ring-[#FFD700]'
                          : 'border-[#242436] hover:border-slate-500'
                      }`}
                    >
                      <PowerUpArtwork id={pid} scale={1} />
                      <span
                        className="w-full truncate font-pixel text-[7px]"
                        style={{ color: RARITY_COLORS[pm.rarity] }}
                      >
                        {pm.shortName}
                      </span>
                    </button>
                  );
                })}
          </div>

          {/* 3x (213x285) Showcase Inspector */}
          <div className="flex flex-col items-center justify-between border-2 border-[#2B2B3D] bg-[#0B0B12] p-4 lg:col-span-5">
            {tab === 'CARDS' ? (
              <>
                <CardMotion holo>
                  <CardArtwork type={selectedCard} scale={3} />
                </CardMotion>
                <div className="mt-4 w-full space-y-2 text-left">
                  <div className="flex items-center justify-between">
                    <span
                      className="font-pixel text-xs"
                      style={{ color: cardMeta.color }}
                    >
                      {cardMeta.label}
                    </span>
                    <span className="font-pixel text-[8px] text-slate-400">
                      {GROUP_LABELS[cardMeta.group]}
                    </span>
                  </div>
                  <p className="font-retro text-lg leading-snug text-slate-100">
                    {cardMeta.description}
                  </p>
                  <div className="border-t border-[#232333] pt-2 font-retro text-base text-[#00F0FF]">
                    COUNTERS: {cardMeta.counterRules}
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* Edition Shader Preview Toggle Strip */}
                <div className="mb-3 flex flex-wrap justify-center gap-1">
                  {ALL_POWER_UP_EDITIONS.map((ed) => {
                    const em = POWER_UP_EDITION_METADATA[ed];
                    const active = previewEdition === ed;
                    return (
                      <button
                        key={ed}
                        type="button"
                        onClick={() => {
                          setPreviewEdition(ed);
                          if (ed === 'BASE') audioEngine.hoverTick();
                          else audioEngine.playEditionSfx(ed);
                        }}
                        style={{
                          borderColor: active ? em.color : '#2B2B3D',
                          color: active ? em.color : '#94A3B8',
                        }}
                        className={`border-2 bg-[#101018] px-2 py-1 font-pixel text-[6px] ${
                          active ? 'ring-1 ring-white' : 'hover:border-slate-500'
                        }`}
                      >
                        {ed}
                      </button>
                    );
                  })}
                </div>

                <CardMotion
                  holo
                  sheenTier={
                    puMeta.rarity === 'RARE'
                      ? 'POLYCHROME'
                      : puMeta.rarity === 'UNCOMMON'
                      ? 'HOLO'
                      : 'GLOSS'
                  }
                >
                  <PowerUpArtwork
                    id={selectedPowerUp}
                    edition={previewEdition}
                    scale={3}
                  />
                </CardMotion>
                <div className="mt-4 w-full space-y-2 text-left">
                  <div className="flex items-center justify-between">
                    <span
                      className="font-pixel text-xs"
                      style={{ color: puMeta.color }}
                    >
                      {puMeta.name}
                    </span>
                    <span
                      className="border px-1.5 py-0.5 font-pixel text-[7px]"
                      style={{
                        borderColor: RARITY_COLORS[puMeta.rarity],
                        color: RARITY_COLORS[puMeta.rarity],
                      }}
                    >
                      {puMeta.rarity}
                      {puMeta.oneUse ? ' | 1-USE' : ''}
                    </span>
                  </div>
                  <p className="font-retro text-lg leading-snug text-slate-100">
                    {puMeta.description}
                  </p>
                  {previewEdition !== 'BASE' ? (
                    <div
                      className="border-2 bg-[#0E0B1A] p-2"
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
                  ) : (
                    <div className="border-t border-[#232333] pt-2 font-retro text-base text-[#FFD700]">
                      UNIQUE PER MATCH — PERMANENTLY EXILED IF REPLACED OR USED UP.
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
