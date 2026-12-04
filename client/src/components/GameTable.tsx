import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ALL_POWER_UP_IDS,
  CARD_METADATA,
  GROUP_LABELS,
  POWER_UP_EDITION_METADATA,
  POWER_UP_METADATA,
  RARITY_COLORS,
  getRootThreat,
  type CardInstance,
  type ChoiceSubmissionPayload,
  type PlayerPublicView,
  type PowerUpId,
  type SanitizedGameState,
} from '@bomb/shared';
import { CardArtwork, SpriteImage } from './CardArtwork';
import { PowerUpArtwork } from './PowerUpArtwork';
import { CardTile } from './CardTile';
import { DraggableCard } from './DraggableCard';
import { AvatarArtwork, type AvatarMood } from './AvatarArtwork';
import { VortexCanvas } from './VortexCanvas';
import {
  BombImpactOverlay,
  BoosterPackModal,
  type PowerUpCalloutEvent,
} from './JuiceEffects';
import { audioEngine } from '../audio/AudioEngine';
import { useDragContext } from '../context/DragContext';
import { RevealHandModal } from './RevealHandModal';
import {
  PowerUpTooltipPortal,
  type PowerUpHoverTarget,
} from './PowerUpTooltipPortal';
import {
  PowerUpInspectorModal,
  type PowerUpInspectTarget,
} from './PowerUpInspectorModal';

interface GameTableProps {
  gameState: SanitizedGameState;
  connected: boolean;
  lowVfx: boolean;
  banner: { message: string; tone: string } | null;
  toast: string | null;
  callouts: PowerUpCalloutEvent[];
  bombImpactActive: boolean;
  onPlayCard: (cardId: string, targetId?: string) => void;
  onReactCard: (cardId: string) => void;
  onCounterTimeBomb: (cardId: string) => void;
  onActivatePowerUp: (powerUpId: PowerUpId) => void;
  onAcceptReaction: () => void;
  onSubmitChoice: (payload: ChoiceSubmissionPayload) => void;
  onReorderPowerUps: (fromIndex: number, toIndex: number) => void;
  onEndTurn: () => void;
  onRestart: () => void;
  onShowToast: (msg: string) => void;
  onOpenSettings: () => void;
  onLeave: () => void;
}

function deterministicAngle(id: string): number {
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = (hash * 31 + id.charCodeAt(i)) % 29;
  }
  return hash - 14;
}

export const GameTable: React.FC<GameTableProps> = ({
  gameState,
  connected,
  lowVfx,
  banner,
  toast,
  callouts,
  bombImpactActive,
  onPlayCard,
  onReactCard,
  onCounterTimeBomb,
  onActivatePowerUp,
  onAcceptReaction,
  onSubmitChoice,
  onReorderPowerUps,
  onEndTurn,
  onRestart,
  onShowToast,
  onOpenSettings,
  onLeave,
}) => {
  const { endPortalDrag } = useDragContext();
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [draggingCard, setDraggingCard] = useState<CardInstance | null>(null);
  const [handOrder, setHandOrder] = useState<string[]>([]);
  const [draggingPowerUpIdx, setDraggingPowerUpIdx] = useState<number | null>(null);
  const [shockwaveKey, setShockwaveKey] = useState(0);
  const [showLog, setShowLog] = useState(false);
  const [showExiledModal, setShowExiledModal] = useState(false);
  const [revealModalTargetId, setRevealModalTargetId] = useState<string | null>(null);
  const [hoveredPowerUp, setHoveredPowerUp] = useState<PowerUpHoverTarget | null>(null);
  const [inspectedPowerUp, setInspectedPowerUp] = useState<PowerUpInspectTarget | null>(null);
  const [wireCutterPickedIds, setWireCutterPickedIds] = useState<string[]>([]);
  const [timeThiefSourceId, setTimeThiefSourceId] = useState<string | null>(null);
  const [muted, setMuted] = useState(() => audioEngine.isMuted());
  const [nowMs, setNowMs] = useState(Date.now());
  const seenRevealedIdsRef = useRef<Set<string>>(new Set());

  const logEndRef = useRef<HTMLDivElement | null>(null);
  const handContainerRef = useRef<HTMLDivElement | null>(null);
  const prevTickSec = useRef<number>(-1);
  const prevDiscardCount = useRef<number>(gameState.discardCount);

  // Mid-drag safety: immediately clear activeDragId & draggingCard on phase, turn, modal, or hand change
  useEffect(() => {
    setDraggingCard(null);
    setHoveredPowerUp(null);
    endPortalDrag();
  }, [
    gameState.phase,
    gameState.activePlayerId,
    gameState.pendingChoice?.type,
    showExiledModal,
    revealModalTargetId,
    inspectedPowerUp,
    endPortalDrag,
  ]);

  // Auto-open RevealHandModal the instant REVEAL resolves for a newly revealed opponent!
  useEffect(() => {
    const currentRevealedIds = new Set<string>();
    for (const p of gameState.players) {
      if (p.id !== gameState.myId && p.revealedHand !== undefined) {
        currentRevealedIds.add(p.id);
        if (!seenRevealedIdsRef.current.has(p.id)) {
          setRevealModalTargetId(p.id);
        }
      }
    }
    seenRevealedIdsRef.current = currentRevealedIds;
    if (revealModalTargetId && !currentRevealedIds.has(revealModalTargetId)) {
      setRevealModalTargetId(null);
    }
  }, [gameState.players, gameState.myId, revealModalTargetId]);

  const dragInterruptKey = `${gameState.phase}:${gameState.activePlayerId ?? ''}:${gameState.myHand.map((c) => c.id).join(',')}`;

  const isChaos = gameState.settings.gameMode === 'CHAOS';
  const me = useMemo(
    () => gameState.players.find((p) => p.id === gameState.myId) ?? null,
    [gameState]
  );

  // Sync custom client hand order with server hand updates (preserving user's drag order!)
  useEffect(() => {
    const serverIds = gameState.myHand.map((c) => c.id);
    setHandOrder((prev) => {
      const kept = prev.filter((id) => serverIds.includes(id));
      const added = serverIds.filter((id) => !kept.includes(id));
      return [...kept, ...added];
    });
  }, [gameState.myHand]);

  const orderedHand = useMemo(() => {
    const map = new Map(gameState.myHand.map((c) => [c.id, c]));
    const result: CardInstance[] = [];
    for (const id of handOrder) {
      const c = map.get(id);
      if (c) result.push(c);
    }
    for (const c of gameState.myHand) {
      if (!handOrder.includes(c.id)) result.push(c);
    }
    return result;
  }, [gameState.myHand, handOrder]);

  // Shockwave ring when new card lands on discard pile
  useEffect(() => {
    if (gameState.discardCount > prevDiscardCount.current) {
      setShockwaveKey((k) => k + 1);
    }
    prevDiscardCount.current = gameState.discardCount;
  }, [gameState.discardCount]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 90);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (gameState.phase !== 'REACTION_PHASE' || !gameState.reactionDeadline) {
      prevTickSec.current = -1;
      return;
    }
    const remSec = Math.ceil((gameState.reactionDeadline - nowMs) / 1000);
    if (remSec > 0 && remSec <= 3 && remSec !== prevTickSec.current) {
      prevTickSec.current = remSec;
      audioEngine.countdownTick();
    }
  }, [gameState.phase, gameState.reactionDeadline, nowMs]);

  useEffect(() => {
    if (selectedCardId && !gameState.myHand.some((c) => c.id === selectedCardId)) {
      setSelectedCardId(null);
    }
  }, [gameState.myHand, selectedCardId]);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [gameState.logs.length, showLog]);

  const opponents = useMemo(() => {
    const order = gameState.turnOrder;
    const myIdx = order.indexOf(gameState.myId);
    const ordered: PlayerPublicView[] = [];
    for (let step = 1; step < order.length; step++) {
      const pid = order[(myIdx + step) % order.length];
      const p = gameState.players.find((x) => x.id === pid);
      if (p) ordered.push(p);
    }
    return ordered;
  }, [gameState.turnOrder, gameState.players, gameState.myId]);

  const selectedCard: CardInstance | null = useMemo(
    () => gameState.myHand.find((c) => c.id === selectedCardId) ?? null,
    [gameState.myHand, selectedCardId]
  );

  const isMyTurn = Boolean(
    gameState.phase === 'ACTION_PHASE' &&
      gameState.activePlayerId === gameState.myId &&
      me?.alive
  );

  const topStack =
    gameState.actionStack.length > 0
      ? gameState.actionStack[gameState.actionStack.length - 1]
      : null;

  const chainStep = gameState.actionStack.length;

  const isEligibleAcceptor = Boolean(
    gameState.phase === 'REACTION_PHASE' &&
      gameState.reactionEligiblePlayerIds.includes(gameState.myId) &&
      !gameState.reactionAcceptedIds.includes(gameState.myId)
  );

  const canIReact = Boolean(
    gameState.phase === 'REACTION_PHASE' &&
      me?.alive &&
      topStack &&
      !gameState.reactionAcceptedIds.includes(gameState.myId)
  );

  const rootThreat = useMemo(
    () => getRootThreat(gameState.actionStack),
    [gameState.actionStack]
  );

  const getCardPlayability = (
    card: CardInstance
  ): { playable: boolean; reason?: string } => {
    if (!me?.alive) return { playable: false, reason: 'ELIMINATED' };

    if (gameState.phase === 'REACTION_PHASE' && topStack) {
      // Mirrored-Bomb compatible check using getRootThreat
      if (rootThreat?.card.type === 'BOMB') {
        if (topStack.targetId !== gameState.myId) {
          return { playable: false, reason: 'ONLY BOMB TARGET CAN REACT' };
        }
        if (
          card.type === 'DEFUSE' ||
          card.type === 'BOMB' ||
          card.type === 'MIRROR'
        ) {
          return { playable: true };
        }
        return { playable: false, reason: 'USE DEFUSE, MIRROR, OR BOMB' };
      }
      if (rootThreat?.card.type === 'TIME_BOMB') {
        if (topStack.targetId !== gameState.myId) {
          return { playable: false, reason: 'ONLY TIME BOMB TARGET CAN REACT' };
        }
        if (
          card.type === 'DEFUSE' ||
          card.type === 'MIRROR' ||
          card.type === 'BOMB' ||
          card.type === 'TIME_BOMB'
        ) {
          return { playable: true };
        }
        return {
          playable: false,
          reason: 'USE DEFUSE, MIRROR, BOMB, OR TIME BOMB',
        };
      }
      if (card.type === 'DISABLE' && topStack.actorId !== gameState.myId) {
        return { playable: true };
      }
      if (
        card.type === 'MIRROR' &&
        !topStack.isGlobal &&
        topStack.targetId === gameState.myId &&
        topStack.card.type !== 'DISABLE'
      ) {
        return { playable: true };
      }
      return { playable: false, reason: 'NOT A VALID REACTION FOR THIS STACK' };
    }

    if (!isMyTurn) {
      return { playable: false, reason: 'NOT YOUR TURN' };
    }

    if (card.type === 'DEFUSE' || card.type === 'MIRROR') {
      return { playable: false, reason: 'REACTION CARD ONLY' };
    }

    if (card.type === 'DISABLE') {
      if (me.blocked || me.skipDraw) return { playable: true };
      return {
        playable: false,
        reason: 'REACTION CARD (OR SELF-CLEANSE BLOCK/SKIP)',
      };
    }

    if (me.overclockPlaysRemaining === 0) {
      return {
        playable: false,
        reason: 'OVERCLOCK LIMIT REACHED (MAX 2 PROACTIVE PLAYS THIS TURN)',
      };
    }

    if (me.blocked) {
      if ((me.bypassRemaining ?? 0) > 0) return { playable: true };
      return {
        playable: false,
        reason: 'BLOCKED - CANNOT INITIATE PLAYS; REACTIONS & TIME BOMB COUNTERS STILL ALLOWED',
      };
    }

    if (
      (card.type === 'JUNKYARD' || card.type === 'SALVAGE') &&
      gameState.discardCount === 0
    ) {
      return { playable: false, reason: 'DISCARD PILE IS EMPTY' };
    }

    if (
      card.type === 'POWER_SIPHON' &&
      !opponents.some(
        (o) =>
          o.alive &&
          o.powerUps.length > 0 &&
          !o.powerUps.some((u) => u.id === 'FORTIFY')
      )
    ) {
      return {
        playable: false,
        reason: 'NO STEALABLE POWER-UP (OR ALL PROTECTED BY FORTIFY)',
      };
    }

    return { playable: true };
  };

  const triggerCardSfx = (card: CardInstance, isReaction: boolean) => {
    const step = isReaction ? chainStep : 0;
    if (card.type === 'MIRROR') audioEngine.mirrorPing(step);
    else if (card.type === 'DISABLE') audioEngine.disableZap(step);
    else if (card.type === 'DEFUSE') audioEngine.defuseChime();
    else if (card.type === 'REVERSE') audioEngine.reverseRewind();
    else if (card.type === 'SHUFFLE' || card.type === 'RESET') audioEngine.shuffleRiffle();
    else if (card.type === 'BOMB') audioEngine.bombExplosion(step);
    else audioEngine.snapPlay(step);
  };

  const executeDropOrPlay = (card: CardInstance, targetPlayerId?: string) => {
    if (gameState.phase === 'REACTION_PHASE') {
      triggerCardSfx(card, true);
      onReactCard(card.id);
    } else {
      triggerCardSfx(card, false);
      onPlayCard(card.id, targetPlayerId);
    }
    setSelectedCardId(null);
  };

  const handleReorderHand = (fromIdx: number, toIdx: number) => {
    setHandOrder((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      if (moved) next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const getPowerUpLiveStatus = (
    owner: PlayerPublicView,
    pid: PowerUpId,
    slotIndex: number
  ): string | undefined => {
    if (pid === 'FORTIFY') {
      const ch = owner.fortifyCharges ?? 0;
      return ch > 0
        ? `BUNKER SHIELD: ${ch} READY`
        : 'BUNKER SHIELD: RECHARGES NEXT TURN';
    }
    if (pid === 'MIMIC') {
      if (slotIndex === 0) return 'NO LEFT TARGET (MOVE RIGHT TO COPY)';
      const leftInst = owner.powerUps[slotIndex - 1];
      return leftInst
        ? `COPIES: ${POWER_UP_METADATA[leftInst.id].name}`
        : 'NO LEFT TARGET';
    }
    if (pid === 'MINIMALIST' && owner.minimalistShield) {
      return 'FREE MIRROR SHIELD: ACTIVE';
    }
    if (pid === 'SMOKE_SCREEN' && owner.smokeScreened) {
      return 'SMOKE SCREEN: ACTIVE';
    }
    if (pid === 'BOMB_RADAR' && owner.id === gameState.myId && gameState.bombRadarAlert) {
      return 'BOMB ON TOP OF DRAW PILE';
    }
    return undefined;
  };

  const getPlayerName = (id: string | null | undefined) => {
    if (!id) return 'SYSTEM';
    return gameState.players.find((p) => p.id === id)?.name ?? id;
  };

  const getAvatarMood = (p: PlayerPublicView): AvatarMood => {
    if (!p.alive) return 'ELIMINATED';
    // Only trigger frightened DANGER face when actively targeted by a played BOMB (not BOMB_RADAR!)
    if (topStack?.card.type === 'BOMB' && topStack.targetId === p.id) {
      return 'DANGER';
    }
    if (gameState.activePlayerId === p.id) return 'ACTIVE';
    return 'IDLE';
  };

  const isDraggingTargeted = Boolean(
    draggingCard &&
      getCardPlayability(draggingCard).playable &&
      (draggingCard.type === 'DONATION' ||
        draggingCard.type === 'REVEAL' ||
        draggingCard.type === 'POWER_SIPHON')
  );

  const isDraggingPlayable = Boolean(
    draggingCard && getCardPlayability(draggingCard).playable
  );

  const quickDefuse = gameState.myHand.find((c) => c.type === 'DEFUSE');
  const quickMirror = gameState.myHand.find((c) => c.type === 'MIRROR');
  const quickDisable = gameState.myHand.find((c) => c.type === 'DISABLE');
  const quickBomb = gameState.myHand.find((c) => c.type === 'BOMB');
  const quickTimeBomb = gameState.myHand.find((c) => c.type === 'TIME_BOMB');
  const attachedCounterCard =
    selectedCard &&
    (selectedCard.type === 'DEFUSE' ||
      selectedCard.type === 'BOMB' ||
      selectedCard.type === 'TIME_BOMB')
      ? selectedCard
      : quickDefuse ?? quickTimeBomb ?? quickBomb ?? null;

  const reactionPct = useMemo(() => {
    if (!gameState.reactionDeadline) return 0;
    const rem = Math.max(0, gameState.reactionDeadline - nowMs);
    const dur = Math.max(1000, gameState.reactionDurationMs || 8000);
    return Math.min(100, (rem / dur) * 100);
  }, [gameState.reactionDeadline, gameState.reactionDurationMs, nowMs]);

  const reactionSec = useMemo(() => {
    if (!gameState.reactionDeadline) return '0.0';
    return (Math.max(0, gameState.reactionDeadline - nowMs) / 1000).toFixed(1);
  }, [gameState.reactionDeadline, nowMs]);

  const turnPct = useMemo(() => {
    if (!gameState.turnDeadline || gameState.settings.turnTimerSec <= 0) {
      return 0;
    }
    const rem = Math.max(0, gameState.turnDeadline - nowMs);
    return Math.min(100, (rem / (gameState.settings.turnTimerSec * 1000)) * 100);
  }, [gameState.turnDeadline, gameState.settings.turnTimerSec, nowMs]);

  const isChoiceForMe =
    gameState.phase === 'PENDING_CHOICE' &&
    gameState.pendingChoice?.actorId === gameState.myId;

  const isSiphonPicking =
    isChoiceForMe && gameState.pendingChoice?.type === 'POWER_SIPHON_PICK';

  const dangerVortex = Boolean(topStack?.card.type === 'BOMB');

  const toggleQuickMute = () => {
    const next = !muted;
    audioEngine.setMuted(next);
    setMuted(next);
  };

  return (
    <motion.div
      animate={
        bombImpactActive
          ? { x: [0, -10, 10, -8, 8, -4, 4, 0], y: [0, 6, -6, 4, -4, 0] }
          : { x: 0, y: 0 }
      }
      transition={{ duration: 0.45 }}
      className="arena-bg flex min-h-screen flex-col justify-between p-2 sm:p-3"
    >
      <VortexCanvas lowVfx={lowVfx} dangerMode={dangerVortex} />
      <BombImpactOverlay active={bombImpactActive} />

      {/* Floating Banner */}
      <AnimatePresence>
        {banner && (
          <motion.div
            initial={{ y: -44, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -44, opacity: 0 }}
            className="pointer-events-none fixed left-1/2 top-4 z-50 -translate-x-1/2 border-4 border-[#FFD700] bg-[#0D0D14] px-5 py-2.5 text-center shadow-[0_0_24px_rgba(255,215,0,0.45)]"
          >
            <span className="font-pixel text-[10px] text-white sm:text-xs">
              {banner.message}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top HUD Bar */}
      <header className="pixel-panel relative z-20 flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <div className="flex items-center gap-2.5">
          <CardArtwork type="BOMB" size={32} />
          <span className="font-pixel text-xs text-[#FF2A55] sm:text-sm">
            BOMB!
          </span>
          <span className="border-2 border-[#2B2B3D] bg-[#09090D] px-2 py-0.5 font-pixel text-[8px] text-[#39FF14]">
            {gameState.roomCode}
          </span>
          <span className="border-2 border-[#FFD700]/60 bg-[#1B1404] px-2 py-0.5 font-pixel text-[8px] text-[#FFD700]">
            {gameState.settings.gameMode}
          </span>
          <span className="font-pixel text-[10px] text-slate-500/75">v4.1</span>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`font-pixel text-[8px] ${
              connected ? 'text-[#39FF14]' : 'text-[#FF2A55]'
            }`}
          >
            {connected ? 'LIVE' : 'SYNC...'}
          </span>
          <button
            type="button"
            onClick={toggleQuickMute}
            className={`pixel-btn bg-[#101016] px-2.5 py-1 text-[8px] ${
              muted ? 'text-[#FF2A55]' : 'text-[#39FF14]'
            }`}
          >
            {muted ? 'MUTED' : 'SFX ON'}
          </button>
          <button
            type="button"
            onClick={() => setShowLog((v) => !v)}
            className="pixel-btn bg-[#101016] px-2.5 py-1 text-[8px] text-[#00F0FF]"
          >
            LOG ({gameState.logs.length})
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="pixel-btn bg-[#101016] px-2.5 py-1 text-[8px] text-[#F8FAFC]"
          >
            CFG
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="pixel-btn bg-[#101016] px-2.5 py-1 text-[8px] text-[#FF2A55]"
          >
            EXIT
          </button>
        </div>
      </header>

      {/* UNO Online Upper Radial Arc for 1-7 Opponents (Drop Targets for Targeted Cards!) */}
      <section className="relative z-10 mx-auto my-2 flex w-full max-w-6xl flex-wrap items-start justify-center gap-2 sm:gap-3">
        {opponents.map((opp, idx) => {
          const isActive = gameState.activePlayerId === opp.id;
          const oppCallouts = callouts.filter((c) => c.playerId === opp.id);
          const visibleCardBacks = Math.min(6, opp.handCount ?? 4);
          const validDragTarget =
            isDraggingTargeted &&
            opp.alive &&
            (draggingCard?.type !== 'POWER_SIPHON' ||
              (opp.powerUps.length > 0 &&
                !opp.powerUps.some((u) => u.id === 'FORTIFY')));

          return (
            <div
              key={opp.id}
              data-drop-target={validDragTarget ? opp.id : undefined}
              className={`pixel-panel relative flex w-[166px] flex-col gap-1.5 p-2 transition-all sm:w-[202px] ${
                !opp.alive
                  ? 'border-[#33141C] opacity-45'
                  : validDragTarget
                  ? 'border-[#FFD700] ring-2 ring-[#FFD700] shadow-[0_0_24px_rgba(255,215,0,0.65)]'
                  : isActive
                  ? 'border-[#39FF14] shadow-[0_0_18px_rgba(57,255,20,0.45)]'
                  : 'border-[#2B2B3D]'
              }`}
            >
              {validDragTarget && (
                <div className="pointer-events-none absolute -top-3 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap bg-[#FFD700] px-2 py-0.5 font-pixel text-[7px] text-black">
                  DROP ON TARGET
                </div>
              )}

              <AnimatePresence>
                {oppCallouts.map((c) => (
                  <motion.div
                    key={c.uid}
                    initial={{ y: 8, opacity: 0, scale: 0.7 }}
                    animate={{ y: -22, opacity: 1, scale: 1.15 }}
                    exit={{ y: -42, opacity: 0 }}
                    className="pointer-events-none absolute -top-2 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap border-2 border-[#FFD700] bg-[#09090D] px-2 py-0.5 font-pixel text-[8px] text-[#FFD700]"
                  >
                    {c.label}
                  </motion.div>
                ))}
              </AnimatePresence>

              {/* 32x32 Reactive Avatar + Name + Card Count */}
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex min-w-0 items-center gap-1.5">
                  <AvatarArtwork
                    seed={idx + 1}
                    isBot={opp.isBot}
                    mood={getAvatarMood(opp)}
                    size={40}
                  />
                  <span className="truncate font-pixel text-[8px] text-white">
                    {opp.name}
                  </span>
                </div>
                <span className="border border-[#00F0FF] bg-[#09090D] px-1.5 py-0.5 font-pixel text-[8px] text-[#00F0FF]">
                  {opp.handCount === null ? '?' : opp.handCount}
                </span>
              </div>

              {isActive &&
                opp.alive &&
                gameState.settings.turnTimerSec > 0 &&
                gameState.turnDeadline && (
                  <div className="h-1.5 w-full bg-[#09090D]">
                    <div
                      className="h-full bg-[#39FF14] transition-all duration-100"
                      style={{ width: `${turnPct}%` }}
                    />
                  </div>
                )}

              {/* Fanned Custom Pixel Card Backs */}
              {opp.alive && (
                <div className="flex h-8 items-center justify-center">
                  {Array.from({ length: visibleCardBacks }).map((_, ci) => {
                    const rot = (ci - (visibleCardBacks - 1) / 2) * 8;
                    return (
                      <div
                        key={ci}
                        style={{
                          transform: `rotate(${rot}deg)`,
                          marginLeft: ci === 0 ? 0 : -12,
                        }}
                      >
                        <SpriteImage
                          name="BACK_MAIN"
                          alt="Card Back"
                          width={22}
                          height={29}
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Status Pills */}
              <div className="flex flex-wrap gap-1">
                {!opp.alive && (
                  <span className="bg-[#FF2A55] px-1.5 py-0.5 font-pixel text-[6px] text-white">
                    ELIMINATED
                  </span>
                )}
                {opp.blocked && (
                  <span className="bg-[#FF9900] px-1.5 py-0.5 font-pixel text-[6px] text-black">
                    BLOCKED
                  </span>
                )}
                {opp.skipDraw && (
                  <span className="bg-[#00F0FF] px-1.5 py-0.5 font-pixel text-[6px] text-black">
                    SKIPPED
                  </span>
                )}
                {opp.attachedTimeBomb && (
                  <span className="animate-pulse bg-[#FF5500] px-1.5 py-0.5 font-pixel text-[6px] text-white">
                    TIME BOMB: {opp.attachedTimeBomb.ticksRemaining}
                  </span>
                )}
                {opp.smokeScreened && (
                  <span className="bg-[#64748B] px-1.5 py-0.5 font-pixel text-[6px] text-white">
                    SMOKE
                  </span>
                )}
                {opp.minimalistShield && (
                  <span className="bg-[#00F0FF] px-1.5 py-0.5 font-pixel text-[6px] text-black">
                    SHIELD
                  </span>
                )}
                {(opp.fortifyCharges ?? 0) > 0 && (
                  <span className="bg-[#FFD700] px-1.5 py-0.5 font-pixel text-[6px] text-black">
                    BUNKER: {opp.fortifyCharges}
                  </span>
                )}
              </div>

              {/* Opponent Dynamic Power-Up Tray (Supports 3+ NEGATIVE Slots, Hover Portal Tooltip + Click/Tap 3x Inspector!) */}
              {isChaos && opp.alive && (
                <div className="flex flex-wrap items-center gap-1 border-t border-[#232333] pt-1.5">
                  {Array.from({ length: Math.max(3, opp.maxPowerUpSlots || 3) }).map((_, slot) => {
                    const inst = opp.powerUps[slot];
                    if (!inst) {
                      return (
                        <div
                          key={slot}
                          className="h-10 w-8 border border-dashed border-[#2B2B3D] bg-[#0B0B12]"
                        />
                      );
                    }
                    const pid = inst.id;
                    const canSiphonThis =
                      isSiphonPicking &&
                      gameState.pendingChoice?.type === 'POWER_SIPHON_PICK' &&
                      gameState.pendingChoice.targets.some(
                        (t) =>
                          t.playerId === opp.id &&
                          t.powerUps.some((u) => u.id === pid)
                      );
                    const liveStatus = getPowerUpLiveStatus(opp, pid, slot);
                    return (
                      <button
                        key={pid}
                        type="button"
                        onMouseEnter={(e) =>
                          setHoveredPowerUp({
                            powerUpId: pid,
                            edition: inst.edition,
                            ownerName: opp.name,
                            anchorRect: e.currentTarget.getBoundingClientRect(),
                            liveStatus,
                          })
                        }
                        onMouseLeave={() => setHoveredPowerUp(null)}
                        onClick={() => {
                          setHoveredPowerUp(null);
                          if (canSiphonThis) {
                            audioEngine.snapPlay();
                            onSubmitChoice({ targetId: opp.id, powerUpId: pid });
                          } else {
                            audioEngine.hoverTick();
                            setInspectedPowerUp({
                              powerUpId: pid,
                              edition: inst.edition,
                              ownerName: opp.name,
                              liveStatus,
                            });
                          }
                        }}
                        className={`relative flex items-center justify-center transition-transform hover:scale-110 ${
                          canSiphonThis
                            ? 'animate-pulse ring-2 ring-[#FFD700]'
                            : ''
                        }`}
                      >
                        <PowerUpArtwork
                          id={pid}
                          edition={inst.edition}
                          showEditionBadge={false}
                          size={40}
                        />
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Reopenable Turn Intel Button for REVEAL */}
              {opp.revealedHand !== undefined && (
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.hoverTick();
                    setRevealModalTargetId(opp.id);
                  }}
                  className="pixel-btn mt-0.5 w-full bg-[#240B2D] px-2 py-1 text-[7px] text-[#D946EF] shadow-[0_0_12px_rgba(217,70,239,0.55)]"
                >
                  VIEW HAND ({opp.revealedHand.length})
                </button>
              )}
            </div>
          );
        })}
      </section>

      {/* Center Arena + Drag-to-Play Drop Zone */}
      <section
        data-drop-zone="play"
        className={`relative z-10 mx-auto my-1 flex w-full max-w-4xl flex-col items-center justify-center gap-3 rounded p-2 transition-all ${
          isDraggingPlayable
            ? 'border-4 border-dashed border-[#39FF14] bg-[#39FF14]/10 shadow-[0_0_32px_rgba(57,255,20,0.3)]'
            : ''
        }`}
      >
        {isDraggingPlayable && (
          <div className="pointer-events-none font-pixel text-[10px] text-[#39FF14]">
            DROP HERE TO PLAY {CARD_METADATA[draggingCard!.type].label}
          </div>
        )}

        <div className="relative flex w-full flex-wrap items-center justify-center gap-6 py-2 sm:gap-10">
          {/* Animated Neon Directional Orbit Ring */}
          <motion.div
            animate={{
              rotate: gameState.turnDirection === 1 ? 360 : -360,
            }}
            transition={{
              duration: 18,
              repeat: Infinity,
              ease: 'linear',
            }}
            className="pointer-events-none absolute left-1/2 top-1/2 hidden h-52 w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-[#D946EF]/35 sm:block"
          />

          {/* Draw Pile + Chaos Gold Booster Pile */}
          <div className="relative z-10 flex items-center gap-3">
            <div className="flex flex-col items-center gap-1">
              <div className="relative">
                <div className="absolute -left-1.5 top-1.5 opacity-60">
                  <SpriteImage
                    name="BACK_MAIN"
                    alt="Deck Stack"
                    width={71}
                    height={95}
                  />
                </div>
                <div className="relative">
                  <SpriteImage
                    name="BACK_MAIN"
                    alt="Draw Pile"
                    width={71}
                    height={95}
                  />
                  <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 border-2 border-[#00F0FF] bg-[#09090D] px-2 py-0.5 font-pixel text-[8px] text-white">
                    {gameState.deckCount}
                  </span>
                </div>
              </div>
              <span className="mt-1 font-pixel text-[7px] text-[#00F0FF]">
                DRAW PILE
              </span>
            </div>

            {isChaos && (
              <div className="flex flex-col items-center gap-1">
                <div className="sheen-polychrome relative overflow-hidden">
                  <SpriteImage
                    name="PACK_STANDARD"
                    alt="Booster Pile"
                    width={71}
                    height={95}
                  />
                  <span className="absolute -bottom-0 left-1/2 -translate-x-1/2 border-2 border-[#FFD700] bg-[#09090D] px-1.5 py-0.5 font-pixel text-[7px] text-[#FFD700]">
                    {gameState.powerUpPileCount}/{ALL_POWER_UP_IDS.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShowExiledModal(true)}
                  className="border border-[#FF2A55] bg-[#1E080E] px-2 py-0.5 font-pixel text-[7px] text-[#FF8CA3] hover:brightness-125"
                >
                  EXILED: {gameState.exiledPowerUps.length}
                </button>
              </div>
            )}
          </div>

          {/* Center: Messy Angled Discard Pile + Impact Shockwave Ring */}
          <div className="relative z-10 flex flex-col items-center gap-1.5">
            <div className="relative flex h-32 w-28 items-center justify-center">
              <AnimatePresence>
                {shockwaveKey > 0 && (
                  <motion.div
                    key={shockwaveKey}
                    initial={{ scale: 0.5, opacity: 0.9 }}
                    animate={{ scale: 1.9, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.4 }}
                    className="pointer-events-none absolute h-24 w-24 rounded-full border-4 border-[#00F0FF]"
                  />
                )}
              </AnimatePresence>

              {gameState.discardHistory.length === 0 ? (
                <div className="flex h-[95px] w-[71px] flex-col items-center justify-center border-2 border-dashed border-[#2B2B3D] bg-[#0D0D14]/80 p-2 text-center">
                  <span className="font-pixel text-[7px] text-slate-500">
                    DISCARD
                  </span>
                </div>
              ) : (
                gameState.discardHistory.map((c, idx) => {
                  const angle = deterministicAngle(c.id);
                  const isTop = idx === gameState.discardHistory.length - 1;
                  return (
                    <motion.div
                      key={c.id}
                      initial={
                        isTop ? { scale: 1.4, y: -26, opacity: 0 } : false
                      }
                      animate={{
                        scale: 1,
                        y: 0,
                        opacity: 1,
                        rotate: angle,
                      }}
                      transition={{
                        type: 'spring',
                        stiffness: 420,
                        damping: 26,
                      }}
                      className="absolute"
                    >
                      <CardTile card={c} compact showTooltip={false} />
                    </motion.div>
                  );
                })
              )}
            </div>
            <div className="flex items-center gap-2">
              <span className="font-pixel text-[7px] text-slate-400">
                DISCARD: {gameState.discardCount}
              </span>
              <span className="font-pixel text-[7px] text-[#D946EF]">
                {gameState.turnDirection === 1 ? 'CW >>' : '<< CCW'}
              </span>
            </div>
            {gameState.cardCounterInfo && (
              <div className="border border-[#00F0FF] bg-[#081A22] px-2 py-0.5 font-pixel text-[7px] text-[#00F0FF]">
                DECK: B:{gameState.cardCounterInfo.bombs} TB:{gameState.cardCounterInfo.timeBombs} DEF:{gameState.cardCounterInfo.defuses}
              </div>
            )}
          </div>
        </div>

        {/* Center Reaction Bar (Also accepts dragged counter cards!) */}
        {gameState.phase === 'REACTION_PHASE' && topStack ? (
          <motion.div
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="pixel-panel w-full max-w-2xl border-[#00F0FF] bg-[#0C0D18]/95 p-3 text-center"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                className="font-pixel text-[9px] sm:text-[10px]"
                style={{ color: CARD_METADATA[topStack.card.type].color }}
              >
                STACK ({gameState.actionStack.length}):{' '}
                {CARD_METADATA[topStack.card.type].label}
              </div>
              <div className="font-retro text-lg text-slate-200">
                {topStack.source === 'DRAW_BOMB'
                  ? `${getPlayerName(topStack.targetId)} DREW A BOMB!`
                  : topStack.isGlobal
                  ? `GLOBAL BY ${getPlayerName(topStack.actorId)}`
                  : topStack.targetId
                  ? `${getPlayerName(topStack.actorId)} -> ${getPlayerName(
                      topStack.targetId
                    )}`
                  : `CAST BY ${getPlayerName(topStack.actorId)}`}
              </div>
              <div className="font-pixel text-[9px] text-[#FFD700]">
                {reactionSec}S
              </div>
            </div>

            <div className="my-2 h-3 w-full border-2 border-[#2B2B3D] bg-[#09090D]">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${reactionPct}%`,
                  backgroundColor:
                    topStack.card.type === 'BOMB' ? '#FF2A55' : '#00F0FF',
                }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {canIReact &&
                quickDefuse &&
                getCardPlayability(quickDefuse).playable && (
                  <button
                    type="button"
                    onClick={() => executeDropOrPlay(quickDefuse)}
                    className="pixel-btn bg-[#07262B] px-3 py-2 text-[9px] text-[#00F0FF]"
                  >
                    DEFUSE
                  </button>
                )}
              {canIReact &&
                quickMirror &&
                getCardPlayability(quickMirror).playable && (
                  <button
                    type="button"
                    onClick={() => executeDropOrPlay(quickMirror)}
                    className="pixel-btn bg-[#07262B] px-3 py-2 text-[9px] text-[#00F0FF]"
                  >
                    MIRROR
                  </button>
                )}
              {canIReact &&
                quickDisable &&
                getCardPlayability(quickDisable).playable && (
                  <button
                    type="button"
                    onClick={() => executeDropOrPlay(quickDisable)}
                    className="pixel-btn bg-[#07262B] px-3 py-2 text-[9px] text-[#00F0FF]"
                  >
                    DISABLE
                  </button>
                )}
              {canIReact &&
                quickBomb &&
                getCardPlayability(quickBomb).playable && (
                  <button
                    type="button"
                    onClick={() => executeDropOrPlay(quickBomb)}
                    className="pixel-btn bg-[#2B0712] px-3 py-2 text-[9px] text-[#FF2A55]"
                  >
                    COUNTER BOMB
                  </button>
                )}
              {canIReact &&
                quickTimeBomb &&
                getCardPlayability(quickTimeBomb).playable && (
                  <button
                    type="button"
                    onClick={() => executeDropOrPlay(quickTimeBomb)}
                    className="pixel-btn bg-[#2B1205] px-3 py-2 text-[9px] text-[#FF5500]"
                  >
                    PASS TIME BOMB
                  </button>
                )}
              {canIReact &&
                me?.wireCutterAvailable &&
                (rootThreat?.card.type === 'BOMB' ||
                  rootThreat?.card.type === 'TIME_BOMB') &&
                topStack.targetId === gameState.myId &&
                gameState.myHand.length >= 2 && (
                  <button
                    type="button"
                    onClick={() => onActivatePowerUp('WIRE_CUTTER')}
                    className="pixel-btn bg-[#0B2412] px-3 py-2 text-[9px] text-[#39FF14]"
                  >
                    WIRE CUTTER (2 CARDS)
                  </button>
                )}
              {isEligibleAcceptor && (
                <button
                  type="button"
                  onClick={onAcceptReaction}
                  className="pixel-btn bg-[#241808] px-4 py-2 text-[9px] text-[#FF9900]"
                >
                  ACCEPT
                </button>
              )}
            </div>
          </motion.div>
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="border-2 border-[#2B2B3D] bg-[#0D0D16]/90 px-3 py-1 font-pixel text-[9px] text-white">
              {isMyTurn
                ? me?.blocked
                  ? 'YOUR TURN (BLOCKED - SELF-CLEANSE WITH DISABLE OR END TURN)'
                  : 'DRAG CARD UP TO PLAY OR DRAG SIDEWAYS TO REORDER'
                : `${getPlayerName(gameState.activePlayerId)}'S TURN`}
            </span>
          </div>
        )}

        {toast && (
          <div className="border-2 border-[#FF2A55] bg-[#2A0B14] px-3 py-1 font-retro text-lg text-[#FF8CA3]">
            [ALERT] {toast}
          </div>
        )}
      </section>

      {/* Bottom Player Area */}
      <section className="relative z-20 mx-auto flex w-full max-w-6xl flex-col gap-2">
        {selectedCard && !draggingCard && (
          <div className="pixel-panel flex flex-wrap items-center justify-between gap-3 border-[#00F0FF] px-3 py-2">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <CardArtwork type={selectedCard.type} size={48} />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="font-pixel text-[10px]"
                    style={{ color: CARD_METADATA[selectedCard.type].color }}
                  >
                    {CARD_METADATA[selectedCard.type].label}
                  </span>
                  <span className="font-pixel text-[7px] text-slate-400">
                    {GROUP_LABELS[CARD_METADATA[selectedCard.type].group]}
                  </span>
                </div>
                <div className="truncate font-retro text-lg text-slate-200">
                  {CARD_METADATA[selectedCard.type].description}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!getCardPlayability(selectedCard).playable}
                onClick={() => executeDropOrPlay(selectedCard)}
                className="pixel-btn bg-[#101016] px-4 py-2 text-[9px]"
                style={{ color: CARD_METADATA[selectedCard.type].color }}
              >
                {gameState.phase === 'REACTION_PHASE'
                  ? 'PLAY REACTION'
                  : 'PLAY CARD'}
              </button>
              <button
                type="button"
                onClick={() => setSelectedCardId(null)}
                className="pixel-btn bg-[#101016] px-2.5 py-2 text-[8px] text-slate-400"
              >
                X
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 items-end gap-2 lg:grid-cols-12">
          {/* Bottom-Left: Local Seat + 3-Slot Drag-Reorderable Holographic Power-Up Tray */}
          <div className="pixel-panel flex flex-col gap-2 p-2.5 lg:col-span-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {me && (
                  <AvatarArtwork
                    seed={0}
                    isBot={false}
                    mood={getAvatarMood(me)}
                    size={42}
                  />
                )}
                <span className="font-pixel text-[9px] text-white">
                  {me?.name ?? 'YOU'}
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                {me?.blocked && (
                  <span className="bg-[#FF9900] px-1.5 py-0.5 font-pixel text-[6px] text-black">
                    BLOCKED
                  </span>
                )}
                {me?.skipDraw && (
                  <span className="bg-[#00F0FF] px-1.5 py-0.5 font-pixel text-[6px] text-black">
                    SKIP
                  </span>
                )}
                {me?.attachedTimeBomb && (
                  <span className="animate-pulse bg-[#FF5500] px-1.5 py-0.5 font-pixel text-[6px] text-white">
                    TIME BOMB: {me.attachedTimeBomb.ticksRemaining}
                  </span>
                )}
                {me?.smokeScreened && (
                  <span className="bg-[#64748B] px-1.5 py-0.5 font-pixel text-[6px] text-white">
                    SMOKE
                  </span>
                )}
                {me?.minimalistShield && (
                  <span className="bg-[#00F0FF] px-1.5 py-0.5 font-pixel text-[6px] text-black">
                    SHIELD
                  </span>
                )}
                {(me?.fortifyCharges ?? 0) > 0 && (
                  <span className="bg-[#FFD700] px-1.5 py-0.5 font-pixel text-[6px] text-black">
                    BUNKER: {me?.fortifyCharges}
                  </span>
                )}
              </div>
            </div>

            {isMyTurn &&
              gameState.settings.turnTimerSec > 0 &&
              gameState.turnDeadline && (
                <div className="h-2 w-full border border-[#2B2B3D] bg-[#09090D]">
                  <div
                    className="h-full bg-[#39FF14] transition-all duration-100"
                    style={{ width: `${turnPct}%` }}
                  />
                </div>
              )}

            {isChaos && (
              <div className="space-y-1">
                <div className="flex items-center justify-between font-pixel text-[7px] text-[#FFD700]">
                  <span>
                    SLOTS: {me?.powerUps.length ?? 0} / {me?.maxPowerUpSlots ?? 3}
                  </span>
                  {gameState.bombRadarAlert && (
                    <span className="animate-pulse bg-gradient-to-r from-[#FFD700] to-[#FF2A55] bg-clip-text text-transparent">
                      BOMB ON TOP - READY TO DRAW
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {Array.from({ length: Math.max(3, me?.maxPowerUpSlots ?? 3) }).map((_, slot) => {
                    const inst = me?.powerUps[slot];
                    if (!inst) {
                      return (
                        <div
                          key={slot}
                          className="flex h-24 flex-col items-center justify-center border-2 border-dashed border-[#2B2B3D] bg-[#09090D]/80 text-center"
                        >
                          <span className="font-pixel text-[6px] text-slate-600">
                            SLOT {slot + 1}
                          </span>
                        </div>
                      );
                    }
                    const pid = inst.id;
                    const pm = POWER_UP_METADATA[pid];
                    const isRadarAlert =
                      pid === 'BOMB_RADAR' && gameState.bombRadarAlert;
                    const isMimicNoLeft = pid === 'MIMIC' && slot === 0;
                    const activeCallout = callouts.find(
                      (c) =>
                        c.playerId === gameState.myId && c.powerUpId === pid
                    );
                    const sheenClass =
                      inst.edition !== 'BASE'
                        ? ''
                        : pm.rarity === 'RARE'
                        ? 'sheen-polychrome'
                        : pm.rarity === 'UNCOMMON'
                        ? 'sheen-holo'
                        : 'sheen-gloss';

                    return (
                      <motion.div
                        key={pid}
                        draggable
                        onDragStart={() => {
                          setDraggingPowerUpIdx(slot);
                          audioEngine.dragPickup();
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={() => {
                          if (
                            draggingPowerUpIdx !== null &&
                            draggingPowerUpIdx !== slot
                          ) {
                            audioEngine.reorderClick();
                            onReorderPowerUps(draggingPowerUpIdx, slot);
                          }
                          setDraggingPowerUpIdx(null);
                        }}
                        onDragEnd={() => setDraggingPowerUpIdx(null)}
                        animate={
                          activeCallout
                            ? {
                                rotate: [-14, 14, -8, 8, 0],
                                scale: [1, 1.28, 1],
                              }
                            : { rotate: 0, scale: 1 }
                        }
                        transition={{ duration: 0.45 }}
                        className={`relative flex cursor-grab flex-col items-center justify-between bg-[#101018] p-1 text-center active:cursor-grabbing ${sheenClass} ${
                          isRadarAlert
                            ? 'animate-pulse ring-2 ring-[#FFD700] shadow-[0_0_16px_rgba(255,42,85,0.8)]'
                            : ''
                        }`}
                      >
                        {activeCallout && (
                          <div className="pointer-events-none absolute -top-5 left-1/2 z-40 -translate-x-1/2 whitespace-nowrap border border-[#FFD700] bg-[#09090D] px-1.5 py-0.5 font-pixel text-[7px] text-[#FFD700]">
                            {activeCallout.label}
                          </div>
                        )}
                        <button
                          type="button"
                          onMouseEnter={(e) => {
                            if (!me) return;
                            setHoveredPowerUp({
                              powerUpId: pid,
                              edition: inst.edition,
                              ownerName: me.name,
                              anchorRect: e.currentTarget.getBoundingClientRect(),
                              liveStatus: getPowerUpLiveStatus(me, pid, slot),
                            });
                          }}
                          onMouseLeave={() => setHoveredPowerUp(null)}
                          onClick={() => {
                            if (!me) return;
                            setHoveredPowerUp(null);
                            audioEngine.hoverTick();
                            setInspectedPowerUp({
                              powerUpId: pid,
                              edition: inst.edition,
                              ownerName: me.name,
                              liveStatus: getPowerUpLiveStatus(me, pid, slot),
                            });
                          }}
                          className="cursor-pointer"
                        >
                          <PowerUpArtwork
                            id={pid}
                            edition={inst.edition}
                            size={62}
                          />
                        </button>
                        {pm.isActive && (
                          <button
                            type="button"
                            onClick={() => onActivatePowerUp(pid)}
                            className="mt-0.5 w-full border border-[#39FF14] bg-[#0B2412] px-1 py-0.5 font-pixel text-[5px] text-[#39FF14] hover:brightness-125"
                          >
                            ACTIVATE
                          </button>
                        )}
                        <div className="mt-0.5 flex w-full items-center justify-between">
                          <button
                            type="button"
                            disabled={slot === 0}
                            onClick={() => {
                              audioEngine.reorderClick();
                              onReorderPowerUps(slot, slot - 1);
                            }}
                            className="px-1 font-pixel text-[7px] text-slate-300 hover:text-[#FFD700] disabled:opacity-25"
                          >
                            &lt;
                          </button>
                          <span className="truncate font-pixel text-[5px] text-slate-300">
                            {isMimicNoLeft ? 'NO LEFT' : pm.shortName}
                          </span>
                          <button
                            type="button"
                            disabled={slot >= (me?.powerUps.length ?? 0) - 1}
                            onClick={() => {
                              audioEngine.reorderClick();
                              onReorderPowerUps(slot, slot + 1);
                            }}
                            className="px-1 font-pixel text-[7px] text-slate-300 hover:text-[#FFD700] disabled:opacity-25"
                          >
                            &gt;
                          </button>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Bottom-Center: Draggable Balatro Fanned Hand (overflow-visible, touch-action: none, static slot snapshots) */}
          <div
            ref={handContainerRef}
            style={{ touchAction: 'none', userSelect: 'none' }}
            className="flex min-h-[210px] items-end justify-center overflow-visible px-2 pb-1 pt-8 lg:col-span-7"
          >
            {orderedHand.length === 0 ? (
              <div className="py-10 font-pixel text-[10px] text-slate-500">
                NO CARDS IN HAND
              </div>
            ) : (
              <div className="flex items-end justify-center overflow-visible">
                {orderedHand.map((card, idx) => {
                  const total = orderedHand.length;
                  const mid = (total - 1) / 2;
                  const archRot =
                    (idx - mid) * Math.min(3.5, 22 / Math.max(1, total));
                  const overlapPx = total > 7 ? -46 : total > 5 ? -30 : -12;
                  const check = getCardPlayability(card);
                  return (
                    <div
                      key={card.id}
                      data-hand-slot={idx}
                      style={{
                        marginLeft: idx === 0 ? 0 : overlapPx,
                      }}
                    >
                      <DraggableCard
                        card={card}
                        index={idx}
                        totalCount={total}
                        selected={card.id === selectedCardId}
                        playable={check.playable}
                        disabledReason={check.reason}
                        baseRotate={archRot}
                        anyCardDragging={draggingCard !== null}
                        interruptKey={dragInterruptKey}
                        handContainerRef={handContainerRef}
                        onSelect={() => setSelectedCardId(card.id)}
                        onDragStart={(c) => setDraggingCard(c)}
                        onDragEnd={() => setDraggingCard(null)}
                        onDropPlay={(c, tid) => executeDropOrPlay(c, tid)}
                        onInvalidDrop={(reason) => onShowToast(reason)}
                        onReorder={handleReorderHand}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom-Right: COUNTER TIME BOMB + END TURN Buttons */}
          <div className="flex flex-col items-stretch justify-end gap-2 lg:col-span-2">
            {isMyTurn && me?.attachedTimeBomb && (
              <button
                type="button"
                disabled={!attachedCounterCard}
                onClick={() => {
                  if (attachedCounterCard) {
                    triggerCardSfx(attachedCounterCard, true);
                    onCounterTimeBomb(attachedCounterCard.id);
                    setSelectedCardId(null);
                  }
                }}
                className="pixel-btn animate-pulse bg-[#2B0F05] py-3 text-[8px] leading-snug text-[#FF5500]"
              >
                {attachedCounterCard
                  ? `COUNTER TIME BOMB (${CARD_METADATA[attachedCounterCard.type].shortLabel})`
                  : `TIME BOMB: ${me.attachedTimeBomb.ticksRemaining} LEFT`}
              </button>
            )}
            <button
              type="button"
              disabled={!isMyTurn}
              onClick={() => {
                audioEngine.dealWhoosh();
                onEndTurn();
              }}
              className="pixel-btn bg-[#0B2412] py-4 text-[10px] leading-snug text-[#39FF14]"
            >
              {me?.skipDraw ? 'END TURN (SKIP DRAW)' : 'END TURN'}
            </button>
          </div>
        </div>
      </section>

      {/* Collapsible Combat Log Drawer */}
      <AnimatePresence>
        {showLog && (
          <motion.aside
            initial={{ x: 320, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 320, opacity: 0 }}
            className="pixel-panel fixed bottom-4 right-4 top-16 z-40 flex w-80 flex-col p-3"
          >
            <div className="flex items-center justify-between border-b-2 border-[#232333] pb-2">
              <span className="font-pixel text-[9px] text-[#00F0FF]">
                COMBAT LOG
              </span>
              <button
                type="button"
                onClick={() => setShowLog(false)}
                className="pixel-btn bg-[#101016] px-2 py-0.5 text-[8px] text-[#FF2A55]"
              >
                X
              </button>
            </div>
            <div className="mt-2 flex-1 space-y-1.5 overflow-y-auto pr-1 font-retro text-lg leading-tight">
              {gameState.logs.map((entry) => (
                <div
                  key={entry.id}
                  className={
                    entry.tone === 'danger'
                      ? 'text-[#FF2A55]'
                      : entry.tone === 'defense'
                      ? 'text-[#00F0FF]'
                      : entry.tone === 'action'
                      ? 'text-[#FF9900]'
                      : entry.tone === 'booster'
                      ? 'text-[#FFD700]'
                      : entry.tone === 'system'
                      ? 'text-[#39FF14]'
                      : 'text-slate-300'
                  }
                >
                  &gt; {entry.text}
                </div>
              ))}
              <div ref={logEndRef} />
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Exiled Power-Ups Modal */}
      {showExiledModal && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 p-4">
          <div className="pixel-panel w-full max-w-xl border-[#FF2A55] p-5">
            <div className="flex items-center justify-between border-b-2 border-[#2B2B3D] pb-3">
              <h3 className="font-pixel text-xs text-[#FF2A55]">
                EXILED POWER-UPS ({gameState.exiledPowerUps.length})
              </h3>
              <button
                type="button"
                onClick={() => setShowExiledModal(false)}
                className="pixel-btn bg-[#101016] px-2.5 py-1 text-[9px] text-white"
              >
                X
              </button>
            </div>
            <p className="mt-2 font-retro text-lg text-slate-300">
              THESE UNIQUE POWER-UPS ARE PERMANENTLY GONE FOR THE REST OF THIS MATCH.
            </p>
            {gameState.exiledPowerUps.length === 0 ? (
              <div className="py-8 text-center font-pixel text-[9px] text-slate-500">
                NONE EXILED YET
              </div>
            ) : (
              <div className="mt-3 grid max-h-72 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
                {gameState.exiledPowerUps.map((inst, i) => (
                  <div
                    key={`${inst.id}-${i}`}
                    className="flex items-center gap-2 border border-[#3A1E26] bg-[#140A0D] p-2 opacity-75"
                  >
                    <PowerUpArtwork
                      id={inst.id}
                      edition={inst.edition}
                      showEditionBadge={false}
                      size={36}
                    />
                    <span className="truncate font-pixel text-[7px] text-[#FF8CA3]">
                      {POWER_UP_METADATA[inst.id].name}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Booster Pack Opening Modal */}
      {isChoiceForMe &&
        gameState.pendingChoice?.type === 'POWER_UP_PICK' &&
        gameState.pendingChoice.options && (
          <BoosterPackModal
            packType={gameState.pendingChoice.packType}
            options={gameState.pendingChoice.options}
            currentPowerUps={me?.powerUps ?? []}
            needsReplace={gameState.pendingChoice.needsReplace}
            onEquip={(powerUpId, replacePowerUpId) =>
              onSubmitChoice({ powerUpId, replacePowerUpId })
            }
            onSkip={() => onSubmitChoice({ skipPack: true })}
          />
        )}

      {/* Other PENDING_CHOICE Modals */}
      {isChoiceForMe &&
        gameState.pendingChoice &&
        gameState.pendingChoice.type !== 'POWER_UP_PICK' && (
          <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/80 p-4">
            <div className="pixel-panel w-full max-w-2xl p-5">
              {(gameState.pendingChoice.type === 'DONATION_PICK_TARGET' ||
                gameState.pendingChoice.type === 'REVEAL_PICK_TARGET') && (
                <div className="space-y-4">
                  <h3 className="font-pixel text-xs text-[#FF9900]">
                    {gameState.pendingChoice.type === 'DONATION_PICK_TARGET'
                      ? 'SELECT OPPONENT FOR DONATION'
                      : 'SELECT OPPONENT TO REVEAL'}
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {gameState.pendingChoice.validTargetIds.map((tid) => (
                      <button
                        key={tid}
                        type="button"
                        onClick={() => onSubmitChoice({ targetId: tid })}
                        className="pixel-btn bg-[#101016] p-3 text-[10px] text-[#00F0FF]"
                      >
                        {getPlayerName(tid)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {gameState.pendingChoice.type === 'POWER_SIPHON_PICK' && (
                <div className="max-h-[82vh] space-y-4 overflow-y-auto pr-1">
                  <h3 className="font-pixel text-xs text-[#FFD700]">
                    POWER SIPHON - SELECT AN OPPONENT&apos;S POWER-UP TO STEAL
                  </h3>
                  <div className="space-y-4">
                    {gameState.pendingChoice.targets.map((t) => (
                      <div
                        key={t.playerId}
                        className="border-2 border-[#2B2B3D] bg-[#0D0D14] p-3"
                      >
                        <div className="font-pixel text-[9px] text-[#00F0FF]">
                          TARGET: {getPlayerName(t.playerId)}
                        </div>
                        <div className="mt-3 flex flex-wrap justify-center gap-4">
                          {t.powerUps.map((inst) => {
                            const pm = POWER_UP_METADATA[inst.id];
                            const em = POWER_UP_EDITION_METADATA[inst.edition];
                            return (
                              <button
                                key={inst.id}
                                type="button"
                                onClick={() => {
                                  audioEngine.snapPlay();
                                  onSubmitChoice({
                                    targetId: t.playerId,
                                    powerUpId: inst.id,
                                  });
                                }}
                                className="flex w-48 flex-col items-center gap-2 border-2 bg-[#101018] p-2.5 text-left transition-transform hover:-translate-y-1.5 hover:brightness-115"
                                style={{
                                  borderColor: RARITY_COLORS[pm.rarity],
                                }}
                              >
                                <PowerUpArtwork
                                  id={inst.id}
                                  edition={inst.edition}
                                  scale={2}
                                />
                                <div className="w-full space-y-1 border-t border-[#232333] pt-1.5">
                                  <div className="flex items-center justify-between gap-1">
                                    <span
                                      className="truncate font-pixel text-[8px]"
                                      style={{ color: pm.color }}
                                    >
                                      {pm.name}
                                    </span>
                                    <span
                                      className="font-pixel text-[6px]"
                                      style={{ color: RARITY_COLORS[pm.rarity] }}
                                    >
                                      {pm.rarity}
                                    </span>
                                  </div>
                                  {inst.edition !== 'BASE' && (
                                    <div
                                      className="border px-1.5 py-0.5 font-pixel text-[6px]"
                                      style={{
                                        borderColor: em.color,
                                        color: em.color,
                                      }}
                                    >
                                      {em.badge}
                                    </div>
                                  )}
                                  <p className="font-retro text-base leading-snug text-slate-200">
                                    {pm.description}
                                  </p>
                                  {inst.edition !== 'BASE' && (
                                    <p
                                      className="font-retro text-sm leading-snug"
                                      style={{ color: em.color }}
                                    >
                                      EDITION: {em.description}
                                    </p>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {gameState.pendingChoice.type === 'POWER_SIPHON_REPLACE' && (
                <div className="space-y-4">
                  <h3 className="font-pixel text-xs text-[#FF2A55]">
                    TRAY FULL - PERMANENTLY EXILE 1 POWER-UP TO EQUIP{' '}
                    {POWER_UP_METADATA[gameState.pendingChoice.stolenPowerUp.id].name}
                  </h3>
                  <div className="flex flex-wrap gap-2.5">
                    {(me?.powerUps ?? []).map((cInst) => (
                      <button
                        key={cInst.id}
                        type="button"
                        onClick={() => {
                          audioEngine.exileShatter();
                          onSubmitChoice({ replacePowerUpId: cInst.id });
                        }}
                        className="flex items-center gap-2 border-2 border-[#FF2A55] bg-[#260911] px-3 py-2 text-left hover:brightness-125"
                      >
                        <PowerUpArtwork
                          id={cInst.id}
                          edition={cInst.edition}
                          size={46}
                        />
                        <span className="font-pixel text-[8px] text-white">
                          EXILE {POWER_UP_METADATA[cInst.id].name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {gameState.pendingChoice.type === 'EXILE_EXCESS_POWERUP' && (
                <div className="space-y-4">
                  <h3 className="font-pixel text-xs text-[#A855F7]">
                    NEGATIVE SLOT LOST - EXILE {gameState.pendingChoice.excessCount}{' '}
                    POWER-UP(S) DOWN TO {gameState.pendingChoice.maxSlots} SLOTS
                  </h3>
                  <div className="flex flex-wrap gap-2.5">
                    {(me?.powerUps ?? []).map((cInst) => (
                      <button
                        key={cInst.id}
                        type="button"
                        onClick={() => {
                          audioEngine.exileShatter();
                          onSubmitChoice({ replacePowerUpId: cInst.id });
                        }}
                        className="flex items-center gap-2 border-2 border-[#A855F7] bg-[#1B0B2E] px-3 py-2 text-left hover:brightness-125"
                      >
                        <PowerUpArtwork
                          id={cInst.id}
                          edition={cInst.edition}
                          size={46}
                        />
                        <span className="font-pixel text-[8px] text-white">
                          EXILE {POWER_UP_METADATA[cInst.id].name}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {gameState.pendingChoice.type === 'GRAB_CARD' && (
                <div className="space-y-4">
                  <h3 className="font-pixel text-xs text-[#FF9900]">
                    GRAB {gameState.pendingChoice.remainingPicks} HIDDEN CARD(S)
                    FROM {getPlayerName(gameState.pendingChoice.targetId)}
                    {gameState.pendingChoice.bombIndices &&
                      gameState.pendingChoice.bombIndices.length > 0 && (
                        <span className="ml-2 text-[#FF2A55]">
                          [MAGNETIC GLOVES ACTIVE]
                        </span>
                      )}
                  </h3>
                  <div className="flex flex-wrap justify-center gap-3">
                    {Array.from({
                      length: gameState.pendingChoice.targetHandCount,
                    }).map((_, idx) => {
                      const isBombHint = Boolean(
                        gameState.pendingChoice?.type === 'GRAB_CARD' &&
                          gameState.pendingChoice.bombIndices?.includes(idx)
                      );
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            audioEngine.snapPlay();
                            onSubmitChoice({ cardIndex: idx });
                          }}
                          className={`flex flex-col items-center gap-1 p-1 hover:-translate-y-2 ${
                            isBombHint
                              ? 'animate-pulse border-2 border-[#FF2A55] bg-[#2B0712] shadow-[0_0_16px_rgba(255,42,85,0.75)]'
                              : ''
                          }`}
                        >
                          <SpriteImage
                            name="BACK_MAIN"
                            alt="Hidden Card"
                            width={71}
                            height={95}
                          />
                          <span
                            className={`font-pixel text-[8px] ${
                              isBombHint ? 'text-[#FF2A55]' : 'text-[#FF9900]'
                            }`}
                          >
                            {isBombHint ? 'BOMB!' : `#${idx + 1}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {gameState.pendingChoice.type === 'DONATION_GIVE_CARD' && (
                <div className="space-y-4">
                  <h3 className="font-pixel text-xs text-[#FF9900]">
                    DONATE {gameState.pendingChoice.remainingPicks} CARD(S) TO{' '}
                    {getPlayerName(gameState.pendingChoice.receiverId)}
                  </h3>
                  <div className="flex flex-wrap justify-center gap-2.5">
                    {gameState.myHand.map((c) => (
                      <CardTile
                        key={c.id}
                        card={c}
                        compact
                        onSelect={() => {
                          audioEngine.snapPlay();
                          onSubmitChoice({ cardId: c.id });
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {(gameState.pendingChoice.type === 'SEARCH_PICK' ||
                gameState.pendingChoice.type === 'JUNKYARD_PICK' ||
                gameState.pendingChoice.type === 'SALVAGE_PICK') && (
                <div className="space-y-4">
                  <h3 className="font-pixel text-xs text-[#D946EF]">
                    {gameState.pendingChoice.type === 'SEARCH_PICK'
                      ? 'SEARCH TOP OF DECK - PICK 1 CARD (EXACT ORDER PRESERVED)'
                      : gameState.pendingChoice.type === 'SALVAGE_PICK'
                      ? 'SALVAGE - RECOVER 1 OF THE NEWEST DISCARDS'
                      : 'JUNKYARD - SALVAGE 1 OF THE OLDEST DISCARDS'}
                  </h3>
                  <div className="flex flex-wrap justify-center gap-3">
                    {(gameState.pendingChoice.cards ?? []).map((c) => (
                      <CardTile
                        key={c.id}
                        card={c}
                        compact
                        onSelect={() => {
                          audioEngine.snapPlay();
                          onSubmitChoice({ cardId: c.id });
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {gameState.pendingChoice.type === 'TIME_THIEF_PICK' && (
                <div className="space-y-4">
                  <h3 className="font-pixel text-xs text-[#D946EF]">
                    TIME THIEF - TRANSFER AN ATTACHED TIME BOMB TO AN OPPONENT
                  </h3>
                  <div className="space-y-2">
                    <div className="font-pixel text-[8px] text-[#FF5500]">
                      1. SELECT SOURCE TIME BOMB:
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {gameState.pendingChoice.afflictedPlayerIds.map((sid) => {
                        const defaultSrc =
                          gameState.pendingChoice?.type === 'TIME_THIEF_PICK'
                            ? gameState.pendingChoice.afflictedPlayerIds[0]
                            : null;
                        const activeSrc = (timeThiefSourceId ?? defaultSrc) === sid;
                        return (
                          <button
                            key={sid}
                            type="button"
                            onClick={() => setTimeThiefSourceId(sid)}
                            className={`pixel-btn px-3 py-2 text-[9px] ${
                              activeSrc
                                ? 'bg-[#2B1205] text-[#FF5500]'
                                : 'bg-[#101016] text-slate-300'
                            }`}
                          >
                            {getPlayerName(sid)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <div className="font-pixel text-[8px] text-[#00F0FF]">
                      2. SELECT NEW TARGET:
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {gameState.pendingChoice.validTargetIds.map((tid) => (
                        <button
                          key={tid}
                          type="button"
                          onClick={() => {
                            const src =
                              timeThiefSourceId ??
                              (gameState.pendingChoice?.type === 'TIME_THIEF_PICK'
                                ? gameState.pendingChoice.afflictedPlayerIds[0]
                                : undefined);
                            if (src) {
                              audioEngine.snapPlay();
                              onSubmitChoice({
                                sourcePlayerId: src,
                                targetId: tid,
                              });
                              setTimeThiefSourceId(null);
                            }
                          }}
                          className="pixel-btn bg-[#101016] p-3 text-[10px] text-[#00F0FF]"
                        >
                          ATTACH TO {getPlayerName(tid)}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {gameState.pendingChoice.type === 'WIRE_CUTTER_DISCARD' && (
                <div className="space-y-4">
                  <h3 className="font-pixel text-xs text-[#39FF14]">
                    WIRE CUTTER - PICK {gameState.pendingChoice.requiredCount}{' '}
                    CARDS TO DISCARD AS MAKESHIFT DEFUSE ({wireCutterPickedIds.length}/
                    {gameState.pendingChoice.requiredCount})
                  </h3>
                  <div className="flex flex-wrap justify-center gap-2.5">
                    {gameState.myHand.map((c) => {
                      const picked = wireCutterPickedIds.includes(c.id);
                      return (
                        <div
                          key={c.id}
                          className={
                            picked ? 'ring-4 ring-[#39FF14]' : 'opacity-85'
                          }
                        >
                          <CardTile
                            card={c}
                            compact
                            onSelect={() => {
                              setWireCutterPickedIds((prev) =>
                                prev.includes(c.id)
                                  ? prev.filter((id) => id !== c.id)
                                  : prev.length < 2
                                  ? [...prev, c.id]
                                  : prev
                              );
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex justify-center">
                    <button
                      type="button"
                      disabled={
                        wireCutterPickedIds.length !==
                        gameState.pendingChoice.requiredCount
                      }
                      onClick={() => {
                        audioEngine.defuseChime();
                        onSubmitChoice({ cardIds: wireCutterPickedIds });
                        setWireCutterPickedIds([]);
                      }}
                      className="pixel-btn bg-[#0B2412] px-5 py-2.5 text-[10px] text-[#39FF14]"
                    >
                      CONFIRM WIRE CUTTER DEFUSE
                    </button>
                  </div>
                </div>
              )}

              {gameState.pendingChoice.type === 'SLEIGHT_SWAP_PICK' && (
                <div className="space-y-4">
                  <h3 className="font-pixel text-xs text-[#D946EF]">
                    SLEIGHT OF HAND - SWAP 1 HAND CARD FOR TOP DISCARD (
                    {CARD_METADATA[gameState.pendingChoice.discardTop.type].label})
                  </h3>
                  <div className="flex flex-wrap justify-center gap-2.5">
                    {gameState.myHand.map((c) => (
                      <CardTile
                        key={c.id}
                        card={c}
                        compact
                        onSelect={() => {
                          audioEngine.snapPlay();
                          onSubmitChoice({ cardId: c.id });
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

      {/* Full Visual REVEAL Hand Showcase Modal */}
      {revealModalTargetId && (() => {
        const revealedOpp = gameState.players.find(
          (p) => p.id === revealModalTargetId && p.revealedHand !== undefined
        );
        if (!revealedOpp || revealedOpp.revealedHand === undefined) return null;
        return (
          <RevealHandModal
            targetName={revealedOpp.name}
            cards={revealedOpp.revealedHand}
            onClose={() => setRevealModalTargetId(null)}
          />
        );
      })()}

      {/* Portal-Rendered Opponent & Self Power-Up Hover Tooltip (Never Clips!) */}
      <PowerUpTooltipPortal target={hoveredPowerUp} />

      {/* Click / Tap 3x Power-Up Inspector Modal (Desktop & Android) */}
      {inspectedPowerUp && (
        <PowerUpInspectorModal
          target={inspectedPowerUp}
          onClose={() => setInspectedPowerUp(null)}
        />
      )}

      {/* GAME OVER Overlay */}
      {gameState.phase === 'GAME_OVER' && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/85 p-4">
          <div className="pixel-panel w-full max-w-md space-y-5 p-6 text-center">
            <div className="flex justify-center">
              <CardArtwork type="BOMB" scale={2} />
            </div>
            <h2 className="font-pixel text-lg text-[#39FF14]">MATCH OVER</h2>
            <div className="font-pixel text-xs text-white">
              WINNER: {getPlayerName(gameState.winnerId)}
            </div>
            {me?.isHost ? (
              <button
                type="button"
                onClick={onRestart}
                className="pixel-btn w-full bg-[#0C2610] py-3 text-xs text-[#39FF14]"
              >
                RETURN TO LOBBY
              </button>
            ) : (
              <div className="font-retro text-lg text-slate-400">
                WAITING FOR HOST TO RETURN TO LOBBY...
              </div>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
};
