import {
  ALL_CARD_TYPES,
  ALL_POWER_UP_IDS,
  CARD_METADATA,
  DEFAULT_ROOM_SETTINGS,
  POWER_UP_METADATA,
  autoScaleDeckConfig,
  createDefaultDeckConfig,
  getRootThreat,
  isBoosterCardType,
  validateDeckConfig,
  type ActionStackEntry,
  type AttachedTimeBomb,
  type CardCounterInfo,
  type CardInstance,
  type CardType,
  type ChoiceSubmissionPayload,
  type CombatLogEntry,
  type DeckConfig,
  type EditionRate,
  type GamePhase,
  type PlayerPublicView,
  type PowerUpEdition,
  type PowerUpId,
  type PowerUpInstance,
  type RoomSettings,
  type SanitizedGameState,
  type SanitizedPendingChoice,
} from '@bomb/shared';

export function makePowerUp(
  id: PowerUpId,
  edition: PowerUpEdition = 'BASE'
): PowerUpInstance {
  return { id, edition };
}

export interface ServerPlayer {
  id: string;
  token: string;
  socketId: string | null;
  name: string;
  isBot: boolean;
  isHost: boolean;
  alive: boolean;
  connected: boolean;
  hand: CardInstance[];
  skipDraw: boolean;
  blocked: boolean;
  smokeScreened: boolean;
  minimalistShield: boolean;
  fortifyCharges: number;
  attachedTimeBomb: AttachedTimeBomb | null;
  powerUps: PowerUpInstance[];
  quickDrawUsedThisTurn: boolean;
  proactivePlaysThisTurn: number;
  cardsPlayedThisTurn: number;
  playedBombThisTurn: boolean;
  turnsWithoutBomb: number;
  bypassUsedThisTurn: number;
  wireCutterUsedThisTurn: boolean;
  sleightUsedThisTurn: boolean;
  chaosCoreTurns: number;
}

export interface QueuedDraw {
  playerId: string;
}

export interface QueuedPack {
  playerId: string;
  packType: 'POWER_UP' | 'MEGA_PACK' | 'SUPPLY_DROP' | 'CHAOS_CORE';
}

export interface QueuedBombAttack {
  actorId: string;
  targetId: string;
  card: CardInstance;
}

export type InternalPendingChoice =
  | {
      type: 'GRAB_CARD';
      actorId: string;
      targetId: string;
      remainingPicks: number;
      sourceCard: CardInstance;
    }
  | {
      type: 'DONATION_PICK_TARGET';
      actorId: string;
      validTargetIds: string[];
      sourceCard: CardInstance;
    }
  | {
      type: 'DONATION_GIVE_CARD';
      actorId: string;
      donorId: string;
      receiverId: string;
      remainingPicks: number;
      sourceCard: CardInstance;
    }
  | {
      type: 'REVEAL_PICK_TARGET';
      actorId: string;
      validTargetIds: string[];
      sourceCard: CardInstance;
    }
  | {
      type: 'SEARCH_PICK';
      actorId: string;
      cards: CardInstance[];
      sourceCard: CardInstance;
    }
  | {
      type: 'JUNKYARD_PICK';
      actorId: string;
      cards: CardInstance[];
      sourceCard: CardInstance;
    }
  | {
      type: 'SALVAGE_PICK';
      actorId: string;
      cards: CardInstance[];
      sourceCard: CardInstance;
    }
  | {
      type: 'POWER_UP_PICK';
      actorId: string;
      packType: 'POWER_UP' | 'MEGA_PACK' | 'SUPPLY_DROP' | 'CHAOS_CORE';
      options: PowerUpInstance[];
      sourceCard?: CardInstance;
    }
  | {
      type: 'POWER_SIPHON_PICK';
      actorId: string;
      targets: Array<{ playerId: string; powerUps: PowerUpInstance[] }>;
      sourceCard: CardInstance;
      isMirroredResolution?: boolean;
    }
  | {
      type: 'POWER_SIPHON_REPLACE';
      actorId: string;
      stolenPowerUp: PowerUpInstance;
      fromPlayerId: string;
      sourceCard?: CardInstance;
    }
  | {
      type: 'EXILE_EXCESS_POWERUP';
      actorId: string;
    }
  | {
      type: 'TIME_THIEF_PICK';
      actorId: string;
      afflictedPlayerIds: string[];
      validTargetIds: string[];
    }
  | {
      type: 'WIRE_CUTTER_DISCARD';
      actorId: string;
      mode: 'REACTION' | 'ATTACHED';
    }
  | {
      type: 'SLEIGHT_SWAP_PICK';
      actorId: string;
    };

export interface EngineCallbacks {
  onStateChange?: () => void;
  onDeckReshuffled?: (count: number, message: string) => void;
  onPowerUpTriggered?: (
    playerId: string,
    powerUpId: PowerUpId,
    label: string,
    exiled?: boolean,
    edition?: PowerUpEdition
  ) => void;
  onBanner?: (
    message: string,
    tone: 'info' | 'danger' | 'defense' | 'action' | 'system' | 'booster'
  ) => void;
}

export interface ServerGameState {
  roomCode: string;
  phase: GamePhase;
  settings: RoomSettings;
  players: ServerPlayer[];
  turnOrder: string[];
  currentTurnIndex: number;
  turnDirection: 1 | -1;
  deckConfig: DeckConfig;
  drawPile: CardInstance[];
  discardPile: CardInstance[];
  powerUpPile: PowerUpInstance[];
  exiledPowerUps: PowerUpInstance[];
  monochromeActive: boolean;
  excessExileQueue: string[];
  actionStack: ActionStackEntry[];
  reactionDeadline: number | null;
  reactionDurationMs: number;
  turnDeadline: number | null;
  reactionEligiblePlayerIds: string[];
  reactionAcceptedIds: string[];
  pendingChoice: InternalPendingChoice | null;
  drawQueue: QueuedDraw[];
  packQueue: QueuedPack[];
  bombQueue: QueuedBombAttack[];
  pendingEndTurn: boolean;
  revealedHands: Record<string, string[]>;
  winnerId: string | null;
  logs: CombatLogEntry[];
  nextIdCounter: number;
  rng: () => number;
  callbacks: EngineCallbacks;
}

export interface EngineActionResult {
  ok: boolean;
  error?: string;
}

export function shuffleArray<T>(arr: T[], rng: () => number = Math.random): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createRoomState(
  roomCode: string,
  callbacks: EngineCallbacks = {},
  rng: () => number = Math.random
): ServerGameState {
  const settings: RoomSettings = { ...DEFAULT_ROOM_SETTINGS };
  return {
    roomCode,
    phase: 'LOBBY',
    settings,
    players: [],
    turnOrder: [],
    currentTurnIndex: 0,
    turnDirection: 1,
    deckConfig: createDefaultDeckConfig(settings.gameMode),
    drawPile: [],
    discardPile: [],
    powerUpPile: [],
    exiledPowerUps: [],
    monochromeActive: false,
    excessExileQueue: [],
    actionStack: [],
    reactionDeadline: null,
    reactionDurationMs: settings.reactionTimerSec * 1000,
    turnDeadline: null,
    reactionEligiblePlayerIds: [],
    reactionAcceptedIds: [],
    pendingChoice: null,
    drawQueue: [],
    packQueue: [],
    bombQueue: [],
    pendingEndTurn: false,
    revealedHands: {},
    winnerId: null,
    logs: [],
    nextIdCounter: 1,
    rng,
    callbacks,
  };
}

function nextUid(state: ServerGameState, prefix: string): string {
  return `${prefix}_${state.nextIdCounter++}`;
}

export function addLog(
  state: ServerGameState,
  text: string,
  tone: CombatLogEntry['tone'] = 'info'
): void {
  state.logs.push({
    id: nextUid(state, 'log'),
    timestamp: Date.now(),
    text,
    tone,
  });
  if (state.logs.length > 100) {
    state.logs.splice(0, state.logs.length - 100);
  }
}

export function getPlayer(
  state: ServerGameState,
  playerId: string | null | undefined
): ServerPlayer | undefined {
  if (!playerId) return undefined;
  return state.players.find((p) => p.id === playerId);
}

export function getAlivePlayers(state: ServerGameState): ServerPlayer[] {
  return state.players.filter((p) => p.alive);
}

export function getActivePlayerId(state: ServerGameState): string | null {
  if (state.turnOrder.length === 0 || state.phase === 'LOBBY') return null;
  return state.turnOrder[state.currentTurnIndex] ?? null;
}

export function isChaosMode(state: ServerGameState): boolean {
  return state.settings.gameMode === 'CHAOS';
}

export function getMaxPowerUpSlots(
  state: ServerGameState,
  player: ServerPlayer | undefined
): number {
  if (!player || !isChaosMode(state)) return 3;
  return 3 + player.powerUps.filter((p) => p.edition === 'NEGATIVE').length;
}

export function getEffectivePowerUpCount(
  state: ServerGameState,
  player: ServerPlayer | undefined,
  targetId: PowerUpId
): number {
  if (!player || !isChaosMode(state)) return 0;
  let count = 0;
  for (let i = 0; i < player.powerUps.length; i++) {
    const inst = player.powerUps[i];
    if (inst.id === targetId) {
      count += 1;
    } else if (
      inst.id === 'MIMIC' &&
      i > 0 &&
      player.powerUps[i - 1].id === targetId
    ) {
      count += 1;
    }
  }
  return count;
}

export function hasPowerUp(
  state: ServerGameState,
  player: ServerPlayer | undefined,
  targetId: PowerUpId
): boolean {
  return getEffectivePowerUpCount(state, player, targetId) > 0;
}

function queueExcessCheckIfNeeded(
  state: ServerGameState,
  player: ServerPlayer | undefined
): void {
  if (!player || !player.alive || !isChaosMode(state)) return;
  if (
    player.powerUps.length > getMaxPowerUpSlots(state, player) &&
    !state.excessExileQueue.includes(player.id)
  ) {
    state.excessExileQueue.push(player.id);
  }
}

function emitPowerUpTrigger(
  state: ServerGameState,
  player: ServerPlayer,
  powerUpId: PowerUpId,
  customLabel?: string,
  exiled = false,
  explicitInstance?: PowerUpInstance
): void {
  const inst =
    explicitInstance ?? player.powerUps.find((p) => p.id === powerUpId);
  const label = customLabel ?? POWER_UP_METADATA[powerUpId].callout;
  state.callbacks.onPowerUpTriggered?.(
    player.id,
    powerUpId,
    label,
    exiled,
    inst?.edition
  );

  // MONOCHROME Edition: whenever a MONOCHROME Power-Up triggers its own ability, immediately draw +2 cards!
  // Re-entrancy guard prevents infinite loops.
  if (
    !state.monochromeActive &&
    isChaosMode(state) &&
    player.alive &&
    customLabel !== 'EXILED!'
  ) {
    const firingMono: PowerUpInstance[] = [];
    if (inst && inst.edition === 'MONOCHROME') {
      firingMono.push(inst);
    }
    // If MIMIC itself is MONOCHROME and copied this ability, it also triggers +2!
    if (!explicitInstance && powerUpId !== 'MIMIC') {
      const mimicInst = player.powerUps.find(
        (p, idx) =>
          p.id === 'MIMIC' &&
          p.edition === 'MONOCHROME' &&
          idx > 0 &&
          player.powerUps[idx - 1].id === powerUpId
      );
      if (mimicInst) firingMono.push(mimicInst);
    }
    if (firingMono.length > 0) {
      state.monochromeActive = true;
      try {
        for (const mInst of firingMono) {
          drawTopCard(state, player);
          drawTopCard(state, player);
          state.callbacks.onPowerUpTriggered?.(
            player.id,
            mInst.id,
            'MONOCHROME +2',
            false,
            'MONOCHROME'
          );
          addLog(
            state,
            `MONOCHROME ${POWER_UP_METADATA[mInst.id].name} DREW +2 CARDS FOR ${player.name}!`,
            'booster'
          );
        }
      } finally {
        state.monochromeActive = false;
      }
    }
  }
}

export function consumeOneUsePowerUp(
  state: ServerGameState,
  player: ServerPlayer | undefined,
  targetId: PowerUpId
): PowerUpId | null {
  if (!player || !isChaosMode(state)) return null;
  const mimicIdx = player.powerUps.findIndex(
    (inst, idx) =>
      inst.id === 'MIMIC' &&
      idx > 0 &&
      player.powerUps[idx - 1].id === targetId
  );
  if (mimicIdx !== -1) {
    const [removed] = player.powerUps.splice(mimicIdx, 1);
    state.exiledPowerUps.push(removed);
    emitPowerUpTrigger(state, player, 'MIMIC', 'COPIED!', true, removed);
    addLog(
      state,
      `${player.name}'S MIMIC COPIED ${POWER_UP_METADATA[targetId].name} AND WAS EXILED!`,
      'booster'
    );
    queueExcessCheckIfNeeded(state, player);
    return 'MIMIC';
  }

  const idx = player.powerUps.findIndex((inst) => inst.id === targetId);
  if (idx !== -1) {
    const [removed] = player.powerUps.splice(idx, 1);
    state.exiledPowerUps.push(removed);
    emitPowerUpTrigger(state, player, targetId, undefined, true, removed);
    addLog(
      state,
      `${player.name}'S ${POWER_UP_METADATA[targetId].name} TRIGGERED AND WAS EXILED!`,
      'booster'
    );
    queueExcessCheckIfNeeded(state, player);
    return targetId;
  }
  return null;
}

export function getNextAlivePlayerId(
  state: ServerGameState,
  fromPlayerId: string
): string | null {
  const targets = getNextNAlivePlayerIds(state, fromPlayerId, 1);
  return targets[0] ?? null;
}

export function getNextNAlivePlayerIds(
  state: ServerGameState,
  fromPlayerId: string,
  count: number
): string[] {
  const n = state.turnOrder.length;
  if (n === 0 || count <= 0) return [];
  const startIdx = state.turnOrder.indexOf(fromPlayerId);
  if (startIdx === -1) return [];

  const result: string[] = [];
  for (let step = 1; step <= n && result.length < count; step++) {
    const idx = (((startIdx + step * state.turnDirection) % n) + n) % n;
    const candidateId = state.turnOrder[idx];
    const candidate = getPlayer(state, candidateId);
    if (candidate && candidate.alive && candidate.id !== fromPlayerId) {
      result.push(candidate.id);
    }
  }
  return result;
}

export function addPlayer(
  state: ServerGameState,
  opts: {
    name: string;
    socketId: string | null;
    token: string;
    isBot?: boolean;
  }
): { ok: boolean; player?: ServerPlayer; error?: string } {
  if (state.phase !== 'LOBBY') {
    return { ok: false, error: 'MATCH ALREADY IN PROGRESS' };
  }
  if (state.players.length >= state.settings.maxPlayers) {
    return {
      ok: false,
      error: `ROOM IS FULL (MAX ${state.settings.maxPlayers} PLAYERS)`,
    };
  }
  const cleanName = opts.name.trim().slice(0, 16) || 'PLAYER';
  const isHost = state.players.length === 0;
  const player: ServerPlayer = {
    id: nextUid(state, opts.isBot ? 'bot' : 'p'),
    token: opts.token,
    socketId: opts.socketId,
    name: cleanName.toUpperCase(),
    isBot: Boolean(opts.isBot),
    isHost,
    alive: true,
    connected: true,
    hand: [],
    skipDraw: false,
    blocked: false,
    smokeScreened: false,
    minimalistShield: false,
    fortifyCharges: 0,
    attachedTimeBomb: null,
    powerUps: [],
    quickDrawUsedThisTurn: false,
    proactivePlaysThisTurn: 0,
    cardsPlayedThisTurn: 0,
    playedBombThisTurn: false,
    turnsWithoutBomb: 0,
    bypassUsedThisTurn: 0,
    wireCutterUsedThisTurn: false,
    sleightUsedThisTurn: false,
    chaosCoreTurns: 0,
  };
  state.players.push(player);
  addLog(state, `${player.name} ENTERED THE ARENA`, 'system');
  return { ok: true, player };
}

export function removePlayerInLobby(
  state: ServerGameState,
  playerId: string
): boolean {
  if (state.phase !== 'LOBBY') return false;
  const idx = state.players.findIndex((p) => p.id === playerId);
  if (idx === -1) return false;
  const [removed] = state.players.splice(idx, 1);
  addLog(state, `${removed.name} LEFT THE LOBBY`, 'system');
  if (removed.isHost && state.players.length > 0) {
    const nextHuman = state.players.find((p) => !p.isBot) ?? state.players[0];
    nextHuman.isHost = true;
  }
  return true;
}

export function updateRoomSettings(
  state: ServerGameState,
  patch: Partial<RoomSettings>
): EngineActionResult {
  if (state.phase !== 'LOBBY') {
    return { ok: false, error: 'CAN ONLY EDIT SETTINGS IN LOBBY' };
  }
  const next: RoomSettings = { ...state.settings };

  if (patch.gameMode !== undefined) {
    if (patch.gameMode !== 'CLASSIC' && patch.gameMode !== 'CHAOS') {
      return { ok: false, error: 'INVALID GAME MODE' };
    }
    next.gameMode = patch.gameMode;
  }

  if (patch.maxPlayers !== undefined) {
    const mp = Number(patch.maxPlayers);
    if (!Number.isInteger(mp) || mp < 2 || mp > 8) {
      return { ok: false, error: 'MAX PLAYERS MUST BE BETWEEN 2 AND 8' };
    }
    if (mp < state.players.length) {
      return {
        ok: false,
        error: `CANNOT SET MAX PLAYERS BELOW CURRENT COUNT (${state.players.length})`,
      };
    }
    next.maxPlayers = mp;
  }

  if (patch.reactionTimerSec !== undefined) {
    const rt = Number(patch.reactionTimerSec);
    if (!Number.isInteger(rt) || rt < 3 || rt > 30) {
      return { ok: false, error: 'REACTION TIMER MUST BE 3 TO 30 SECONDS' };
    }
    next.reactionTimerSec = rt;
  }

  if (patch.turnTimerSec !== undefined) {
    const tt = Number(patch.turnTimerSec);
    if (!Number.isInteger(tt) || tt < 0 || tt > 120) {
      return { ok: false, error: 'INVALID TURN TIMER' };
    }
    next.turnTimerSec = tt;
  }

  if (patch.editionRate !== undefined) {
    const validRates: EditionRate[] = ['OFF', 'STANDARD', 'HIGH', 'ALL'];
    if (!validRates.includes(patch.editionRate)) {
      return { ok: false, error: 'INVALID EDITION RATE' };
    }
    next.editionRate = patch.editionRate;
  }

  const modeChanged = next.gameMode !== state.settings.gameMode;
  state.settings = next;
  state.reactionDurationMs = next.reactionTimerSec * 1000;

  if (modeChanged) {
    if (next.gameMode === 'CLASSIC') {
      for (const type of ALL_CARD_TYPES) {
        if (isBoosterCardType(type)) state.deckConfig[type] = 0;
      }
    } else {
      for (const type of ALL_CARD_TYPES) {
        if (isBoosterCardType(type) && state.deckConfig[type] === 0) {
          state.deckConfig[type] = CARD_METADATA[type].defaultCount;
        }
      }
    }
  }

  return { ok: true };
}

export function updateDeckConfig(
  state: ServerGameState,
  deckConfig: DeckConfig
): EngineActionResult {
  if (state.phase !== 'LOBBY') {
    return { ok: false, error: 'CAN ONLY EDIT DECK IN LOBBY' };
  }
  const sanitized = {} as DeckConfig;
  for (const type of ALL_CARD_TYPES) {
    const raw = Number(deckConfig[type] ?? 0);
    if (!Number.isInteger(raw) || raw < 0 || raw > 99) {
      return { ok: false, error: `INVALID COUNT FOR ${type}` };
    }
    if (state.settings.gameMode === 'CLASSIC' && isBoosterCardType(type)) {
      sanitized[type] = 0;
    } else {
      sanitized[type] = raw;
    }
  }
  state.deckConfig = sanitized;
  return { ok: true };
}

export function applyAutoScaleDeck(state: ServerGameState): EngineActionResult {
  if (state.phase !== 'LOBBY') {
    return { ok: false, error: 'CAN ONLY SCALE DECK IN LOBBY' };
  }
  const targetPlayers = Math.max(state.players.length, 4);
  state.deckConfig = autoScaleDeckConfig(targetPlayers, state.settings.gameMode);
  return { ok: true };
}

function resetTurnDeadline(state: ServerGameState): void {
  if (
    state.settings.turnTimerSec > 0 &&
    (state.phase === 'ACTION_PHASE' || state.phase === 'PENDING_CHOICE')
  ) {
    state.turnDeadline = Date.now() + state.settings.turnTimerSec * 1000;
  } else {
    state.turnDeadline = null;
  }
}

export function startGame(state: ServerGameState): EngineActionResult {
  if (state.phase !== 'LOBBY' && state.phase !== 'GAME_OVER') {
    return { ok: false, error: 'GAME ALREADY RUNNING' };
  }
  if (state.players.length < 2) {
    return { ok: false, error: 'NEED AT LEAST 2 PLAYERS TO START' };
  }
  if (state.players.length > state.settings.maxPlayers) {
    return {
      ok: false,
      error: `TOO MANY PLAYERS (MAX ${state.settings.maxPlayers})`,
    };
  }

  if (state.settings.gameMode === 'CLASSIC') {
    for (const type of ALL_CARD_TYPES) {
      if (isBoosterCardType(type)) state.deckConfig[type] = 0;
    }
  }

  const validation = validateDeckConfig(
    state.deckConfig,
    state.players.length,
    state.settings.gameMode
  );
  if (!validation.valid) {
    return { ok: false, error: validation.errors[0] };
  }

  const fullDeck: CardInstance[] = [];
  for (const type of ALL_CARD_TYPES) {
    const count = state.deckConfig[type] ?? 0;
    for (let i = 0; i < count; i++) {
      fullDeck.push({ id: nextUid(state, 'c'), type });
    }
  }

  shuffleArray(fullDeck, state.rng);

  for (const player of state.players) {
    player.alive = true;
    player.skipDraw = false;
    player.blocked = false;
    player.smokeScreened = false;
    player.minimalistShield = false;
    player.fortifyCharges = 0;
    player.attachedTimeBomb = null;
    player.hand = [];
    player.powerUps = [];
    player.quickDrawUsedThisTurn = false;
    player.proactivePlaysThisTurn = 0;
    player.cardsPlayedThisTurn = 0;
    player.playedBombThisTurn = false;
    player.turnsWithoutBomb = 0;
    player.bypassUsedThisTurn = 0;
    player.wireCutterUsedThisTurn = false;
    player.sleightUsedThisTurn = false;
    player.chaosCoreTurns = 0;
    for (let i = 0; i < 5; i++) {
      const dealt = fullDeck.shift();
      if (dealt) player.hand.push(dealt);
    }
  }

  state.drawPile = fullDeck;
  state.discardPile = [];
  state.powerUpPile =
    state.settings.gameMode === 'CHAOS'
      ? shuffleArray(
          ALL_POWER_UP_IDS.map((id) => makePowerUp(id, 'BASE')),
          state.rng
        )
      : [];
  state.exiledPowerUps = [];
  state.excessExileQueue = [];
  state.monochromeActive = false;
  state.actionStack = [];
  state.reactionDeadline = null;
  state.reactionDurationMs = state.settings.reactionTimerSec * 1000;
  state.reactionEligiblePlayerIds = [];
  state.reactionAcceptedIds = [];
  state.pendingChoice = null;
  state.drawQueue = [];
  state.packQueue = [];
  state.bombQueue = [];
  state.pendingEndTurn = false;
  state.revealedHands = {};
  state.winnerId = null;
  state.turnDirection = 1;
  state.turnOrder = shuffleArray(
    state.players.map((p) => p.id),
    state.rng
  );
  state.currentTurnIndex = 0;
  state.phase = 'ACTION_PHASE';
  resetTurnDeadline(state);

  const first = getPlayer(state, state.turnOrder[0]);
  addLog(
    state,
    `MATCH STARTED (${state.settings.gameMode} MODE)! ${first?.name ?? 'PLAYER'} TAKES THE FIRST TURN.`,
    'system'
  );
  state.callbacks.onBanner?.(`${state.settings.gameMode} MODE - LIVE!`, 'system');
  return { ok: true };
}

export function ensureDrawPileAvailable(state: ServerGameState): boolean {
  if (state.drawPile.length > 0) return true;
  if (state.discardPile.length > 0) {
    const count = state.discardPile.length;
    state.drawPile.push(...state.discardPile);
    state.discardPile = [];
    shuffleArray(state.drawPile, state.rng);
    const msg = `DECK RESHUFFLED (${count} CARDS RECYCLED)`;
    addLog(state, msg, 'system');
    state.callbacks.onDeckReshuffled?.(count, msg);
    state.callbacks.onBanner?.(msg, 'system');
    return true;
  }
  addLog(state, 'NO CARDS LEFT TO DRAW', 'info');
  state.callbacks.onBanner?.('NO CARDS LEFT TO DRAW', 'info');
  return false;
}

function drawTopCard(state: ServerGameState, player: ServerPlayer): boolean {
  if (!ensureDrawPileAvailable(state)) return false;
  const drawn = state.drawPile.shift();
  if (!drawn) return false;
  player.hand.push(drawn);
  return true;
}

function drawRandomFromDiscard(
  state: ServerGameState,
  player: ServerPlayer
): boolean {
  if (state.discardPile.length === 0) return false;
  const pickIdx = Math.floor(state.rng() * state.discardPile.length);
  const [card] = state.discardPile.splice(pickIdx, 1);
  player.hand.push(card);
  return true;
}

function checkWinCondition(state: ServerGameState): boolean {
  const alive = getAlivePlayers(state);
  if (alive.length <= 1) {
    state.winnerId = alive[0]?.id ?? null;
    state.phase = 'GAME_OVER';
    state.actionStack = [];
    state.reactionDeadline = null;
    state.turnDeadline = null;
    state.reactionEligiblePlayerIds = [];
    state.reactionAcceptedIds = [];
    state.pendingChoice = null;
    state.drawQueue = [];
    state.packQueue = [];
    state.bombQueue = [];
    state.pendingEndTurn = false;
    if (alive[0]) {
      addLog(state, `${alive[0].name} SURVIVED AND WINS THE MATCH!`, 'system');
      state.callbacks.onBanner?.(`${alive[0].name} WINS!`, 'system');
    } else {
      addLog(state, 'ALL PLAYERS ELIMINATED - DRAW!', 'danger');
    }
    return true;
  }
  return false;
}

function openReactionWindow(
  state: ServerGameState,
  eligibleIds: string[],
  customDurationMs?: number
): void {
  const uniqueAlive = Array.from(
    new Set(
      eligibleIds.filter((id) => {
        const p = getPlayer(state, id);
        return Boolean(p && p.alive);
      })
    )
  );
  if (uniqueAlive.length === 0) {
    resolveActionStack(state);
    return;
  }
  const dur = customDurationMs ?? state.settings.reactionTimerSec * 1000;
  state.phase = 'REACTION_PHASE';
  state.reactionEligiblePlayerIds = uniqueAlive;
  state.reactionAcceptedIds = [];
  state.reactionDurationMs = dur;
  state.reactionDeadline = Date.now() + dur;
  state.turnDeadline = null;
}

function getOtherAliveIds(state: ServerGameState, excludeId: string): string[] {
  return getAlivePlayers(state)
    .filter((p) => p.id !== excludeId)
    .map((p) => p.id);
}

function getDonationValidTargets(
  state: ServerGameState,
  actorId: string
): string[] {
  return getAlivePlayers(state)
    .filter((p) => {
      if (p.id === actorId) return false;
      if (hasPowerUp(state, p, 'PHANTOM_SHROUD') && p.hand.length <= 3) {
        return false;
      }
      return true;
    })
    .map((p) => p.id);
}

function getPowerSiphonTargets(
  state: ServerGameState,
  actorId: string
): Array<{ playerId: string; powerUps: PowerUpInstance[] }> {
  return getAlivePlayers(state)
    .filter(
      (p) =>
        p.id !== actorId &&
        p.powerUps.length > 0 &&
        !hasPowerUp(state, p, 'FORTIFY')
    )
    .map((p) => ({
      playerId: p.id,
      powerUps: p.powerUps.map((u) => ({ ...u })),
    }));
}

const AGGRESSIVE_POLYCHROME_CARDS = new Set<CardType>([
  'BOMB',
  'TIME_BOMB',
  'SKIP',
  'BLOCK',
  'GRAB',
  'DONATION',
  'REVEAL',
  'BURN',
  'POWER_SIPHON',
]);

function triggerPolychromeOnAggression(
  state: ServerGameState,
  attackerId: string | null | undefined,
  targetId: string | null | undefined,
  threatCardType: CardType
): void {
  if (!isChaosMode(state) || !attackerId || !targetId || attackerId === targetId) {
    return;
  }
  if (!AGGRESSIVE_POLYCHROME_CARDS.has(threatCardType)) return;
  const attacker = getPlayer(state, attackerId);
  const target = getPlayer(state, targetId);
  if (!attacker || !attacker.alive || !target || !target.alive) return;

  const polyInstances = target.powerUps.filter((p) => p.edition === 'POLYCHROME');
  if (polyInstances.length === 0) return;

  for (const poly of polyInstances) {
    state.callbacks.onPowerUpTriggered?.(
      target.id,
      poly.id,
      'POLYCHROME!',
      false,
      'POLYCHROME'
    );
    if (attacker.hand.length === 0) continue;
    let candidates = attacker.hand.map((c, idx) => ({ c, idx }));
    if (hasPowerUp(state, attacker, 'KEVLAR_POCKET')) {
      const nonProtected = candidates.filter(
        (x) =>
          x.c.type !== 'DEFUSE' &&
          x.c.type !== 'BOMB' &&
          x.c.type !== 'TIME_BOMB'
      );
      if (nonProtected.length > 0) {
        candidates = nonProtected;
      } else {
        emitPowerUpTrigger(state, attacker, 'KEVLAR_POCKET');
        continue;
      }
    }
    const pick = candidates[Math.floor(state.rng() * candidates.length)];
    const [discarded] = attacker.hand.splice(pick.idx, 1);
    state.discardPile.push(discarded);
    addLog(
      state,
      `POLYCHROME ${POWER_UP_METADATA[poly.id].name} FORCED ${attacker.name} TO DISCARD 1 RANDOM CARD!`,
      'booster'
    );
  }
}

function triggerVolatileCoreForAll(state: ServerGameState): void {
  if (!isChaosMode(state)) return;
  for (const p of getAlivePlayers(state)) {
    const vc = getEffectivePowerUpCount(state, p, 'VOLATILE_CORE');
    if (vc > 0) {
      for (let i = 0; i < vc; i++) drawTopCard(state, p);
      emitPowerUpTrigger(state, p, 'VOLATILE_CORE');
      addLog(state, `VOLATILE CORE DREW ${vc} CARD(S) FOR ${p.name}!`, 'booster');
    }
  }
}

function triggerRecyclerIfNeeded(
  state: ServerGameState,
  player: ServerPlayer
): void {
  const rc = getEffectivePowerUpCount(state, player, 'RECYCLER');
  if (rc <= 0) return;
  const interval = rc >= 2 ? 2 : 3;
  if (
    player.cardsPlayedThisTurn > 0 &&
    player.cardsPlayedThisTurn % interval === 0 &&
    state.discardPile.length > 0
  ) {
    const bottom = state.discardPile.shift()!;
    player.hand.push(bottom);
    emitPowerUpTrigger(state, player, 'RECYCLER');
    addLog(
      state,
      `RECYCLER PULLED 1 CARD FROM BOTTOM OF DISCARD FOR ${player.name}!`,
      'booster'
    );
  }
}

function pushToStackAndOpenReaction(
  state: ServerGameState,
  entry: ActionStackEntry,
  customDurationMs?: number
): void {
  state.actionStack.push(entry);
  if (entry.targetId && !entry.isGlobal) {
    triggerPolychromeOnAggression(
      state,
      entry.actorId,
      entry.targetId,
      entry.card.type
    );
  }
  if (entry.card.type === 'BOMB' || entry.card.type === 'TIME_BOMB') {
    openReactionWindow(
      state,
      entry.targetId ? [entry.targetId] : [],
      customDurationMs
    );
  } else if (entry.isGlobal) {
    openReactionWindow(
      state,
      getOtherAliveIds(state, entry.actorId),
      customDurationMs
    );
  } else if (entry.targetId) {
    openReactionWindow(state, [entry.targetId], customDurationMs);
  } else {
    openReactionWindow(
      state,
      getOtherAliveIds(state, entry.actorId),
      customDurationMs
    );
  }
}

export function reorderPowerUps(
  state: ServerGameState,
  playerId: string,
  fromIndex: number,
  toIndex: number
): EngineActionResult {
  if (!isChaosMode(state)) {
    return { ok: false, error: 'POWER-UPS DISABLED IN CLASSIC MODE' };
  }
  if (state.phase === 'LOBBY' || state.phase === 'GAME_OVER') {
    return { ok: false, error: 'CANNOT REORDER OUTSIDE MATCH' };
  }
  const player = getPlayer(state, playerId);
  if (!player || !player.alive) {
    return { ok: false, error: 'PLAYER NOT ALIVE' };
  }
  if (
    !Number.isInteger(fromIndex) ||
    !Number.isInteger(toIndex) ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= player.powerUps.length ||
    toIndex >= player.powerUps.length
  ) {
    return { ok: false, error: 'INVALID SLOT INDEX' };
  }
  const [moved] = player.powerUps.splice(fromIndex, 1);
  player.powerUps.splice(toIndex, 0, moved);
  return { ok: true };
}

function getTimeBombStartTicks(
  state: ServerGameState,
  caster: ServerPlayer | undefined
): number {
  const sw = getEffectivePowerUpCount(state, caster, 'SHORT_WICK');
  if (sw >= 2) return 1;
  if (sw === 1) return 2;
  return 3;
}

function attachOrAdvanceTimeBomb(
  state: ServerGameState,
  target: ServerPlayer,
  sourcePlayerId: string,
  tbCard: CardInstance,
  customTicks?: number
): void {
  const caster = getPlayer(state, sourcePlayerId);
  const startTicks = customTicks ?? getTimeBombStartTicks(state, caster);
  if (caster && hasPowerUp(state, caster, 'SHORT_WICK') && customTicks === undefined) {
    emitPowerUpTrigger(state, caster, 'SHORT_WICK');
  }

  if (target.attachedTimeBomb) {
    // Second TIME_BOMB reduces timer by 1 immediately (detonating if already at 1!)
    state.discardPile.push(tbCard);
    target.attachedTimeBomb.ticksRemaining -= 1;
    addLog(
      state,
      `SECOND TIME BOMB ACCELERATED ${target.name}'S TIMER TO ${target.attachedTimeBomb.ticksRemaining}!`,
      'danger'
    );
    if (target.attachedTimeBomb.ticksRemaining <= 0) {
      detonateAttachedTimeBomb(state, target);
    }
    return;
  }

  target.attachedTimeBomb = {
    ticksRemaining: startTicks,
    sourcePlayerId,
    card: tbCard,
    chronoSkipCount: 0,
  };
  addLog(
    state,
    `TIME BOMB ATTACHED TO ${target.name} (${startTicks} TURNS)!`,
    'danger'
  );
  state.callbacks.onBanner?.(
    `TIME BOMB ON ${target.name} (${startTicks}T)!`,
    'danger'
  );
}

function detonateAttachedTimeBomb(
  state: ServerGameState,
  victim: ServerPlayer
): void {
  const tb = victim.attachedTimeBomb;
  if (!tb || !victim.alive) return;

  // STASIS_FIELD (1-Use): freeze at 1 turn instead of detonating at 0!
  if (consumeOneUsePowerUp(state, victim, 'STASIS_FIELD')) {
    tb.ticksRemaining = 1;
    addLog(
      state,
      `${victim.name}'S STASIS FIELD FROZE THE TIME BOMB AT 1 TURN!`,
      'booster'
    );
    state.callbacks.onBanner?.(`${victim.name} FROZE TIME BOMB!`, 'booster');
    return;
  }

  // BLAST_VEST (1-Use): survive & shuffle TIME_BOMB into drawPile!
  if (consumeOneUsePowerUp(state, victim, 'BLAST_VEST')) {
    victim.attachedTimeBomb = null;
    state.drawPile.push(tb.card);
    shuffleArray(state.drawPile, state.rng);
    addLog(
      state,
      `${victim.name} SURVIVED TIME BOMB DETONATION WITH BLAST VEST!`,
      'booster'
    );
    state.callbacks.onBanner?.(`${victim.name} SAVED BY BLAST VEST!`, 'booster');
    return;
  }

  // Detonate & eliminate victim!
  victim.attachedTimeBomb = null;
  state.discardPile.push(tb.card);
  addLog(state, `${victim.name}'S TIME BOMB DETONATED!`, 'danger');
  eliminatePlayer(state, victim, tb.sourcePlayerId);
  checkWinCondition(state);
}

/**
 * Counter an attached TIME_BOMB on yourself during your ACTION_PHASE (even while BLOCKED!).
 * Allowed cards: DEFUSE (destroys), BOMB (destroys), or TIME_BOMB (passes fresh 3-turn bomb to next alive player).
 */
export function counterAttachedTimeBomb(
  state: ServerGameState,
  playerId: string,
  cardId: string
): EngineActionResult {
  if (state.phase !== 'ACTION_PHASE') {
    return { ok: false, error: 'CAN ONLY CLEAR ATTACHED TIME BOMB IN ACTION PHASE' };
  }
  if (getActivePlayerId(state) !== playerId) {
    return { ok: false, error: 'NOT YOUR TURN' };
  }
  const player = getPlayer(state, playerId);
  if (!player || !player.alive || !player.attachedTimeBomb) {
    return { ok: false, error: 'NO ATTACHED TIME BOMB ON YOU' };
  }
  const cardIdx = player.hand.findIndex((c) => c.id === cardId);
  if (cardIdx === -1) return { ok: false, error: 'CARD NOT IN HAND' };
  const card = player.hand[cardIdx];

  if (card.type !== 'DEFUSE' && card.type !== 'BOMB' && card.type !== 'TIME_BOMB') {
    return {
      ok: false,
      error: 'ONLY DEFUSE, BOMB, OR TIME BOMB CAN CLEAR AN ATTACHED TIME BOMB',
    };
  }

  const attached = player.attachedTimeBomb;
  player.hand.splice(cardIdx, 1);
  player.attachedTimeBomb = null;
  player.cardsPlayedThisTurn += 1;

  if (card.type === 'DEFUSE') {
    state.discardPile.push(attached.card, card);
    addLog(state, `${player.name} DEFUSED THEIR ATTACHED TIME BOMB!`, 'defense');
    triggerScavengerIfOwned(state, player);
    triggerInsuranceIfOwned(state, player);
    triggerSecondWindIfOwned(state, player);
    triggerRecyclerIfNeeded(state, player);
    return { ok: true };
  }

  if (card.type === 'BOMB') {
    player.playedBombThisTurn = true;
    state.discardPile.push(attached.card, card);
    addLog(
      state,
      `${player.name} DESTROYED THEIR ATTACHED TIME BOMB WITH A BOMB!`,
      'defense'
    );
    triggerBlastShieldIfOwned(state, player);
    triggerSecondWindIfOwned(state, player);
    triggerRecyclerIfNeeded(state, player);
    return { ok: true };
  }

  // TIME_BOMB transfers a fresh Time Bomb to next alive player!
  state.discardPile.push(attached.card);
  const nextTargetId = getNextAlivePlayerId(state, playerId);
  if (!nextTargetId) {
    state.discardPile.push(card);
    return { ok: true };
  }
  const targetPlayer = getPlayer(state, nextTargetId);
  addLog(
    state,
    `${player.name} TRANSFERRED A FRESH TIME BOMB TO ${targetPlayer?.name}!`,
    'danger'
  );
  triggerSecondWindIfOwned(state, player);
  triggerVolatileCoreForAll(state);
  triggerRecyclerIfNeeded(state, player);

  let customDur: number | undefined;
  if (hasPowerUp(state, player, 'SHORT_FUSE')) {
    customDur = Math.max(2, Math.floor(state.settings.reactionTimerSec / 2)) * 1000;
    emitPowerUpTrigger(state, player, 'SHORT_FUSE');
  }
  pushToStackAndOpenReaction(
    state,
    {
      id: nextUid(state, 'stk'),
      card,
      actorId: playerId,
      targetId: nextTargetId,
      source: 'PLAY',
      isGlobal: false,
    },
    customDur
  );
  return { ok: true };
}

/**
 * Unified Active Power-Up trigger: WIRE_CUTTER, SLEIGHT_OF_HAND, TIME_THIEF.
 */
export function activatePowerUp(
  state: ServerGameState,
  playerId: string,
  powerUpId: PowerUpId
): EngineActionResult {
  if (!isChaosMode(state)) {
    return { ok: false, error: 'POWER-UPS DISABLED IN CLASSIC MODE' };
  }
  const player = getPlayer(state, playerId);
  if (!player || !player.alive) return { ok: false, error: 'PLAYER NOT ALIVE' };
  if (!hasPowerUp(state, player, powerUpId)) {
    return { ok: false, error: 'YOU DO NOT HAVE THIS POWER-UP' };
  }

  if (powerUpId === 'WIRE_CUTTER') {
    if (player.wireCutterUsedThisTurn) {
      return { ok: false, error: 'WIRE CUTTER ALREADY USED THIS TURN' };
    }
    if (player.hand.length < 2) {
      return { ok: false, error: 'NEED AT LEAST 2 CARDS IN HAND FOR WIRE CUTTER' };
    }
    // Valid during REACTION_PHASE vs BOMB/TIME_BOMB OR ACTION_PHASE while afflicted by TIME_BOMB (even while BLOCKED!)
    if (state.phase === 'REACTION_PHASE' && state.actionStack.length > 0) {
      const root = getRootThreat(state.actionStack);
      const top = state.actionStack[state.actionStack.length - 1];
      if (
        (root?.card.type === 'BOMB' || root?.card.type === 'TIME_BOMB') &&
        top.targetId === playerId
      ) {
        state.phase = 'PENDING_CHOICE';
        state.pendingChoice = {
          type: 'WIRE_CUTTER_DISCARD',
          actorId: playerId,
          mode: 'REACTION',
        };
        resetTurnDeadline(state);
        return { ok: true };
      }
      return {
        ok: false,
        error: 'WIRE CUTTER ONLY WORKS AGAINST BOMB OR TIME BOMB',
      };
    }
    if (
      state.phase === 'ACTION_PHASE' &&
      getActivePlayerId(state) === playerId &&
      player.attachedTimeBomb
    ) {
      state.phase = 'PENDING_CHOICE';
      state.pendingChoice = {
        type: 'WIRE_CUTTER_DISCARD',
        actorId: playerId,
        mode: 'ATTACHED',
      };
      resetTurnDeadline(state);
      return { ok: true };
    }
    return {
      ok: false,
      error: 'NO ACTIVE BOMB OR ATTACHED TIME BOMB TO DEFUSE',
    };
  }

  if (powerUpId === 'SLEIGHT_OF_HAND') {
    if (state.phase !== 'ACTION_PHASE' || getActivePlayerId(state) !== playerId) {
      return { ok: false, error: 'ACTIVATE SLEIGHT OF HAND DURING YOUR ACTION PHASE' };
    }
    if (player.sleightUsedThisTurn) {
      return { ok: false, error: 'SLEIGHT OF HAND ALREADY USED THIS TURN' };
    }
    if (state.discardPile.length === 0 || player.hand.length === 0) {
      return { ok: false, error: 'NEED CARDS IN HAND AND DISCARD PILE' };
    }
    state.phase = 'PENDING_CHOICE';
    state.pendingChoice = {
      type: 'SLEIGHT_SWAP_PICK',
      actorId: playerId,
    };
    resetTurnDeadline(state);
    return { ok: true };
  }

  if (powerUpId === 'TIME_THIEF') {
    if (state.phase !== 'ACTION_PHASE' || getActivePlayerId(state) !== playerId) {
      return { ok: false, error: 'ACTIVATE TIME THIEF DURING YOUR ACTION PHASE' };
    }
    const afflicted = getAlivePlayers(state)
      .filter((p) => p.attachedTimeBomb !== null)
      .map((p) => p.id);
    const opponents = getOtherAliveIds(state, playerId);
    if (afflicted.length === 0 || opponents.length === 0) {
      return { ok: false, error: 'NO ATTACHED TIME BOMB TO STEAL' };
    }
    state.phase = 'PENDING_CHOICE';
    state.pendingChoice = {
      type: 'TIME_THIEF_PICK',
      actorId: playerId,
      afflictedPlayerIds: afflicted,
      validTargetIds: opponents,
    };
    resetTurnDeadline(state);
    return { ok: true };
  }

  return { ok: false, error: 'THIS POWER-UP IS PASSIVE' };
}

export function playCard(
  state: ServerGameState,
  playerId: string,
  cardId: string,
  targetId?: string,
  siphonPowerUpId?: PowerUpId
): EngineActionResult {
  if (state.phase !== 'ACTION_PHASE') {
    return { ok: false, error: 'CAN ONLY PLAY CARDS IN ACTION PHASE' };
  }
  const activeId = getActivePlayerId(state);
  if (activeId !== playerId) {
    return { ok: false, error: 'NOT YOUR TURN' };
  }
  const player = getPlayer(state, playerId);
  if (!player || !player.alive) {
    return { ok: false, error: 'PLAYER NOT ALIVE' };
  }
  const cardIdx = player.hand.findIndex((c) => c.id === cardId);
  if (cardIdx === -1) {
    return { ok: false, error: 'CARD NOT IN HAND' };
  }
  const card = player.hand[cardIdx];

  if (!isChaosMode(state) && isBoosterCardType(card.type)) {
    return { ok: false, error: 'BOOSTER CARDS ARE DISABLED IN CLASSIC MODE' };
  }

  // DEFUSE in ACTION_PHASE clears an attached TIME_BOMB on self (even while BLOCKED!)
  if (card.type === 'DEFUSE') {
    if (player.attachedTimeBomb) {
      return counterAttachedTimeBomb(state, playerId, cardId);
    }
    return { ok: false, error: 'DEFUSE CAN ONLY BE PLAYED AS A REACTION OR TO CLEAR AN ATTACHED TIME BOMB' };
  }

  // If BLOCKED and holding an attached TIME_BOMB, BOMB or TIME_BOMB clears it!
  if (
    player.blocked &&
    player.attachedTimeBomb &&
    (card.type === 'BOMB' || card.type === 'TIME_BOMB')
  ) {
    return counterAttachedTimeBomb(state, playerId, cardId);
  }

  if (
    hasPowerUp(state, player, 'OVERCLOCK') &&
    player.proactivePlaysThisTurn >= 2
  ) {
    return {
      ok: false,
      error: 'OVERCLOCK LIMIT REACHED (MAX 2 PROACTIVE PLAYS PER TURN)',
    };
  }

  let usedBypass = false;
  if (player.blocked) {
    if (card.type === 'DISABLE') {
      // Allowed for self-cleanse below!
    } else {
      const bypassCap = getEffectivePowerUpCount(state, player, 'BYPASS_CHIP');
      if (player.bypassUsedThisTurn < bypassCap) {
        usedBypass = true;
      } else {
        return {
          ok: false,
          error:
            'BLOCKED - CANNOT INITIATE PLAYS; REACTIONS & TIME BOMB DEFENSES STILL ALLOWED',
        };
      }
    }
  }

  if (card.type === 'DISABLE') {
    if (!player.blocked && !player.skipDraw) {
      return {
        ok: false,
        error: 'DISABLE IS A REACTION CARD (OR CLEARS SKIP/BLOCK ON SELF)',
      };
    }
    player.hand.splice(cardIdx, 1);
    player.proactivePlaysThisTurn += 1;
    player.cardsPlayedThisTurn += 1;
    player.blocked = false;
    player.skipDraw = false;
    state.discardPile.push(card);
    addLog(
      state,
      `${player.name} PLAYED DISABLE TO SELF-CLEANSE STATUS EFFECTS`,
      'defense'
    );
    const silencerCount = getEffectivePowerUpCount(state, player, 'SILENCER');
    if (silencerCount > 0) {
      for (let i = 0; i < silencerCount; i++) drawTopCard(state, player);
      emitPowerUpTrigger(state, player, 'SILENCER');
    }
    triggerRecyclerIfNeeded(state, player);
    return { ok: true };
  }

  if (card.type === 'MIRROR') {
    return { ok: false, error: 'MIRROR CAN ONLY BE PLAYED AS A REACTION' };
  }

  if (
    (card.type === 'JUNKYARD' || card.type === 'SALVAGE') &&
    state.discardPile.length === 0
  ) {
    return { ok: false, error: 'DISCARD PILE IS EMPTY' };
  }

  if (card.type === 'POWER_SIPHON') {
    const siphonTargets = getPowerSiphonTargets(state, playerId);
    if (siphonTargets.length === 0) {
      return { ok: false, error: 'NO OPPONENT HOLDS A POWER-UP TO SIPHON' };
    }
  }

  if (card.type === 'DONATION') {
    const validTargets = getDonationValidTargets(state, playerId);
    if (validTargets.length === 0) {
      return { ok: false, error: 'NO VALID DONATION TARGETS (SHROUDED)' };
    }
    if (targetId && !validTargets.includes(targetId)) {
      return { ok: false, error: 'TARGET IS UNTARGETABLE BY DONATION' };
    }
  }

  const otherAlive = getOtherAliveIds(state, playerId);
  if (card.type === 'REVEAL' && otherAlive.length === 0) {
    return { ok: false, error: 'NO VALID TARGETS' };
  }

  if (usedBypass) {
    player.bypassUsedThisTurn += 1;
    emitPowerUpTrigger(state, player, 'BYPASS_CHIP');
    addLog(state, `${player.name} USED BYPASS CHIP WHILE BLOCKED!`, 'booster');
  }

  player.hand.splice(cardIdx, 1);
  player.proactivePlaysThisTurn += 1;
  player.cardsPlayedThisTurn += 1;
  if (card.type === 'BOMB') {
    player.playedBombThisTurn = true;
  }
  triggerRecyclerIfNeeded(state, player);

  if (card.type === 'POWER_SIPHON') {
    const siphonTargets = getPowerSiphonTargets(state, playerId);
    if (targetId && siphonPowerUpId) {
      const tEntry = siphonTargets.find((t) => t.playerId === targetId);
      if (!tEntry || !tEntry.powerUps.some((u) => u.id === siphonPowerUpId)) {
        player.hand.push(card);
        return { ok: false, error: 'INVALID POWER SIPHON TARGET OR POWER-UP' };
      }
      const targetPlayer = getPlayer(state, targetId);
      addLog(
        state,
        `${player.name} LAUNCHED POWER SIPHON AT ${targetPlayer?.name}'S ${POWER_UP_METADATA[siphonPowerUpId].name}!`,
        'booster'
      );
      pushToStackAndOpenReaction(state, {
        id: nextUid(state, 'stk'),
        card,
        actorId: playerId,
        targetId,
        source: 'PLAY',
        isGlobal: false,
        siphonPowerUpId,
      });
      return { ok: true };
    }
    state.phase = 'PENDING_CHOICE';
    state.pendingChoice = {
      type: 'POWER_SIPHON_PICK',
      actorId: playerId,
      targets: siphonTargets,
      sourceCard: card,
    };
    resetTurnDeadline(state);
    return { ok: true };
  }

  if (card.type === 'DONATION' || card.type === 'REVEAL') {
    const validTargets =
      card.type === 'DONATION'
        ? getDonationValidTargets(state, playerId)
        : otherAlive;

    if (targetId) {
      if (!validTargets.includes(targetId)) {
        player.hand.push(card);
        return { ok: false, error: 'INVALID TARGET PLAYER' };
      }
      const targetPlayer = getPlayer(state, targetId);
      addLog(
        state,
        `${player.name} PLAYED ${CARD_METADATA[card.type].label} ON ${targetPlayer?.name}`,
        'action'
      );
      pushToStackAndOpenReaction(state, {
        id: nextUid(state, 'stk'),
        card,
        actorId: playerId,
        targetId,
        source: 'PLAY',
        isGlobal: false,
      });
      return { ok: true };
    }
    state.phase = 'PENDING_CHOICE';
    state.pendingChoice = {
      type:
        card.type === 'DONATION' ? 'DONATION_PICK_TARGET' : 'REVEAL_PICK_TARGET',
      actorId: playerId,
      validTargetIds: validTargets,
      sourceCard: card,
    };
    resetTurnDeadline(state);
    return { ok: true };
  }

  // Directional aggressive cards: BOMB, TIME_BOMB, SKIP, BLOCK, GRAB, BURN
  if (
    card.type === 'BOMB' ||
    card.type === 'TIME_BOMB' ||
    card.type === 'SKIP' ||
    card.type === 'BLOCK' ||
    card.type === 'GRAB' ||
    card.type === 'BURN'
  ) {
    const nextTargets = getNextNAlivePlayerIds(state, playerId, 2);
    const nextTargetId = nextTargets[0] ?? null;
    if (!nextTargetId) {
      player.hand.push(card);
      return { ok: false, error: 'NO NEXT ALIVE PLAYER' };
    }
    const targetPlayer = getPlayer(state, nextTargetId);
    addLog(
      state,
      `${player.name} LAUNCHED ${CARD_METADATA[card.type].label} AT ${targetPlayer?.name}`,
      card.type === 'BOMB' || card.type === 'TIME_BOMB' ? 'danger' : 'action'
    );

    let customDur: number | undefined;
    if (card.type === 'BOMB' || card.type === 'TIME_BOMB') {
      state.callbacks.onBanner?.(
        `${CARD_METADATA[card.type].label} AT ${targetPlayer?.name}!`,
        'danger'
      );
      triggerVolatileCoreForAll(state);
      if (hasPowerUp(state, player, 'SHORT_FUSE')) {
        const halfSec = Math.max(
          2,
          Math.floor(state.settings.reactionTimerSec / 2)
        );
        customDur = halfSec * 1000;
        emitPowerUpTrigger(state, player, 'SHORT_FUSE');
      }
      // DOUBLE_BARREL (1-Use): BOMB hits next alive player AND the alive player after them sequentially!
      if (
        card.type === 'BOMB' &&
        nextTargets.length >= 2 &&
        consumeOneUsePowerUp(state, player, 'DOUBLE_BARREL')
      ) {
        state.bombQueue.push({
          actorId: playerId,
          targetId: nextTargets[1],
          card: { id: nextUid(state, 'c_db'), type: 'BOMB' },
        });
      }
    }

    pushToStackAndOpenReaction(
      state,
      {
        id: nextUid(state, 'stk'),
        card,
        actorId: playerId,
        targetId: nextTargetId,
        source: 'PLAY',
        isGlobal: false,
      },
      customDur
    );
    return { ok: true };
  }

  // Global cards: UNIVERSAL_DRAW, RESET, SUPPLY_DROP
  if (
    card.type === 'UNIVERSAL_DRAW' ||
    card.type === 'RESET' ||
    card.type === 'SUPPLY_DROP'
  ) {
    addLog(
      state,
      `${player.name} TRIGGERED GLOBAL ${CARD_METADATA[card.type].label}!`,
      card.type === 'SUPPLY_DROP' ? 'booster' : 'danger'
    );
    state.callbacks.onBanner?.(
      `GLOBAL ${CARD_METADATA[card.type].label} TRIGGERED!`,
      card.type === 'SUPPLY_DROP' ? 'booster' : 'action'
    );
    pushToStackAndOpenReaction(state, {
      id: nextUid(state, 'stk'),
      card,
      actorId: playerId,
      targetId: null,
      source: 'PLAY',
      isGlobal: true,
    });
    return { ok: true };
  }

  // Non-targeted utility, draw, & booster pack cards
  addLog(
    state,
    `${player.name} PLAYED ${CARD_METADATA[card.type].label}`,
    isBoosterCardType(card.type) ? 'booster' : 'action'
  );
  pushToStackAndOpenReaction(state, {
    id: nextUid(state, 'stk'),
    card,
    actorId: playerId,
    targetId: null,
    source: 'PLAY',
    isGlobal: false,
  });
  return { ok: true };
}

function triggerSecondWindIfOwned(
  state: ServerGameState,
  player: ServerPlayer
): void {
  const swCount = getEffectivePowerUpCount(state, player, 'SECOND_WIND');
  if (swCount <= 0) return;
  const draws = 2 * swCount;
  let actual = 0;
  for (let i = 0; i < draws; i++) {
    if (drawTopCard(state, player)) actual++;
  }
  if (actual > 0) {
    emitPowerUpTrigger(state, player, 'SECOND_WIND', `+${actual} CARDS!`);
    addLog(
      state,
      `SECOND WIND GRANTED ${player.name} ${actual} CARD(S)!`,
      'booster'
    );
  }
}

function triggerScavengerIfOwned(
  state: ServerGameState,
  player: ServerPlayer
): void {
  const scavCount = getEffectivePowerUpCount(state, player, 'SCAVENGER');
  if (scavCount <= 0) return;
  let salvaged = 0;
  for (let i = 0; i < scavCount; i++) {
    if (drawRandomFromDiscard(state, player)) salvaged++;
  }
  if (salvaged > 0) {
    emitPowerUpTrigger(state, player, 'SCAVENGER');
    addLog(
      state,
      `SCAVENGER PULLED ${salvaged} CARD(S) FROM DISCARD FOR ${player.name}!`,
      'booster'
    );
  }
}

function triggerInsuranceIfOwned(
  state: ServerGameState,
  player: ServerPlayer
): void {
  const ins = getEffectivePowerUpCount(state, player, 'INSURANCE');
  if (ins <= 0) return;
  for (let i = 0; i < ins; i++) {
    state.drawPile.push({ id: nextUid(state, 'c_ins'), type: 'DEFUSE' });
  }
  shuffleArray(state.drawPile, state.rng);
  emitPowerUpTrigger(state, player, 'INSURANCE');
  addLog(
    state,
    `INSURANCE SHUFFLED ${ins} FRESH DEFUSE CARD(S) INTO DRAW PILE!`,
    'booster'
  );
}

function triggerBlastShieldIfOwned(
  state: ServerGameState,
  player: ServerPlayer
): void {
  const bs = getEffectivePowerUpCount(state, player, 'BLAST_SHIELD');
  if (bs <= 0) return;
  for (let i = 0; i < bs; i++) drawTopCard(state, player);
  emitPowerUpTrigger(state, player, 'BLAST_SHIELD', `SHIELD +${bs}!`);
  addLog(
    state,
    `BLAST SHIELD DREW ${bs} CARD(S) FOR ${player.name}!`,
    'booster'
  );
}

/**
 * REACTION_PHASE:
 * Uses getRootThreat(actionStack) so Mirrored BOMBs can ALWAYS be answered with DEFUSE, MIRROR, or BOMB!
 * Strictly NEVER restricted by player.blocked!
 */
export function reactCard(
  state: ServerGameState,
  playerId: string,
  cardId: string
): EngineActionResult {
  if (state.phase !== 'REACTION_PHASE' || state.actionStack.length === 0) {
    return { ok: false, error: 'NO ACTIVE REACTION WINDOW' };
  }
  const player = getPlayer(state, playerId);
  if (!player || !player.alive) {
    return { ok: false, error: 'PLAYER NOT ALIVE' };
  }
  const cardIdx = player.hand.findIndex((c) => c.id === cardId);
  if (cardIdx === -1) {
    return { ok: false, error: 'CARD NOT IN HAND' };
  }
  const card = player.hand[cardIdx];
  const top = state.actionStack[state.actionStack.length - 1];
  const root = getRootThreat(state.actionStack);

  // Case 1: Top of stack is TIME_BOMB (counterable by DEFUSE, MIRROR, BOMB, or TIME_BOMB — never DISABLE)
  if (top.card.type === 'TIME_BOMB') {
    if (top.targetId !== playerId) {
      return { ok: false, error: 'ONLY THE TIME BOMB TARGET CAN REACT' };
    }
    if (card.type === 'DISABLE') {
      return { ok: false, error: 'CANNOT DISABLE A TIME BOMB' };
    }
    if (card.type === 'MIRROR') {
      const attacker = getPlayer(state, top.actorId);
      if (hasPowerUp(state, attacker, 'DEMOLITIONIST')) {
        if (attacker) emitPowerUpTrigger(state, attacker, 'DEMOLITIONIST');
        return {
          ok: false,
          error:
            'DEMOLITIONIST: THIS TIME BOMB CANNOT BE MIRRORED (USE DEFUSE, BOMB, OR TIME BOMB)',
        };
      }
      player.hand.splice(cardIdx, 1);
      addLog(
        state,
        `${player.name} MIRRORED THE TIME BOMB BACK AT ${attacker?.name}!`,
        'defense'
      );
      triggerSecondWindIfOwned(state, player);
      state.actionStack.push({
        id: nextUid(state, 'stk'),
        card,
        actorId: playerId,
        targetId: top.actorId,
        source: 'PLAY',
        isGlobal: false,
      });
      if (card.type === 'MIRROR') {
        triggerPolychromeOnAggression(
          state,
          playerId,
          top.actorId,
          root?.card.type ?? top.card.type
        );
      }
      openReactionWindow(state, [top.actorId]);
      return { ok: true };
    }
    if (card.type === 'DEFUSE' || card.type === 'BOMB') {
      player.hand.splice(cardIdx, 1);
      for (const entry of state.actionStack) state.discardPile.push(entry.card);
      state.discardPile.push(card);
      state.actionStack = [];
      state.reactionDeadline = null;
      state.reactionEligiblePlayerIds = [];
      state.reactionAcceptedIds = [];
      addLog(
        state,
        `${player.name} DESTROYED THE INCOMING TIME BOMB WITH ${card.type}!`,
        'defense'
      );
      if (card.type === 'DEFUSE') {
        triggerScavengerIfOwned(state, player);
        triggerInsuranceIfOwned(state, player);
      } else {
        triggerBlastShieldIfOwned(state, player);
      }
      triggerSecondWindIfOwned(state, player);
      afterStackResolved(state);
      return { ok: true };
    }
    if (card.type === 'TIME_BOMB') {
      // Transfers a fresh Time Bomb to next alive player in turnDirection!
      player.hand.splice(cardIdx, 1);
      for (const entry of state.actionStack) state.discardPile.push(entry.card);
      state.actionStack = [];
      const nextTargetId = getNextAlivePlayerId(state, playerId);
      triggerSecondWindIfOwned(state, player);
      triggerVolatileCoreForAll(state);
      if (!nextTargetId) {
        state.discardPile.push(card);
        afterStackResolved(state);
        return { ok: true };
      }
      const nextPlayer = getPlayer(state, nextTargetId);
      addLog(
        state,
        `${player.name} COUNTERED WITH TIME BOMB — PASSED FRESH TIME BOMB TO ${nextPlayer?.name}!`,
        'danger'
      );
      let customDur: number | undefined;
      if (hasPowerUp(state, player, 'SHORT_FUSE')) {
        customDur =
          Math.max(2, Math.floor(state.settings.reactionTimerSec / 2)) * 1000;
        emitPowerUpTrigger(state, player, 'SHORT_FUSE');
      }
      pushToStackAndOpenReaction(
        state,
        {
          id: nextUid(state, 'stk'),
          card,
          actorId: playerId,
          targetId: nextTargetId,
          source: 'PLAY',
          isGlobal: false,
        },
        customDur
      );
      return { ok: true };
    }
    return {
      ok: false,
      error: 'ONLY DEFUSE, MIRROR, BOMB, OR TIME BOMB CAN COUNTER TIME BOMB',
    };
  }

  // Case 2: Top of stack is BOMB
  if (top.card.type === 'BOMB') {
    if (top.targetId !== playerId) {
      return { ok: false, error: 'ONLY THE BOMB TARGET CAN REACT' };
    }
    if (card.type === 'DISABLE') {
      return { ok: false, error: 'CANNOT DISABLE A BOMB' };
    }
    if (card.type === 'DEFUSE') {
      player.hand.splice(cardIdx, 1);
      for (const entry of state.actionStack) state.discardPile.push(entry.card);
      state.discardPile.push(card);
      state.actionStack = [];
      state.reactionDeadline = null;
      state.reactionEligiblePlayerIds = [];
      state.reactionAcceptedIds = [];
      addLog(
        state,
        `${player.name} DEFUSED THE BOMB! ALL STACK CARDS DISCARDED.`,
        'defense'
      );
      state.callbacks.onBanner?.(`${player.name} DEFUSED THE BOMB`, 'defense');
      triggerScavengerIfOwned(state, player);
      triggerInsuranceIfOwned(state, player);
      triggerSecondWindIfOwned(state, player);
      afterStackResolved(state);
      return { ok: true };
    }
    if (card.type === 'MIRROR') {
      const attacker = getPlayer(state, top.actorId);
      if (hasPowerUp(state, attacker, 'DEMOLITIONIST')) {
        if (attacker) emitPowerUpTrigger(state, attacker, 'DEMOLITIONIST');
        return {
          ok: false,
          error: 'DEMOLITIONIST: THIS BOMB CANNOT BE MIRRORED (USE DEFUSE OR BOMB)',
        };
      }
      player.hand.splice(cardIdx, 1);
      addLog(
        state,
        `${player.name} MIRRORED THE BOMB BACK AT ${attacker?.name}!`,
        'defense'
      );
      triggerSecondWindIfOwned(state, player);
      state.actionStack.push({
        id: nextUid(state, 'stk'),
        card,
        actorId: playerId,
        targetId: top.actorId,
        source: 'PLAY',
        isGlobal: false,
      });
      if (card.type === 'MIRROR') {
        triggerPolychromeOnAggression(
          state,
          playerId,
          top.actorId,
          root?.card.type ?? top.card.type
        );
      }
      openReactionWindow(state, [top.actorId]);
      return { ok: true };
    }
    if (card.type === 'BOMB') {
      player.hand.splice(cardIdx, 1);
      const counterTargetId = top.actorId;
      const targetPlayer = getPlayer(state, counterTargetId);
      addLog(
        state,
        `${player.name} COUNTERED WITH ANOTHER BOMB AT ${targetPlayer?.name}!`,
        'danger'
      );
      state.callbacks.onBanner?.(
        `BOMB CLASH! ${targetPlayer?.name} TARGETED!`,
        'danger'
      );
      triggerBlastShieldIfOwned(state, player);
      triggerSecondWindIfOwned(state, player);
      triggerVolatileCoreForAll(state);
      let customDur: number | undefined;
      if (hasPowerUp(state, player, 'SHORT_FUSE')) {
        customDur =
          Math.max(2, Math.floor(state.settings.reactionTimerSec / 2)) * 1000;
        emitPowerUpTrigger(state, player, 'SHORT_FUSE');
      }
      state.actionStack.push({
        id: nextUid(state, 'stk'),
        card,
        actorId: playerId,
        targetId: counterTargetId,
        source: 'PLAY',
        isGlobal: false,
      });
      openReactionWindow(state, [counterTargetId], customDur);
      return { ok: true };
    }
    return {
      ok: false,
      error: 'ONLY DEFUSE, MIRROR, OR BOMB CAN COUNTER A BOMB',
    };
  }

  // Case 3: Top of stack is MIRROR (with getRootThreat Mirrored-Bomb support!)
  if (top.card.type === 'MIRROR') {
    if (root && root.card.type === 'BOMB' && top.targetId === playerId) {
      if (card.type === 'DEFUSE') {
        player.hand.splice(cardIdx, 1);
        for (const entry of state.actionStack) state.discardPile.push(entry.card);
        state.discardPile.push(card);
        state.actionStack = [];
        state.reactionDeadline = null;
        state.reactionEligiblePlayerIds = [];
        state.reactionAcceptedIds = [];
        addLog(
          state,
          `${player.name} DEFUSED THE MIRRORED BOMB! ALL STACK CARDS DISCARDED.`,
          'defense'
        );
        triggerScavengerIfOwned(state, player);
        triggerInsuranceIfOwned(state, player);
        triggerSecondWindIfOwned(state, player);
        afterStackResolved(state);
        return { ok: true };
      }
      if (card.type === 'BOMB') {
        // Bombing a Mirrored Bomb: pushes a new BOMB counter back at top.actorId!
        player.hand.splice(cardIdx, 1);
        const targetPlayer = getPlayer(state, top.actorId);
        addLog(
          state,
          `${player.name} BOMBED THE MIRRORED BOMB BACK AT ${targetPlayer?.name}!`,
          'danger'
        );
        state.callbacks.onBanner?.(
          `BOMB DUEL! ${targetPlayer?.name} TARGETED!`,
          'danger'
        );
        triggerBlastShieldIfOwned(state, player);
        triggerSecondWindIfOwned(state, player);
        triggerVolatileCoreForAll(state);
        let customDur: number | undefined;
        if (hasPowerUp(state, player, 'SHORT_FUSE')) {
          customDur =
            Math.max(2, Math.floor(state.settings.reactionTimerSec / 2)) * 1000;
          emitPowerUpTrigger(state, player, 'SHORT_FUSE');
        }
        state.actionStack.push({
          id: nextUid(state, 'stk'),
          card,
          actorId: playerId,
          targetId: top.actorId,
          source: 'PLAY',
          isGlobal: false,
        });
        openReactionWindow(state, [top.actorId], customDur);
        return { ok: true };
      }
    }

    // Mirrored TIME_BOMB: target may counter with DEFUSE, BOMB, TIME_BOMB, or MIRROR (never DISABLE)
    if (root && root.card.type === 'TIME_BOMB' && top.targetId === playerId) {
      if (card.type === 'DISABLE') {
        return { ok: false, error: 'CANNOT DISABLE A TIME BOMB' };
      }
      if (card.type === 'DEFUSE' || card.type === 'BOMB') {
        player.hand.splice(cardIdx, 1);
        for (const entry of state.actionStack) state.discardPile.push(entry.card);
        state.discardPile.push(card);
        state.actionStack = [];
        state.reactionDeadline = null;
        state.reactionEligiblePlayerIds = [];
        state.reactionAcceptedIds = [];
        addLog(
          state,
          `${player.name} DESTROYED THE MIRRORED TIME BOMB WITH ${card.type}!`,
          'defense'
        );
        if (card.type === 'DEFUSE') {
          triggerScavengerIfOwned(state, player);
          triggerInsuranceIfOwned(state, player);
        } else {
          triggerBlastShieldIfOwned(state, player);
        }
        triggerSecondWindIfOwned(state, player);
        afterStackResolved(state);
        return { ok: true };
      }
      if (card.type === 'TIME_BOMB') {
        player.hand.splice(cardIdx, 1);
        for (const entry of state.actionStack) state.discardPile.push(entry.card);
        state.actionStack = [];
        const nextTargetId = getNextAlivePlayerId(state, playerId);
        triggerSecondWindIfOwned(state, player);
        triggerVolatileCoreForAll(state);
        if (!nextTargetId) {
          state.discardPile.push(card);
          afterStackResolved(state);
          return { ok: true };
        }
        const nextPlayer = getPlayer(state, nextTargetId);
        addLog(
          state,
          `${player.name} COUNTERED THE MIRRORED TIME BOMB — PASSED FRESH TIME BOMB TO ${nextPlayer?.name}!`,
          'danger'
        );
        let customDur: number | undefined;
        if (hasPowerUp(state, player, 'SHORT_FUSE')) {
          customDur =
            Math.max(2, Math.floor(state.settings.reactionTimerSec / 2)) * 1000;
          emitPowerUpTrigger(state, player, 'SHORT_FUSE');
        }
        pushToStackAndOpenReaction(
          state,
          {
            id: nextUid(state, 'stk'),
            card,
            actorId: playerId,
            targetId: nextTargetId,
            source: 'PLAY',
            isGlobal: false,
          },
          customDur
        );
        return { ok: true };
      }
    }

    if (card.type === 'MIRROR') {
      if (top.targetId !== playerId) {
        return { ok: false, error: 'ONLY THE DEFLECTED TARGET CAN MIRROR BACK' };
      }
      player.hand.splice(cardIdx, 1);
      const backTarget = getPlayer(state, top.actorId);
      addLog(
        state,
        `${player.name} CHAINED MIRROR BACK AT ${backTarget?.name}!`,
        'defense'
      );
      if (root && (root.card.type === 'BOMB' || root.card.type === 'TIME_BOMB')) {
        triggerSecondWindIfOwned(state, player);
      }
      state.actionStack.push({
        id: nextUid(state, 'stk'),
        card,
        actorId: playerId,
        targetId: top.actorId,
        source: 'PLAY',
        isGlobal: false,
      });
      if (card.type === 'MIRROR') {
        triggerPolychromeOnAggression(
          state,
          playerId,
          top.actorId,
          root?.card.type ?? top.card.type
        );
      }
      openReactionWindow(state, [top.actorId]);
      return { ok: true };
    }
    if (card.type === 'DISABLE') {
      if (root && root.card.type === 'TIME_BOMB') {
        return { ok: false, error: 'CANNOT DISABLE A TIME BOMB' };
      }
      if (playerId === top.actorId) {
        return { ok: false, error: 'CANNOT DISABLE YOUR OWN MIRROR' };
      }
      const mirrorOwner = getPlayer(state, top.actorId);
      if (hasPowerUp(state, mirrorOwner, 'UNBREAKABLE_PRISM')) {
        if (mirrorOwner) emitPowerUpTrigger(state, mirrorOwner, 'UNBREAKABLE_PRISM');
        return {
          ok: false,
          error: 'UNBREAKABLE PRISM: THIS MIRROR CANNOT BE DISABLED',
        };
      }
      player.hand.splice(cardIdx, 1);
      addLog(state, `${player.name} DISABLED THE MIRROR!`, 'defense');
      state.actionStack.push({
        id: nextUid(state, 'stk'),
        card,
        actorId: playerId,
        targetId: top.actorId,
        source: 'PLAY',
        isGlobal: false,
      });
      openReactionWindow(state, [top.actorId]);
      return { ok: true };
    }
    return {
      ok: false,
      error:
        root?.card.type === 'TIME_BOMB'
          ? 'PLAY DEFUSE, MIRROR, BOMB, OR TIME BOMB AGAINST A MIRRORED TIME BOMB'
          : root?.card.type === 'BOMB'
          ? 'PLAY DEFUSE, MIRROR, OR BOMB AGAINST A MIRRORED BOMB'
          : 'PLAY MIRROR OR DISABLE TO COUNTER MIRROR',
    };
  }

  // Case 4: Top of stack is DISABLE
  if (top.card.type === 'DISABLE') {
    if (card.type !== 'DISABLE') {
      return { ok: false, error: 'ONLY DISABLE CAN COUNTER DISABLE' };
    }
    if (playerId === top.actorId) {
      return { ok: false, error: 'CANNOT DISABLE YOUR OWN DISABLE' };
    }
    const disableOwner = getPlayer(state, top.actorId);
    if (hasPowerUp(state, disableOwner, 'SILENCER')) {
      if (disableOwner) emitPowerUpTrigger(state, disableOwner, 'SILENCER');
      return { ok: false, error: 'SILENCER: THIS DISABLE CANNOT BE COUNTERED' };
    }
    player.hand.splice(cardIdx, 1);
    addLog(state, `${player.name} COUNTER-DISABLED!`, 'defense');
    state.actionStack.push({
      id: nextUid(state, 'stk'),
      card,
      actorId: playerId,
      targetId: top.actorId,
      source: 'PLAY',
      isGlobal: false,
    });
    openReactionWindow(state, [top.actorId]);
    return { ok: true };
  }

  // Case 5: Global cards (RESET, UNIVERSAL_DRAW, SUPPLY_DROP)
  if (top.isGlobal) {
    if (card.type === 'MIRROR') {
      return { ok: false, error: 'CANNOT MIRROR GLOBAL CARDS' };
    }
    if (card.type === 'DISABLE') {
      if (playerId === top.actorId) {
        return { ok: false, error: 'CANNOT DISABLE YOUR OWN CARD' };
      }
      player.hand.splice(cardIdx, 1);
      addLog(
        state,
        `${player.name} PLAYED DISABLE AGAINST ${CARD_METADATA[top.card.type].label}!`,
        'defense'
      );
      state.actionStack.push({
        id: nextUid(state, 'stk'),
        card,
        actorId: playerId,
        targetId: top.actorId,
        source: 'PLAY',
        isGlobal: false,
      });
      openReactionWindow(state, [top.actorId]);
      return { ok: true };
    }
    return { ok: false, error: 'ONLY DISABLE CAN COUNTER GLOBAL CARDS' };
  }

  // Case 6: Targeted aggressive cards (SKIP, BLOCK, GRAB, DONATION, BURN, REVEAL, POWER_SIPHON)
  if (top.targetId) {
    if (card.type === 'MIRROR') {
      if (top.targetId !== playerId) {
        return { ok: false, error: 'ONLY THE TARGET CAN MIRROR THIS ATTACK' };
      }
      player.hand.splice(cardIdx, 1);
      const sender = getPlayer(state, top.actorId);
      addLog(
        state,
        `${player.name} MIRRORED ${CARD_METADATA[top.card.type].label} BACK AT ${sender?.name}!`,
        'defense'
      );
      state.actionStack.push({
        id: nextUid(state, 'stk'),
        card,
        actorId: playerId,
        targetId: top.actorId,
        source: 'PLAY',
        isGlobal: false,
      });
      if (card.type === 'MIRROR') {
        triggerPolychromeOnAggression(
          state,
          playerId,
          top.actorId,
          root?.card.type ?? top.card.type
        );
      }
      openReactionWindow(state, [top.actorId]);
      return { ok: true };
    }
    if (card.type === 'DISABLE') {
      if (playerId === top.actorId) {
        return { ok: false, error: 'CANNOT DISABLE YOUR OWN CARD' };
      }
      player.hand.splice(cardIdx, 1);
      addLog(
        state,
        `${player.name} DISABLED ${CARD_METADATA[top.card.type].label}!`,
        'defense'
      );
      state.actionStack.push({
        id: nextUid(state, 'stk'),
        card,
        actorId: playerId,
        targetId: top.actorId,
        source: 'PLAY',
        isGlobal: false,
      });
      openReactionWindow(state, [top.actorId]);
      return { ok: true };
    }
    return { ok: false, error: 'PLAY MIRROR OR DISABLE TO COUNTER' };
  }

  // Case 7: Non-targeted utility/draw/booster cards
  if (card.type === 'MIRROR') {
    return { ok: false, error: 'CANNOT MIRROR NON-TARGETED CARDS' };
  }
  if (card.type === 'DISABLE') {
    if (playerId === top.actorId) {
      return { ok: false, error: 'CANNOT DISABLE YOUR OWN CARD' };
    }
    player.hand.splice(cardIdx, 1);
    addLog(
      state,
      `${player.name} DISABLED ${CARD_METADATA[top.card.type].label}!`,
      'defense'
    );
    state.actionStack.push({
      id: nextUid(state, 'stk'),
      card,
      actorId: playerId,
      targetId: top.actorId,
      source: 'PLAY',
      isGlobal: false,
    });
    openReactionWindow(state, [top.actorId]);
    return { ok: true };
  }

  return { ok: false, error: 'ONLY DISABLE CAN COUNTER THIS CARD' };
}

export function acceptReaction(
  state: ServerGameState,
  playerId: string
): EngineActionResult {
  if (state.phase !== 'REACTION_PHASE') {
    return { ok: false, error: 'NOT IN REACTION PHASE' };
  }
  if (!state.reactionEligiblePlayerIds.includes(playerId)) {
    return { ok: false, error: 'NOT ELIGIBLE TO ACCEPT' };
  }
  if (!state.reactionAcceptedIds.includes(playerId)) {
    state.reactionAcceptedIds.push(playerId);
  }
  const allAccepted = state.reactionEligiblePlayerIds.every((id) =>
    state.reactionAcceptedIds.includes(id)
  );
  if (allAccepted) {
    resolveActionStack(state);
  }
  return { ok: true };
}

export function resolveActionStack(state: ServerGameState): void {
  if (state.actionStack.length === 0) {
    afterStackResolved(state);
    return;
  }

  const stack = [...state.actionStack];
  state.actionStack = [];
  state.reactionDeadline = null;
  state.reactionEligiblePlayerIds = [];
  state.reactionAcceptedIds = [];

  for (let i = stack.length - 1; i >= 1; i--) {
    if (!stack[i].cancelled && stack[i].card.type === 'DISABLE') {
      stack[i - 1].cancelled = true;
    }
  }

  for (const entry of stack) {
    if (entry.card.type === 'DISABLE') {
      state.discardPile.push(entry.card);
      if (!entry.cancelled) {
        const owner = getPlayer(state, entry.actorId);
        const silencerCount = getEffectivePowerUpCount(state, owner, 'SILENCER');
        if (owner && owner.alive && silencerCount > 0) {
          for (let k = 0; k < silencerCount; k++) drawTopCard(state, owner);
          emitPowerUpTrigger(state, owner, 'SILENCER');
          addLog(
            state,
            `SILENCER DREW ${silencerCount} CARD(S) FOR ${owner.name}!`,
            'booster'
          );
        }
      }
    }
  }

  // Check for TIME_BOMB attachment (handles MIRROR chains & MINIMALIST shield!)
  let lastTimeBombIdx = -1;
  for (let i = stack.length - 1; i >= 0; i--) {
    if (!stack[i].cancelled && stack[i].card.type === 'TIME_BOMB') {
      lastTimeBombIdx = i;
      break;
    }
  }

  if (lastTimeBombIdx !== -1) {
    let mirrorCount = 0;
    for (let i = lastTimeBombIdx + 1; i < stack.length; i++) {
      if (!stack[i].cancelled && stack[i].card.type === 'MIRROR') {
        mirrorCount++;
      }
    }
    const lastTB = stack[lastTimeBombIdx];
    const victimId =
      mirrorCount % 2 === 1 ? lastTB.actorId : lastTB.targetId;
    const casterId =
      mirrorCount % 2 === 1 ? lastTB.targetId : lastTB.actorId;
    const target = getPlayer(state, victimId);

    // MINIMALIST 1-use free MIRROR shield (reflects incoming TIME_BOMB back unless DEMOLITIONIST!)
    if (
      target &&
      target.alive &&
      target.minimalistShield &&
      casterId &&
      casterId !== target.id
    ) {
      const attacker = getPlayer(state, casterId);
      if (!hasPowerUp(state, attacker, 'DEMOLITIONIST')) {
        target.minimalistShield = false;
        emitPowerUpTrigger(state, target, 'MINIMALIST', 'SHIELD MIRROR!');
        addLog(
          state,
          `${target.name}'S MINIMALIST SHIELD DEFLECTED THE TIME BOMB BACK AT ${attacker?.name}!`,
          'booster'
        );
        state.actionStack.push(
          ...stack.filter((e) => e.card.type !== 'DISABLE'),
          {
            id: nextUid(state, 'stk'),
            card: { id: nextUid(state, 'c_min'), type: 'MIRROR' },
            actorId: target.id,
            targetId: casterId,
            source: 'PLAY',
            isGlobal: false,
          }
        );
        openReactionWindow(state, [casterId]);
        return;
      }
    }

    for (const entry of stack) {
      if (entry.id !== lastTB.id && entry.card.type !== 'DISABLE') {
        state.discardPile.push(entry.card);
      }
    }
    if (target && target.alive) {
      attachOrAdvanceTimeBomb(
        state,
        target,
        casterId ?? lastTB.actorId,
        lastTB.card
      );
    } else {
      state.discardPile.push(lastTB.card);
    }
    afterStackResolved(state);
    return;
  }

  // Check for BOMB resolution
  let lastBombIdx = -1;
  for (let i = stack.length - 1; i >= 0; i--) {
    if (!stack[i].cancelled && stack[i].card.type === 'BOMB') {
      lastBombIdx = i;
      break;
    }
  }

  if (lastBombIdx !== -1) {
    let mirrorCount = 0;
    for (let i = lastBombIdx + 1; i < stack.length; i++) {
      if (!stack[i].cancelled && stack[i].card.type === 'MIRROR') {
        mirrorCount++;
      }
    }
    const lastBomb = stack[lastBombIdx];
    const victimId =
      mirrorCount % 2 === 1 ? lastBomb.actorId : lastBomb.targetId;
    const killerId =
      mirrorCount % 2 === 1 ? lastBomb.targetId : lastBomb.actorId;
    const victim = getPlayer(state, victimId);

    // MINIMALIST 1-use free MIRROR shield (reflects incoming Bomb back!)
    if (
      victim &&
      victim.alive &&
      victim.minimalistShield &&
      killerId &&
      killerId !== victim.id
    ) {
      const attacker = getPlayer(state, killerId);
      if (!hasPowerUp(state, attacker, 'DEMOLITIONIST')) {
        victim.minimalistShield = false;
        emitPowerUpTrigger(state, victim, 'MINIMALIST', 'SHIELD MIRROR!');
        addLog(
          state,
          `${victim.name}'S MINIMALIST SHIELD DEFLECTED THE BOMB BACK AT ${attacker?.name}!`,
          'booster'
        );
        state.actionStack.push(
          ...stack.filter((e) => e.card.type !== 'DISABLE'),
          {
            id: nextUid(state, 'stk'),
            card: { id: nextUid(state, 'c_min'), type: 'MIRROR' },
            actorId: victim.id,
            targetId: killerId,
            source: 'PLAY',
            isGlobal: false,
          }
        );
        openReactionWindow(state, [killerId]);
        return;
      }
    }

    // BLAST_VEST before eliminating!
    if (victim && victim.alive && consumeOneUsePowerUp(state, victim, 'BLAST_VEST')) {
      for (const entry of stack) {
        if (entry.card.type === 'DISABLE') continue;
        if (entry.id === lastBomb.id) {
          state.drawPile.push(entry.card);
          shuffleArray(state.drawPile, state.rng);
        } else {
          state.discardPile.push(entry.card);
        }
      }
      addLog(
        state,
        `${victim.name} SURVIVED THE BOMB WITH BLAST VEST! BOMB SHUFFLED BACK INTO DECK.`,
        'booster'
      );
      state.callbacks.onBanner?.(`${victim.name} SAVED BY BLAST VEST!`, 'booster');
      afterStackResolved(state);
      return;
    }

    for (const entry of stack) {
      if (entry.card.type !== 'DISABLE') state.discardPile.push(entry.card);
    }

    if (victim && victim.alive) {
      eliminatePlayer(state, victim, killerId ?? undefined);
      if (checkWinCondition(state)) return;
      if (getActivePlayerId(state) === victim.id) {
        state.pendingEndTurn = true;
      }
    }
    afterStackResolved(state);
    return;
  }

  // Non-bomb base card
  const base = stack[0];
  let mirrorCount = 0;
  for (let i = 1; i < stack.length; i++) {
    if (stack[i].card.type === 'MIRROR') {
      state.discardPile.push(stack[i].card);
      if (!stack[i].cancelled) mirrorCount++;
    } else if (stack[i].card.type !== 'DISABLE') {
      state.discardPile.push(stack[i].card);
    }
  }

  if (base.cancelled) {
    state.discardPile.push(base.card);
    addLog(state, `${CARD_METADATA[base.card.type].label} WAS CANCELLED!`, 'defense');
    afterStackResolved(state);
    return;
  }

  let swapped = mirrorCount % 2 === 1 && base.targetId !== null;
  let effectiveActorId = swapped ? (base.targetId as string) : base.actorId;
  let effectiveTargetId = swapped ? base.actorId : base.targetId;

  // MINIMALIST 1-use free MIRROR shield on targeted aggressive cards
  const effTarget = getPlayer(state, effectiveTargetId);
  if (
    effTarget &&
    effTarget.alive &&
    effTarget.minimalistShield &&
    effectiveActorId !== effTarget.id
  ) {
    effTarget.minimalistShield = false;
    emitPowerUpTrigger(state, effTarget, 'MINIMALIST', 'SHIELD MIRROR!');
    const prevActor = effectiveActorId;
    effectiveActorId = effTarget.id;
    effectiveTargetId = prevActor;
    swapped = !swapped;
  }

  executeCardEffect(
    state,
    base.card,
    effectiveActorId,
    effectiveTargetId,
    swapped,
    base.siphonPowerUpId
  );
}

function eliminatePlayer(
  state: ServerGameState,
  victim: ServerPlayer,
  killerId?: string
): void {
  victim.alive = false;
  victim.blocked = false;
  victim.skipDraw = false;
  victim.smokeScreened = false;
  victim.minimalistShield = false;
  victim.fortifyCharges = 0;
  if (victim.attachedTimeBomb) {
    state.discardPile.push(victim.attachedTimeBomb.card);
    victim.attachedTimeBomb = null;
  }

  if (victim.powerUps.length > 0) {
    state.exiledPowerUps.push(...victim.powerUps);
    addLog(
      state,
      `${victim.name}'S POWER-UPS (${victim.powerUps.length}) WERE PERMANENTLY EXILED!`,
      'booster'
    );
    victim.powerUps = [];
  }

  // BOUNTY_HUNTER: killer salvages up to 2 random cards (3 with MIMIC) from victim's hand
  if (isChaosMode(state) && killerId && killerId !== victim.id) {
    const killer = getPlayer(state, killerId);
    const bh = getEffectivePowerUpCount(state, killer, 'BOUNTY_HUNTER');
    if (killer && killer.alive && bh > 0) {
      const cap = bh >= 2 ? 3 : 2;
      let taken = 0;
      for (let i = 0; i < cap && victim.hand.length > 0; i++) {
        const pickIdx = Math.floor(state.rng() * victim.hand.length);
        const [c] = victim.hand.splice(pickIdx, 1);
        killer.hand.push(c);
        taken++;
      }
      if (taken > 0) {
        emitPowerUpTrigger(state, killer, 'BOUNTY_HUNTER', `BOUNTY +${taken}!`);
        addLog(
          state,
          `BOUNTY HUNTER SALVAGED ${taken} CARD(S) FOR ${killer.name}!`,
          'booster'
        );
      }
    }
  }

  // VAMPIRE_DECK: other alive players salvage 1 random card from victim's hand or discardPile
  if (isChaosMode(state)) {
    for (const other of getAlivePlayers(state)) {
      if (other.id === victim.id) continue;
      const vampCount = getEffectivePowerUpCount(state, other, 'VAMPIRE_DECK');
      if (vampCount <= 0) continue;
      let drained = 0;
      for (let i = 0; i < vampCount; i++) {
        if (victim.hand.length > 0) {
          const pickIdx = Math.floor(state.rng() * victim.hand.length);
          const [stolen] = victim.hand.splice(pickIdx, 1);
          other.hand.push(stolen);
          drained++;
        } else if (drawRandomFromDiscard(state, other)) {
          drained++;
        }
      }
      if (drained > 0) {
        emitPowerUpTrigger(state, other, 'VAMPIRE_DECK');
        addLog(
          state,
          `VAMPIRE DECK DRAINED ${drained} CARD(S) FOR ${other.name}!`,
          'booster'
        );
      }
    }
  }

  state.drawQueue = state.drawQueue.filter((q) => q.playerId !== victim.id);
  state.packQueue = state.packQueue.filter((q) => q.playerId !== victim.id);
  state.bombQueue = state.bombQueue.filter(
    (b) => b.targetId !== victim.id && b.actorId !== victim.id
  );
  if (state.pendingChoice?.actorId === victim.id) {
    state.pendingChoice = null;
  }
  state.reactionEligiblePlayerIds = state.reactionEligiblePlayerIds.filter(
    (id) => id !== victim.id
  );

  addLog(state, `${victim.name} WAS ELIMINATED!`, 'danger');
  state.callbacks.onBanner?.(`${victim.name} ELIMINATED!`, 'danger');
}

export function rollEditionForPowerUp(
  state: ServerGameState,
  powerUpId: PowerUpId,
  forceSpecial = false
): PowerUpEdition {
  const rate = state.settings.editionRate ?? 'STANDARD';
  if (!forceSpecial && rate === 'OFF') return 'BASE';

  let weights: Array<[PowerUpEdition, number]>;
  if (forceSpecial || rate === 'ALL') {
    weights = [
      ['HOLOFOIL', 28],
      ['MONOCHROME', 25],
      ['POLYCHROME', 24],
      ['NEGATIVE', 23],
    ];
  } else if (rate === 'HIGH') {
    weights = [
      ['BASE', 45],
      ['HOLOFOIL', 16],
      ['MONOCHROME', 14],
      ['POLYCHROME', 13],
      ['NEGATIVE', 12],
    ];
  } else {
    // STANDARD
    weights = [
      ['BASE', 72],
      ['HOLOFOIL', 9],
      ['MONOCHROME', 7],
      ['POLYCHROME', 6],
      ['NEGATIVE', 6],
    ];
  }

  // No dead MONOCHROME rolls on CARD_COUNTER (static HUD readout with no activation trigger)
  if (powerUpId === 'CARD_COUNTER') {
    weights = weights.filter(([ed]) => ed !== 'MONOCHROME');
  }

  const total = weights.reduce((acc, [, w]) => acc + w, 0);
  let r = state.rng() * total;
  for (const [ed, w] of weights) {
    r -= w;
    if (r <= 0) return ed;
  }
  return weights[weights.length - 1][0];
}

function drawBoosterOptions(
  state: ServerGameState,
  packType: 'POWER_UP' | 'MEGA_PACK' | 'SUPPLY_DROP' | 'CHAOS_CORE'
): PowerUpInstance[] {
  if (state.powerUpPile.length === 0) return [];
  let chosen: PowerUpInstance[] = [];
  if (packType === 'MEGA_PACK') {
    const desired = Math.min(5, state.powerUpPile.length);
    const rareIndices: number[] = [];
    for (let i = 0; i < state.powerUpPile.length; i++) {
      if (POWER_UP_METADATA[state.powerUpPile[i].id].rarity === 'RARE') {
        rareIndices.push(i);
      }
    }
    shuffleArray(rareIndices, state.rng);
    const pickedRares = rareIndices.slice(0, Math.min(2, rareIndices.length));
    pickedRares.sort((a, b) => b - a);
    for (const rIdx of pickedRares) {
      const [inst] = state.powerUpPile.splice(rIdx, 1);
      chosen.push(inst);
    }
    while (chosen.length < desired && state.powerUpPile.length > 0) {
      chosen.push(state.powerUpPile.shift()!);
    }
    chosen = shuffleArray(chosen, state.rng);
  } else {
    const desired = Math.min(3, state.powerUpPile.length);
    for (let i = 0; i < desired; i++) {
      chosen.push(state.powerUpPile.shift()!);
    }
  }

  // Roll editions for any BASE cards (cards that previously rolled a special edition keep it!)
  for (const inst of chosen) {
    if (inst.edition === 'BASE') {
      inst.edition = rollEditionForPowerUp(state, inst.id, false);
    }
  }

  // MEGA_PACK Guarantee: unless editionRate === 'OFF', guarantee at least 1 special edition!
  if (
    packType === 'MEGA_PACK' &&
    state.settings.editionRate !== 'OFF' &&
    chosen.length > 0 &&
    chosen.every((c) => c.edition === 'BASE')
  ) {
    const upgradeIdx = Math.floor(state.rng() * chosen.length);
    chosen[upgradeIdx].edition = rollEditionForPowerUp(
      state,
      chosen[upgradeIdx].id,
      true
    );
  }

  return chosen;
}

function openPackForPlayer(
  state: ServerGameState,
  playerId: string,
  packType: 'POWER_UP' | 'MEGA_PACK' | 'SUPPLY_DROP' | 'CHAOS_CORE',
  sourceCard?: CardInstance
): boolean {
  const player = getPlayer(state, playerId);
  if (!player || !player.alive) {
    if (sourceCard) state.discardPile.push(sourceCard);
    return false;
  }
  if (state.powerUpPile.length === 0) {
    if (sourceCard) state.discardPile.push(sourceCard);
    drawTopCard(state, player);
    const msg = 'BOOSTER PILE DEPLETED - DREW 1 CARD';
    addLog(state, `${player.name}: ${msg}`, 'booster');
    state.callbacks.onBanner?.(msg, 'booster');
    return false;
  }
  const options = drawBoosterOptions(state, packType);
  state.phase = 'PENDING_CHOICE';
  state.pendingChoice = {
    type: 'POWER_UP_PICK',
    actorId: player.id,
    packType,
    options,
    sourceCard,
  };
  resetTurnDeadline(state);
  return true;
}

function processPackQueue(state: ServerGameState): boolean {
  while (state.packQueue.length > 0) {
    const next = state.packQueue.shift()!;
    const player = getPlayer(state, next.playerId);
    if (!player || !player.alive) continue;
    if (openPackForPlayer(state, next.playerId, next.packType)) return true;
  }
  return false;
}

function applyBurnToPlayer(
  state: ServerGameState,
  attacker: ServerPlayer | undefined,
  victim: ServerPlayer,
  count: number
): void {
  if (!victim.alive || victim.hand.length === 0) return;
  let burned = 0;
  for (let i = 0; i < count && victim.hand.length > 0; i++) {
    let candidates = victim.hand.map((c, idx) => ({ c, idx }));
    if (hasPowerUp(state, victim, 'KEVLAR_POCKET')) {
      const safe = candidates.filter(
        (x) =>
          x.c.type !== 'DEFUSE' &&
          x.c.type !== 'BOMB' &&
          x.c.type !== 'TIME_BOMB'
      );
      if (safe.length === 0) {
        emitPowerUpTrigger(state, victim, 'KEVLAR_POCKET');
        addLog(
          state,
          `${victim.name}'S KEVLAR POCKET PROTECTED ALL WEAPONS/DEFUSES FROM BURN!`,
          'booster'
        );
        break;
      }
      candidates = safe;
    }
    const pick = candidates[Math.floor(state.rng() * candidates.length)];
    const [discarded] = victim.hand.splice(pick.idx, 1);
    state.discardPile.push(discarded);
    burned++;
  }
  if (burned > 0) {
    addLog(
      state,
      `${victim.name} BURNED ${burned} RANDOM CARD(S) TO DISCARD!`,
      'action'
    );
  }
  if (attacker && attacker.alive && hasPowerUp(state, victim, 'POCKET_SAND')) {
    attacker.blocked = true;
    emitPowerUpTrigger(state, victim, 'POCKET_SAND');
    addLog(
      state,
      `${victim.name}'S POCKET SAND BLOCKED ${attacker.name}!`,
      'booster'
    );
  }
}

function applyTargetedDebuff(
  state: ServerGameState,
  kind: 'SKIP' | 'BLOCK' | 'BURN',
  actor: ServerPlayer | undefined,
  primaryTarget: ServerPlayer | undefined
): void {
  if (!primaryTarget || !primaryTarget.alive) return;

  const targets: ServerPlayer[] = [primaryTarget];
  const aliveCount = getAlivePlayers(state).length;
  const chainCount = getEffectivePowerUpCount(state, actor, 'CHAIN_REACTION');
  if (actor && chainCount > 0 && aliveCount >= 3) {
    const nextIds = getNextNAlivePlayerIds(state, primaryTarget.id, chainCount);
    for (const nid of nextIds) {
      if (nid === actor.id) continue;
      const p = getPlayer(state, nid);
      if (p && p.alive && !targets.some((t) => t.id === p.id)) {
        targets.push(p);
      }
    }
    if (targets.length > 1) emitPowerUpTrigger(state, actor, 'CHAIN_REACTION');
  }

  let burnCount = 1;
  if (kind === 'BURN' && consumeOneUsePowerUp(state, actor, 'GLASS_CANNON')) {
    burnCount = 2;
  }

  for (const t of targets) {
    if (actor && actor.alive && consumeOneUsePowerUp(state, t, 'AUTO_DEFLECTOR')) {
      if (kind === 'SKIP') {
        actor.skipDraw = true;
        addLog(state, `${t.name}'S AUTO DEFLECTOR BOUNCED SKIP BACK TO ${actor.name}!`, 'booster');
      } else if (kind === 'BLOCK') {
        actor.blocked = true;
        addLog(state, `${t.name}'S AUTO DEFLECTOR BOUNCED BLOCK BACK TO ${actor.name}!`, 'booster');
      } else {
        applyBurnToPlayer(state, t, actor, burnCount);
      }
      continue;
    }

    if (kind === 'SKIP') {
      t.skipDraw = true;
      addLog(state, `${t.name} IS MARKED SKIP DRAW`, 'action');
    } else if (kind === 'BLOCK') {
      t.blocked = true;
      addLog(state, `${t.name} IS BLOCKED FOR THEIR NEXT TURN`, 'action');
      // SABOTEUR: also shuffle 1 random card (2 with MIMIC) from target's hand into drawPile!
      const sab = getEffectivePowerUpCount(state, actor, 'SABOTEUR');
      if (actor && sab > 0 && t.hand.length > 0) {
        let moved = 0;
        for (let i = 0; i < sab && t.hand.length > 0; i++) {
          const idx = Math.floor(state.rng() * t.hand.length);
          const [c] = t.hand.splice(idx, 1);
          state.drawPile.push(c);
          moved++;
        }
        if (moved > 0) {
          shuffleArray(state.drawPile, state.rng);
          emitPowerUpTrigger(state, actor, 'SABOTEUR');
          addLog(
            state,
            `SABOTEUR SHUFFLED ${moved} CARD(S) FROM ${t.name} INTO DRAW PILE!`,
            'booster'
          );
        }
      }
    } else {
      applyBurnToPlayer(state, actor, t, burnCount);
    }
  }

  // SKIP caster passives: SMOKE_SCREEN & HASTE_BOOTS
  if (kind === 'SKIP' && actor && actor.alive) {
    if (hasPowerUp(state, actor, 'SMOKE_SCREEN')) {
      actor.smokeScreened = true;
      emitPowerUpTrigger(state, actor, 'SMOKE_SCREEN');
    }
    const haste = getEffectivePowerUpCount(state, actor, 'HASTE_BOOTS');
    if (haste > 0) {
      for (let i = 0; i < haste; i++) drawTopCard(state, actor);
      emitPowerUpTrigger(state, actor, 'HASTE_BOOTS', `HASTE +${haste}!`);
    }
  }
}

function executeCardEffect(
  state: ServerGameState,
  card: CardInstance,
  actorId: string,
  targetId: string | null,
  wasMirrored: boolean,
  siphonPowerUpId?: PowerUpId
): void {
  const actor = getPlayer(state, actorId);
  const target = getPlayer(state, targetId);

  // FORTIFY (Fortress Protocol): recharging Bunker Shield auto-blocks non-Bomb targeted aggressive attacks!
  if (
    target &&
    target.alive &&
    target.id !== actorId &&
    target.fortifyCharges > 0 &&
    (card.type === 'SKIP' ||
      card.type === 'BLOCK' ||
      card.type === 'GRAB' ||
      card.type === 'DONATION' ||
      card.type === 'BURN')
  ) {
    target.fortifyCharges -= 1;
    state.discardPile.push(card);
    emitPowerUpTrigger(state, target, 'FORTIFY', 'FORTIFIED!');
    addLog(
      state,
      `${target.name}'S FORTIFY BUNKER SHIELD BLOCKED ${CARD_METADATA[card.type].label}! (${target.fortifyCharges} CHARGE(S) LEFT)`,
      'booster'
    );
    afterStackResolved(state);
    return;
  }

  switch (card.type) {
    case 'SKIP': {
      state.discardPile.push(card);
      applyTargetedDebuff(state, 'SKIP', actor, target);
      afterStackResolved(state);
      return;
    }

    case 'BLOCK': {
      state.discardPile.push(card);
      applyTargetedDebuff(state, 'BLOCK', actor, target);
      afterStackResolved(state);
      return;
    }

    case 'BURN': {
      state.discardPile.push(card);
      applyTargetedDebuff(state, 'BURN', actor, target);
      afterStackResolved(state);
      return;
    }

    case 'GRAB': {
      if (!target || !target.alive || target.hand.length === 0) {
        state.discardPile.push(card);
        addLog(state, 'GRAB FAILED: TARGET HAS NO CARDS', 'info');
        afterStackResolved(state);
        return;
      }
      let picks = 1;
      if (consumeOneUsePowerUp(state, actor, 'GLASS_CANNON')) {
        picks = Math.min(2, target.hand.length);
      }
      state.phase = 'PENDING_CHOICE';
      state.pendingChoice = {
        type: 'GRAB_CARD',
        actorId,
        targetId: target.id,
        remainingPicks: picks,
        sourceCard: card,
      };
      resetTurnDeadline(state);
      return;
    }

    case 'DONATION': {
      if (!target || !target.alive || target.hand.length === 0) {
        state.discardPile.push(card);
        addLog(state, 'DONATION SKIPPED: TARGET HAS NO CARDS', 'info');
        afterStackResolved(state);
        return;
      }
      let picks = 1;
      if (consumeOneUsePowerUp(state, actor, 'GLASS_CANNON')) {
        picks = Math.min(2, target.hand.length);
      }
      state.phase = 'PENDING_CHOICE';
      state.pendingChoice = {
        type: 'DONATION_GIVE_CARD',
        actorId: target.id,
        donorId: target.id,
        receiverId: actorId,
        remainingPicks: picks,
        sourceCard: card,
      };
      resetTurnDeadline(state);
      return;
    }

    case 'REVEAL': {
      state.discardPile.push(card);
      if (actor && target && target.alive) {
        if (hasPowerUp(state, target, 'KEVLAR_POCKET')) {
          emitPowerUpTrigger(state, target, 'KEVLAR_POCKET');
          addLog(state, `${target.name}'S KEVLAR POCKET BLOCKED REVEAL!`, 'booster');
        } else if (target.smokeScreened) {
          emitPowerUpTrigger(state, target, 'SMOKE_SCREEN');
          addLog(state, `${target.name}'S SMOKE SCREEN BLOCKED REVEAL!`, 'booster');
        } else {
          if (!state.revealedHands[actorId]) state.revealedHands[actorId] = [];
          if (!state.revealedHands[actorId].includes(target.id)) {
            state.revealedHands[actorId].push(target.id);
          }
          addLog(state, `${actor.name} REVEALED ${target.name}'S HAND UNTIL END OF TURN`, 'info');
        }
      }
      afterStackResolved(state);
      return;
    }

    case 'SHUFFLE': {
      state.discardPile.push(card);
      shuffleArray(state.drawPile, state.rng);
      addLog(state, `${actor?.name} SHUFFLED THE DRAW PILE`, 'info');
      // BOMB_MAGNET: move 1 BOMB (or TIME_BOMB if no BOMB) to index 0!
      if (actor && hasPowerUp(state, actor, 'BOMB_MAGNET') && state.drawPile.length >= 1) {
        let idx = state.drawPile.findIndex((c) => c.type === 'BOMB');
        if (idx === -1) idx = state.drawPile.findIndex((c) => c.type === 'TIME_BOMB');
        if (idx !== -1) {
          const [pulled] = state.drawPile.splice(idx, 1);
          state.drawPile.unshift(pulled);
          emitPowerUpTrigger(state, actor, 'BOMB_MAGNET');
          addLog(state, `BOMB MAGNET PULLED ${pulled.type} TO TOP OF DECK!`, 'booster');
        }
      }
      afterStackResolved(state);
      return;
    }

    case 'REVERSE': {
      state.discardPile.push(card);
      state.turnDirection = state.turnDirection === 1 ? -1 : 1;
      const dirLabel =
        state.turnDirection === 1 ? 'CLOCKWISE' : 'COUNTER-CLOCKWISE';
      addLog(state, `TURN DIRECTION REVERSED TO ${dirLabel}`, 'action');
      state.callbacks.onBanner?.(`DIRECTION: ${dirLabel}`, 'action');

      if (actor && actor.alive) {
        const revEng = getEffectivePowerUpCount(state, actor, 'REVERSE_ENGINE');
        if (revEng > 0) {
          for (let i = 0; i < revEng; i++) drawTopCard(state, actor);
          emitPowerUpTrigger(state, actor, 'REVERSE_ENGINE');
        }
        const haste = getEffectivePowerUpCount(state, actor, 'HASTE_BOOTS');
        if (haste > 0) {
          for (let i = 0; i < haste; i++) drawTopCard(state, actor);
          emitPowerUpTrigger(state, actor, 'HASTE_BOOTS', `HASTE +${haste}!`);
        }
      }

      // PARADOX: whenever anyone resolves REVERSE, advance enemy TIME_BOMBs by 1 tick & +1 tick to owner's TIME_BOMB
      if (isChaosMode(state)) {
        for (const p of getAlivePlayers(state)) {
          if (!hasPowerUp(state, p, 'PARADOX')) continue;
          emitPowerUpTrigger(state, p, 'PARADOX');
          if (p.attachedTimeBomb) {
            p.attachedTimeBomb.ticksRemaining += 1;
          }
          for (const enemy of getAlivePlayers(state)) {
            if (enemy.id === p.id || !enemy.attachedTimeBomb) continue;
            enemy.attachedTimeBomb.ticksRemaining -= 1;
            addLog(
              state,
              `PARADOX ADVANCED ${enemy.name}'S TIME BOMB TO ${enemy.attachedTimeBomb.ticksRemaining}!`,
              'danger'
            );
            if (enemy.attachedTimeBomb.ticksRemaining <= 0) {
              detonateAttachedTimeBomb(state, enemy);
              if (state.phase === 'GAME_OVER') return;
            }
          }
        }
      }

      afterStackResolved(state);
      return;
    }

    case 'SEARCH': {
      if (state.drawPile.length === 0) ensureDrawPileAvailable(state);
      if (state.drawPile.length === 0) {
        state.discardPile.push(card);
        addLog(state, 'SEARCH FAILED: NO CARDS IN DECK', 'info');
        afterStackResolved(state);
        return;
      }
      const sharkBonus = 2 * getEffectivePowerUpCount(state, actor, 'CARD_SHARK');
      if (sharkBonus > 0 && actor) emitPowerUpTrigger(state, actor, 'CARD_SHARK');
      const depth = Math.min(5 + sharkBonus, state.drawPile.length);
      state.phase = 'PENDING_CHOICE';
      state.pendingChoice = {
        type: 'SEARCH_PICK',
        actorId,
        cards: state.drawPile.slice(0, depth),
        sourceCard: card,
      };
      resetTurnDeadline(state);
      return;
    }

    case 'JUNKYARD': {
      if (state.discardPile.length === 0) {
        state.discardPile.push(card);
        addLog(state, 'JUNKYARD FAILED: DISCARD PILE EMPTY', 'info');
        afterStackResolved(state);
        return;
      }
      const sharkBonus = 2 * getEffectivePowerUpCount(state, actor, 'CARD_SHARK');
      if (sharkBonus > 0 && actor) emitPowerUpTrigger(state, actor, 'CARD_SHARK');
      const depth = Math.min(5 + sharkBonus, state.discardPile.length);
      state.phase = 'PENDING_CHOICE';
      state.pendingChoice = {
        type: 'JUNKYARD_PICK',
        actorId,
        cards: state.discardPile.slice(0, depth),
        sourceCard: card,
      };
      resetTurnDeadline(state);
      return;
    }

    case 'SALVAGE': {
      if (state.discardPile.length === 0) {
        state.discardPile.push(card);
        addLog(state, 'SALVAGE FAILED: DISCARD PILE EMPTY', 'info');
        afterStackResolved(state);
        return;
      }
      const sharkBonus = 2 * getEffectivePowerUpCount(state, actor, 'CARD_SHARK');
      if (sharkBonus > 0 && actor) emitPowerUpTrigger(state, actor, 'CARD_SHARK');
      const depth = Math.min(3 + sharkBonus, state.discardPile.length);
      const topRecent = state.discardPile.slice(-depth).reverse();
      state.phase = 'PENDING_CHOICE';
      state.pendingChoice = {
        type: 'SALVAGE_PICK',
        actorId,
        cards: topRecent,
        sourceCard: card,
      };
      resetTurnDeadline(state);
      return;
    }

    case 'DRAW':
    case 'DOUBLE_DRAW':
    case 'TRIPLE_DRAW':
    case 'ULTRA_DRAW': {
      state.discardPile.push(card);
      let baseCount =
        card.type === 'DRAW'
          ? 1
          : card.type === 'DOUBLE_DRAW'
          ? 2
          : card.type === 'TRIPLE_DRAW'
          ? 3
          : 4;
      // ECHO_CHAMBER (1-Use): triggers the draw card TWICE!
      if (consumeOneUsePowerUp(state, actor, 'ECHO_CHAMBER')) {
        baseCount *= 2;
      }
      let totalDraws = baseCount;
      if (actor && !actor.quickDrawUsedThisTurn) {
        const qdCount = getEffectivePowerUpCount(state, actor, 'QUICK_DRAW');
        if (qdCount > 0) {
          actor.quickDrawUsedThisTurn = true;
          totalDraws += qdCount;
          emitPowerUpTrigger(state, actor, 'QUICK_DRAW', `+${qdCount} DRAW!`);
        }
      }
      for (let i = 0; i < totalDraws; i++) {
        state.drawQueue.push({ playerId: actorId });
      }
      processDrawQueue(state);
      return;
    }

    case 'UNIVERSAL_DRAW': {
      state.discardPile.push(card);
      state.drawQueue.push({ playerId: actorId }, { playerId: actorId });
      const n = state.turnOrder.length;
      const startIdx = state.turnOrder.indexOf(actorId);
      for (let step = 1; step < n; step++) {
        const idx = (((startIdx + step * state.turnDirection) % n) + n) % n;
        const pid = state.turnOrder[idx];
        const p = getPlayer(state, pid);
        if (p && p.alive && p.id !== actorId) {
          if (hasPowerUp(state, p, 'TAX_COLLECTOR')) {
            state.drawQueue.push({ playerId: p.id }, { playerId: p.id });
            emitPowerUpTrigger(state, p, 'TAX_COLLECTOR');
          } else {
            state.drawQueue.push({ playerId: p.id });
          }
        }
      }
      addLog(state, 'UNIVERSAL DRAW WAVE INITIATED!', 'action');
      processDrawQueue(state);
      return;
    }

    case 'RESET': {
      const alive = getAlivePlayers(state);
      const anchoredByPlayer = new Map<string, CardInstance[]>();
      for (const p of alive) {
        const anchorCount = getEffectivePowerUpCount(state, p, 'RESET_ANCHOR');
        if (anchorCount > 0 && p.hand.length > 0) {
          const kept: CardInstance[] = [];
          for (let k = 0; k < anchorCount && p.hand.length > 0; k++) {
            let pickIdx = p.hand.findIndex((c) => c.type === 'DEFUSE');
            if (pickIdx === -1) pickIdx = p.hand.findIndex((c) => c.type === 'BOMB');
            if (pickIdx === -1) pickIdx = p.hand.findIndex((c) => c.type === 'TIME_BOMB');
            if (pickIdx === -1) pickIdx = p.hand.findIndex((c) => c.type === 'MIRROR');
            if (pickIdx === -1) pickIdx = Math.floor(state.rng() * p.hand.length);
            const [c] = p.hand.splice(pickIdx, 1);
            kept.push(c);
          }
          anchoredByPlayer.set(p.id, kept);
          emitPowerUpTrigger(state, p, 'RESET_ANCHOR');
        }
      }

      const pool: CardInstance[] = [
        ...state.drawPile,
        ...state.discardPile,
        card,
      ];
      state.discardPile = [];
      state.revealedHands = {};

      for (const p of alive) {
        pool.push(...p.hand);
        p.hand = [];
      }

      shuffleArray(pool, state.rng);

      for (const p of alive) {
        const kept = anchoredByPlayer.get(p.id) ?? [];
        p.hand.push(...kept);
        for (let i = 0; i < 3; i++) {
          const dealt = pool.shift();
          if (dealt) p.hand.push(dealt);
        }
      }

      state.drawPile = pool;
      addLog(
        state,
        'GLOBAL RESET COMPLETE: HANDS & DISCARD RECYCLED, 3 CARDS DEALT (TIME BOMBS INTACT)!',
        'system'
      );
      state.callbacks.onBanner?.('GLOBAL RESET COMPLETE!', 'system');
      afterStackResolved(state);
      return;
    }

    case 'POWER_UP': {
      const opened = openPackForPlayer(state, actorId, 'POWER_UP', card);
      if (!opened) afterStackResolved(state);
      return;
    }

    case 'MEGA_PACK': {
      const opened = openPackForPlayer(state, actorId, 'MEGA_PACK', card);
      if (!opened) afterStackResolved(state);
      return;
    }

    case 'SUPPLY_DROP': {
      state.discardPile.push(card);
      state.packQueue.push({ playerId: actorId, packType: 'SUPPLY_DROP' });
      const n = state.turnOrder.length;
      const startIdx = state.turnOrder.indexOf(actorId);
      for (let step = 1; step < n; step++) {
        const idx = (((startIdx + step * state.turnDirection) % n) + n) % n;
        const pid = state.turnOrder[idx];
        const p = getPlayer(state, pid);
        if (p && p.alive && p.id !== actorId) {
          state.packQueue.push({ playerId: p.id, packType: 'SUPPLY_DROP' });
        }
      }
      addLog(state, 'SUPPLY DROP INITIATED FOR ALL ALIVE PLAYERS!', 'booster');
      if (!processPackQueue(state)) afterStackResolved(state);
      return;
    }

    case 'POWER_SIPHON': {
      if (!actor || !target || !target.alive || target.powerUps.length === 0) {
        state.discardPile.push(card);
        addLog(state, 'POWER SIPHON NO-OP: TARGET HOLDS NO POWER-UPS', 'info');
        afterStackResolved(state);
        return;
      }
      if (
        wasMirrored ||
        !siphonPowerUpId ||
        !target.powerUps.some((u) => u.id === siphonPowerUpId)
      ) {
        state.phase = 'PENDING_CHOICE';
        state.pendingChoice = {
          type: 'POWER_SIPHON_PICK',
          actorId: actor.id,
          targets: [
            {
              playerId: target.id,
              powerUps: target.powerUps.map((u) => ({ ...u })),
            },
          ],
          sourceCard: card,
          isMirroredResolution: true,
        };
        resetTurnDeadline(state);
        return;
      }
      completePowerSiphonSteal(state, actor, target, siphonPowerUpId, card);
      return;
    }

    default: {
      state.discardPile.push(card);
      afterStackResolved(state);
      return;
    }
  }
}

function completePowerSiphonSteal(
  state: ServerGameState,
  stealer: ServerPlayer,
  victim: ServerPlayer,
  powerUpId: PowerUpId,
  sourceCard?: CardInstance
): void {
  const idx = victim.powerUps.findIndex((u) => u.id === powerUpId);
  if (idx === -1) {
    if (sourceCard) state.discardPile.push(sourceCard);
    afterStackResolved(state);
    return;
  }

  const stolenInst = victim.powerUps[idx];
  const maxSlots = getMaxPowerUpSlots(state, stealer);
  if (stealer.powerUps.length >= maxSlots && stolenInst.edition !== 'NEGATIVE') {
    state.phase = 'PENDING_CHOICE';
    state.pendingChoice = {
      type: 'POWER_SIPHON_REPLACE',
      actorId: stealer.id,
      stolenPowerUp: { ...stolenInst },
      fromPlayerId: victim.id,
      sourceCard,
    };
    resetTurnDeadline(state);
    return;
  }

  const [removed] = victim.powerUps.splice(idx, 1);
  stealer.powerUps.push(removed);
  if (removed.id === 'FORTIFY' || removed.id === 'MIMIC') {
    stealer.fortifyCharges = Math.max(
      stealer.fortifyCharges,
      getEffectivePowerUpCount(state, stealer, 'FORTIFY')
    );
  }
  if (!hasPowerUp(state, victim, 'FORTIFY')) {
    victim.fortifyCharges = 0;
  }
  queueExcessCheckIfNeeded(state, victim);
  if (sourceCard) state.discardPile.push(sourceCard);
  addLog(
    state,
    `${stealer.name} SIPHONED ${POWER_UP_METADATA[powerUpId].name} FROM ${victim.name}!`,
    'booster'
  );
  afterStackResolved(state);
}

export function submitChoice(
  state: ServerGameState,
  playerId: string,
  payload: ChoiceSubmissionPayload
): EngineActionResult {
  if (state.phase !== 'PENDING_CHOICE' || !state.pendingChoice) {
    return { ok: false, error: 'NO PENDING CHOICE' };
  }
  const choice = state.pendingChoice;
  if (choice.actorId !== playerId) {
    return { ok: false, error: 'NOT YOUR CHOICE TO MAKE' };
  }

  switch (choice.type) {
    case 'DONATION_PICK_TARGET':
    case 'REVEAL_PICK_TARGET': {
      const tid = payload.targetId;
      if (!tid || !choice.validTargetIds.includes(tid)) {
        return { ok: false, error: 'INVALID TARGET SELECTION' };
      }
      const actor = getPlayer(state, choice.actorId);
      const target = getPlayer(state, tid);
      const card = choice.sourceCard;
      state.pendingChoice = null;
      addLog(
        state,
        `${actor?.name} PLAYED ${CARD_METADATA[card.type].label} ON ${target?.name}`,
        'action'
      );
      pushToStackAndOpenReaction(state, {
        id: nextUid(state, 'stk'),
        card,
        actorId: choice.actorId,
        targetId: tid,
        source: 'PLAY',
        isGlobal: false,
      });
      return { ok: true };
    }

    case 'POWER_SIPHON_PICK': {
      const tid = payload.targetId;
      const pid = payload.powerUpId;
      const tEntry = choice.targets.find((t) => t.playerId === tid);
      if (!tid || !pid || !tEntry || !tEntry.powerUps.some((u) => u.id === pid)) {
        return { ok: false, error: 'INVALID POWER SIPHON SELECTION' };
      }
      const actor = getPlayer(state, choice.actorId);
      const target = getPlayer(state, tid);
      const card = choice.sourceCard;
      state.pendingChoice = null;
      if (choice.isMirroredResolution && actor && target) {
        completePowerSiphonSteal(state, actor, target, pid, card);
        return { ok: true };
      }
      addLog(
        state,
        `${actor?.name} LAUNCHED POWER SIPHON AT ${target?.name}'S ${POWER_UP_METADATA[pid].name}!`,
        'booster'
      );
      pushToStackAndOpenReaction(state, {
        id: nextUid(state, 'stk'),
        card,
        actorId: choice.actorId,
        targetId: tid,
        source: 'PLAY',
        isGlobal: false,
        siphonPowerUpId: pid,
      });
      return { ok: true };
    }

    case 'POWER_SIPHON_REPLACE': {
      const stealer = getPlayer(state, choice.actorId);
      const victim = getPlayer(state, choice.fromPlayerId);
      const replaceId = payload.replacePowerUpId;
      if (!stealer || !victim) {
        if (choice.sourceCard) state.discardPile.push(choice.sourceCard);
        state.pendingChoice = null;
        afterStackResolved(state);
        return { ok: true };
      }
      const repIdx = replaceId
        ? stealer.powerUps.findIndex((u) => u.id === replaceId)
        : -1;
      if (!replaceId || repIdx === -1) {
        return {
          ok: false,
          error: 'SELECT AN EXISTING POWER-UP TO PERMANENTLY DISCARD',
        };
      }
      const vicIdx = victim.powerUps.findIndex(
        (u) => u.id === choice.stolenPowerUp.id
      );
      if (vicIdx !== -1) {
        const [stolen] = victim.powerUps.splice(vicIdx, 1);
        const [exiled] = stealer.powerUps.splice(repIdx, 1, stolen);
        state.exiledPowerUps.push(exiled);
        emitPowerUpTrigger(state, stealer, exiled.id, 'EXILED!', true, exiled);
        queueExcessCheckIfNeeded(state, victim);
        queueExcessCheckIfNeeded(state, stealer);
      }
      if (choice.sourceCard) state.discardPile.push(choice.sourceCard);
      state.pendingChoice = null;
      if (
        choice.stolenPowerUp.id === 'FORTIFY' ||
        choice.stolenPowerUp.id === 'MIMIC'
      ) {
        stealer.fortifyCharges = Math.max(
          stealer.fortifyCharges,
          getEffectivePowerUpCount(state, stealer, 'FORTIFY')
        );
      }
      if (!hasPowerUp(state, stealer, 'FORTIFY')) {
        stealer.fortifyCharges = 0;
      }
      afterStackResolved(state);
      return { ok: true };
    }

    case 'EXILE_EXCESS_POWERUP': {
      const actor = getPlayer(state, choice.actorId);
      const replaceId = payload.replacePowerUpId ?? payload.powerUpId;
      const idx =
        actor && replaceId
          ? actor.powerUps.findIndex((u) => u.id === replaceId)
          : -1;
      if (!actor || !replaceId || idx === -1) {
        return { ok: false, error: 'SELECT AN EXCESS POWER-UP TO EXILE' };
      }
      const [exiled] = actor.powerUps.splice(idx, 1);
      state.exiledPowerUps.push(exiled);
      emitPowerUpTrigger(state, actor, exiled.id, 'EXILED!', true, exiled);
      addLog(
        state,
        `${actor.name} EXILED EXCESS ${POWER_UP_METADATA[exiled.id].name} AFTER LOSING A NEGATIVE SLOT.`,
        'danger'
      );
      if (!hasPowerUp(state, actor, 'FORTIFY')) {
        actor.fortifyCharges = 0;
      }
      if (actor.powerUps.length > getMaxPowerUpSlots(state, actor)) {
        resetTurnDeadline(state);
        return { ok: true };
      }
      state.pendingChoice = null;
      afterStackResolved(state);
      return { ok: true };
    }

    case 'POWER_UP_PICK': {
      const actor = getPlayer(state, choice.actorId);
      if (!actor || !actor.alive) {
        state.powerUpPile.push(...choice.options);
        shuffleArray(state.powerUpPile, state.rng);
        if (choice.sourceCard) state.discardPile.push(choice.sourceCard);
        state.pendingChoice = null;
        afterStackResolved(state);
        return { ok: true };
      }
      if (payload.skipPack) {
        state.powerUpPile.push(...choice.options);
        shuffleArray(state.powerUpPile, state.rng);
        if (choice.sourceCard) state.discardPile.push(choice.sourceCard);
        state.pendingChoice = null;
        addLog(state, `${actor.name} SKIPPED THE BOOSTER PACK`, 'info');
        afterStackResolved(state);
        return { ok: true };
      }

      const chosenId = payload.powerUpId;
      const chosenInst = chosenId
        ? choice.options.find((u) => u.id === chosenId)
        : undefined;
      if (!chosenId || !chosenInst) {
        return { ok: false, error: 'SELECT A POWER-UP FROM THE PACK OR SKIP' };
      }

      const maxSlots = getMaxPowerUpSlots(state, actor);
      // NEGATIVE Power-Ups expand tray by +1 slot and equip directly even when full!
      if (
        actor.powerUps.length >= maxSlots &&
        chosenInst.edition !== 'NEGATIVE'
      ) {
        const replaceId = payload.replacePowerUpId;
        const repIdx = replaceId
          ? actor.powerUps.findIndex((u) => u.id === replaceId)
          : -1;
        if (!replaceId || repIdx === -1) {
          return {
            ok: false,
            error: `TRAY FULL (${maxSlots}/${maxSlots}): SELECT AN EXISTING POWER-UP TO PERMANENTLY EXILE`,
          };
        }
        const [exiled] = actor.powerUps.splice(repIdx, 1, chosenInst);
        state.exiledPowerUps.push(exiled);
        emitPowerUpTrigger(state, actor, exiled.id, 'EXILED!', true, exiled);
        queueExcessCheckIfNeeded(state, actor);
      } else {
        actor.powerUps.push(chosenInst);
        const edTag =
          chosenInst.edition !== 'BASE' ? `[${chosenInst.edition}] ` : '';
        addLog(
          state,
          `${actor.name} EQUIPPED ${edTag}${POWER_UP_METADATA[chosenInst.id].name}!`,
          'booster'
        );
      }

      const unchosen = choice.options.filter((u) => u.id !== chosenId);
      state.powerUpPile.push(...unchosen);
      shuffleArray(state.powerUpPile, state.rng);

      if (chosenId === 'FORTIFY' || chosenId === 'MIMIC') {
        actor.fortifyCharges = Math.max(
          actor.fortifyCharges,
          getEffectivePowerUpCount(state, actor, 'FORTIFY')
        );
      }
      if (!hasPowerUp(state, actor, 'FORTIFY')) {
        actor.fortifyCharges = 0;
      }
      if (choice.sourceCard) state.discardPile.push(choice.sourceCard);
      state.pendingChoice = null;
      afterStackResolved(state);
      return { ok: true };
    }

    case 'TIME_THIEF_PICK': {
      const actor = getPlayer(state, choice.actorId);
      const srcId = payload.sourcePlayerId;
      const dstId = payload.targetId;
      if (
        !actor ||
        !srcId ||
        !dstId ||
        !choice.afflictedPlayerIds.includes(srcId) ||
        !choice.validTargetIds.includes(dstId)
      ) {
        return { ok: false, error: 'SELECT SOURCE TIME BOMB AND TARGET OPPONENT' };
      }
      const src = getPlayer(state, srcId);
      const dst = getPlayer(state, dstId);
      if (!src?.attachedTimeBomb || !dst || !dst.alive) {
        state.pendingChoice = null;
        afterStackResolved(state);
        return { ok: true };
      }
      const stolen = src.attachedTimeBomb;
      src.attachedTimeBomb = null;
      consumeOneUsePowerUp(state, actor, 'TIME_THIEF');
      state.pendingChoice = null;
      attachOrAdvanceTimeBomb(
        state,
        dst,
        actor.id,
        stolen.card,
        stolen.ticksRemaining
      );
      addLog(
        state,
        `${actor.name} USED TIME THIEF TO MOVE ${src.name}'S TIME BOMB ONTO ${dst.name}!`,
        'booster'
      );
      afterStackResolved(state);
      return { ok: true };
    }

    case 'WIRE_CUTTER_DISCARD': {
      const actor = getPlayer(state, choice.actorId);
      const ids = payload.cardIds ?? [];
      if (!actor || ids.length !== 2 || ids[0] === ids[1]) {
        return { ok: false, error: 'SELECT EXACTLY 2 CARDS TO DISCARD FOR WIRE CUTTER' };
      }
      const found = ids.map((id) => actor.hand.find((c) => c.id === id));
      if (found.some((c) => !c)) {
        return { ok: false, error: 'CARDS NOT IN HAND' };
      }
      for (const id of ids) {
        const idx = actor.hand.findIndex((c) => c.id === id);
        if (idx !== -1) {
          const [disc] = actor.hand.splice(idx, 1);
          state.discardPile.push(disc);
        }
      }
      actor.wireCutterUsedThisTurn = true;
      emitPowerUpTrigger(state, actor, 'WIRE_CUTTER');
      state.pendingChoice = null;

      if (choice.mode === 'ATTACHED' && actor.attachedTimeBomb) {
        state.discardPile.push(actor.attachedTimeBomb.card);
        actor.attachedTimeBomb = null;
        addLog(
          state,
          `${actor.name} USED WIRE CUTTER TO DEFUSE THEIR ATTACHED TIME BOMB!`,
          'booster'
        );
        triggerSecondWindIfOwned(state, actor);
        afterStackResolved(state);
        return { ok: true };
      }

      // REACTION mode: neutralize active BOMB/TIME_BOMB stack!
      for (const entry of state.actionStack) state.discardPile.push(entry.card);
      state.actionStack = [];
      state.reactionDeadline = null;
      state.reactionEligiblePlayerIds = [];
      state.reactionAcceptedIds = [];
      addLog(
        state,
        `${actor.name} USED WIRE CUTTER AS A MAKESHIFT DEFUSE!`,
        'booster'
      );
      triggerSecondWindIfOwned(state, actor);
      afterStackResolved(state);
      return { ok: true };
    }

    case 'SLEIGHT_SWAP_PICK': {
      const actor = getPlayer(state, choice.actorId);
      const cid = payload.cardId;
      if (!actor || !cid || state.discardPile.length === 0) {
        return { ok: false, error: 'INVALID SLEIGHT OF HAND SWAP' };
      }
      const idx = actor.hand.findIndex((c) => c.id === cid);
      if (idx === -1) return { ok: false, error: 'CARD NOT IN HAND' };
      const topDiscard = state.discardPile.pop()!;
      const [given] = actor.hand.splice(idx, 1);
      state.discardPile.push(given);
      actor.hand.push(topDiscard);
      actor.sleightUsedThisTurn = true;
      emitPowerUpTrigger(state, actor, 'SLEIGHT_OF_HAND');
      addLog(
        state,
        `${actor.name} SWAPPED A CARD WITH DISCARD TOP VIA SLEIGHT OF HAND!`,
        'booster'
      );
      state.pendingChoice = null;
      afterStackResolved(state);
      return { ok: true };
    }

    case 'GRAB_CARD': {
      const target = getPlayer(state, choice.targetId);
      const actor = getPlayer(state, choice.actorId);
      if (!target || !actor || target.hand.length === 0) {
        state.discardPile.push(choice.sourceCard);
        state.pendingChoice = null;
        afterStackResolved(state);
        return { ok: true };
      }
      const idx = payload.cardIndex;
      if (
        typeof idx !== 'number' ||
        !Number.isInteger(idx) ||
        idx < 0 ||
        idx >= target.hand.length
      ) {
        return { ok: false, error: 'INVALID CARD INDEX' };
      }

      let stealIdx = idx;
      if (
        hasPowerUp(state, target, 'KEVLAR_POCKET') &&
        (target.hand[stealIdx].type === 'DEFUSE' ||
          target.hand[stealIdx].type === 'BOMB' ||
          target.hand[stealIdx].type === 'TIME_BOMB')
      ) {
        const unprotected = target.hand
          .map((c, i) => ({ c, i }))
          .filter(
            (x) =>
              x.c.type !== 'DEFUSE' &&
              x.c.type !== 'BOMB' &&
              x.c.type !== 'TIME_BOMB'
          );
        emitPowerUpTrigger(state, target, 'KEVLAR_POCKET');
        if (unprotected.length === 0) {
          stealIdx = -1;
        } else {
          stealIdx =
            unprotected[Math.floor(state.rng() * unprotected.length)].i;
        }
      }

      if (stealIdx !== -1) {
        const [stolen] = target.hand.splice(stealIdx, 1);
        actor.hand.push(stolen);
        addLog(state, `${actor.name} GRABBED A HIDDEN CARD FROM ${target.name}`, 'action');
      }

      choice.remainingPicks -= 1;
      if (choice.remainingPicks > 0 && target.hand.length > 0 && stealIdx !== -1) {
        resetTurnDeadline(state);
        return { ok: true };
      }

      if (hasPowerUp(state, target, 'POCKET_SAND')) {
        actor.blocked = true;
        emitPowerUpTrigger(state, target, 'POCKET_SAND');
      }

      state.discardPile.push(choice.sourceCard);
      state.pendingChoice = null;
      afterStackResolved(state);
      return { ok: true };
    }

    case 'DONATION_GIVE_CARD': {
      const donor = getPlayer(state, choice.donorId);
      const receiver = getPlayer(state, choice.receiverId);
      if (!donor || !receiver || donor.hand.length === 0) {
        state.discardPile.push(choice.sourceCard);
        state.pendingChoice = null;
        afterStackResolved(state);
        return { ok: true };
      }
      const cid = payload.cardId;
      const idx = donor.hand.findIndex((c) => c.id === cid);
      if (idx === -1) return { ok: false, error: 'CARD NOT IN YOUR HAND' };
      const [given] = donor.hand.splice(idx, 1);
      receiver.hand.push(given);
      addLog(state, `${donor.name} DONATED A CARD TO ${receiver.name}`, 'action');

      choice.remainingPicks -= 1;
      if (choice.remainingPicks > 0 && donor.hand.length > 0) {
        resetTurnDeadline(state);
        return { ok: true };
      }

      if (hasPowerUp(state, donor, 'POCKET_SAND')) {
        receiver.blocked = true;
        emitPowerUpTrigger(state, donor, 'POCKET_SAND');
      }

      state.discardPile.push(choice.sourceCard);
      state.pendingChoice = null;
      afterStackResolved(state);
      return { ok: true };
    }

    case 'SEARCH_PICK': {
      const actor = getPlayer(state, choice.actorId);
      const cid = payload.cardId;
      if (!actor || !cid || !choice.cards.some((c) => c.id === cid)) {
        return { ok: false, error: 'INVALID SEARCH CARD SELECTION' };
      }
      const deckIdx = state.drawPile.findIndex((c) => c.id === cid);
      if (deckIdx !== -1) {
        const [picked] = state.drawPile.splice(deckIdx, 1);
        actor.hand.push(picked);
      }
      state.discardPile.push(choice.sourceCard);
      state.pendingChoice = null;
      addLog(state, `${actor.name} SALVAGED 1 CARD VIA SEARCH`, 'info');
      afterStackResolved(state);
      return { ok: true };
    }

    case 'JUNKYARD_PICK':
    case 'SALVAGE_PICK': {
      const actor = getPlayer(state, choice.actorId);
      const cid = payload.cardId;
      if (!actor || !cid || !choice.cards.some((c) => c.id === cid)) {
        return { ok: false, error: 'INVALID DISCARD CARD SELECTION' };
      }
      const discIdx = state.discardPile.findIndex((c) => c.id === cid);
      if (discIdx !== -1) {
        const [picked] = state.discardPile.splice(discIdx, 1);
        actor.hand.push(picked);
      }
      state.discardPile.push(choice.sourceCard);
      state.pendingChoice = null;
      addLog(
        state,
        `${actor.name} RECOVERED A CARD VIA ${choice.type === 'SALVAGE_PICK' ? 'SALVAGE' : 'JUNKYARD'}`,
        'info'
      );
      afterStackResolved(state);
      return { ok: true };
    }
  }
}

export function endTurn(
  state: ServerGameState,
  playerId: string
): EngineActionResult {
  if (state.phase !== 'ACTION_PHASE') {
    return { ok: false, error: 'CAN ONLY END TURN IN ACTION PHASE' };
  }
  const activeId = getActivePlayerId(state);
  if (activeId !== playerId) {
    return { ok: false, error: 'NOT YOUR TURN' };
  }
  const player = getPlayer(state, playerId);
  if (!player || !player.alive) {
    return { ok: false, error: 'PLAYER NOT ALIVE' };
  }

  state.phase = 'DRAW_PHASE';
  state.pendingEndTurn = true;
  state.turnDeadline = null;

  // MINIMALIST: ending turn with 0 or 1 card skips End-Turn draw & grants 1-use free MIRROR shield!
  if (hasPowerUp(state, player, 'MINIMALIST') && player.hand.length <= 1) {
    player.minimalistShield = true;
    emitPowerUpTrigger(state, player, 'MINIMALIST');
    addLog(
      state,
      `${player.name}'S MINIMALIST SKIPPED DRAW AND GRANTED A FREE MIRROR SHIELD!`,
      'booster'
    );
    finishEndTurnAndAdvance(state, player);
    return { ok: true };
  }

  if (player.skipDraw) {
    player.skipDraw = false;
    addLog(state, `${player.name} SKIPPED THEIR END-OF-TURN DRAW`, 'info');
    finishEndTurnAndAdvance(state, player);
    return { ok: true };
  }

  let endDraws = hasPowerUp(state, player, 'OVERCLOCK') ? 2 : 1;
  if (endDraws === 2) emitPowerUpTrigger(state, player, 'OVERCLOCK');

  // ADRENALINE: while afflicted by TIME_BOMB, draw +1 extra (+2 with MIMIC) at End Turn!
  if (player.attachedTimeBomb) {
    const adr = getEffectivePowerUpCount(state, player, 'ADRENALINE');
    if (adr > 0) {
      endDraws += adr;
      emitPowerUpTrigger(state, player, 'ADRENALINE', `RUSH +${adr}!`);
    }
  }

  for (let i = 0; i < endDraws; i++) {
    state.drawQueue.push({ playerId: player.id });
  }
  processDrawQueue(state);
  return { ok: true };
}

function finishEndTurnAndAdvance(
  state: ServerGameState,
  endingPlayer: ServerPlayer | undefined
): void {
  if (endingPlayer && endingPlayer.alive) {
    // BOMB_FACTORY: every 2nd turn ended without playing a BOMB generates 1 BOMB (every turn with MIMIC)!
    const bf = getEffectivePowerUpCount(state, endingPlayer, 'BOMB_FACTORY');
    if (bf > 0) {
      if (endingPlayer.playedBombThisTurn) {
        endingPlayer.turnsWithoutBomb = 0;
      } else {
        endingPlayer.turnsWithoutBomb += 1;
        const interval = bf >= 2 ? 1 : 2;
        if (endingPlayer.turnsWithoutBomb >= interval) {
          endingPlayer.turnsWithoutBomb = 0;
          endingPlayer.hand.push({ id: nextUid(state, 'c_bf'), type: 'BOMB' });
          emitPowerUpTrigger(state, endingPlayer, 'BOMB_FACTORY');
          addLog(
            state,
            `BOMB FACTORY GENERATED A BOMB FOR ${endingPlayer.name}!`,
            'booster'
          );
        }
      }
    }

    // Tick attached TIME_BOMB at end of turn (even if skipDraw was active!)
    if (endingPlayer.attachedTimeBomb) {
      const chrono = getEffectivePowerUpCount(state, endingPlayer, 'CHRONO_LOCK');
      const tickInterval = chrono >= 2 ? 3 : chrono === 1 ? 2 : 1;
      const tb = endingPlayer.attachedTimeBomb;
      tb.chronoSkipCount = (tb.chronoSkipCount ?? 0) + 1;

      if (tb.chronoSkipCount >= tickInterval) {
        tb.chronoSkipCount = 0;
        tb.ticksRemaining -= 1;
        addLog(
          state,
          `${endingPlayer.name}'S TIME BOMB TICKED DOWN TO ${tb.ticksRemaining}!`,
          'danger'
        );
        if (tb.ticksRemaining <= 0) {
          detonateAttachedTimeBomb(state, endingPlayer);
          if (state.phase === 'GAME_OVER') return;
        }
      } else {
        emitPowerUpTrigger(state, endingPlayer, 'CHRONO_LOCK');
        addLog(
          state,
          `CHRONO LOCK DELAYED ${endingPlayer.name}'S TIME BOMB TICK!`,
          'booster'
        );
      }
    }
  }

  advanceTurn(state);
}

export function handleTurnTimeout(state: ServerGameState): boolean {
  if (state.phase === 'PENDING_CHOICE' && state.pendingChoice) {
    const c = state.pendingChoice;
    addLog(state, 'TURN TIMER EXPIRED - AUTO-RESOLVING CHOICE', 'system');
    switch (c.type) {
      case 'DONATION_PICK_TARGET':
      case 'REVEAL_PICK_TARGET': {
        const tid = c.validTargetIds[Math.floor(state.rng() * c.validTargetIds.length)];
        submitChoice(state, c.actorId, { targetId: tid });
        return true;
      }
      case 'GRAB_CARD': {
        const t = getPlayer(state, c.targetId);
        const idx = t && t.hand.length > 0 ? Math.floor(state.rng() * t.hand.length) : 0;
        submitChoice(state, c.actorId, { cardIndex: idx });
        return true;
      }
      case 'DONATION_GIVE_CARD': {
        const d = getPlayer(state, c.donorId);
        const card = d && d.hand.length > 0 ? d.hand[Math.floor(state.rng() * d.hand.length)] : undefined;
        submitChoice(state, c.actorId, { cardId: card?.id });
        return true;
      }
      case 'SEARCH_PICK':
      case 'JUNKYARD_PICK':
      case 'SALVAGE_PICK': {
        const card = c.cards[Math.floor(state.rng() * c.cards.length)];
        submitChoice(state, c.actorId, { cardId: card?.id });
        return true;
      }
      case 'POWER_UP_PICK': {
        submitChoice(state, c.actorId, { skipPack: true });
        return true;
      }
      case 'POWER_SIPHON_PICK': {
        const t = c.targets[0];
        submitChoice(state, c.actorId, {
          targetId: t?.playerId,
          powerUpId: t?.powerUps[0]?.id,
        });
        return true;
      }
      case 'POWER_SIPHON_REPLACE': {
        const p = getPlayer(state, c.actorId);
        submitChoice(state, c.actorId, { replacePowerUpId: p?.powerUps[0]?.id });
        return true;
      }
      case 'EXILE_EXCESS_POWERUP': {
        const p = getPlayer(state, c.actorId);
        // Auto-exile rightmost non-Negative slot (fallback to rightmost slot)
        const nonNeg = p
          ? [...p.powerUps].reverse().find((u) => u.edition !== 'NEGATIVE')
          : undefined;
        const pick = nonNeg ?? (p ? p.powerUps[p.powerUps.length - 1] : undefined);
        submitChoice(state, c.actorId, { replacePowerUpId: pick?.id });
        return true;
      }
      case 'TIME_THIEF_PICK': {
        submitChoice(state, c.actorId, {
          sourcePlayerId: c.afflictedPlayerIds[0],
          targetId: c.validTargetIds[0],
        });
        return true;
      }
      case 'WIRE_CUTTER_DISCARD': {
        const p = getPlayer(state, c.actorId);
        if (p && p.hand.length >= 2) {
          submitChoice(state, c.actorId, { cardIds: [p.hand[0].id, p.hand[1].id] });
        } else {
          state.pendingChoice = null;
          afterStackResolved(state);
        }
        return true;
      }
      case 'SLEIGHT_SWAP_PICK': {
        const p = getPlayer(state, c.actorId);
        if (p && p.hand.length > 0) {
          submitChoice(state, c.actorId, { cardId: p.hand[0].id });
        } else {
          state.pendingChoice = null;
          afterStackResolved(state);
        }
        return true;
      }
    }
  }

  if (state.phase === 'ACTION_PHASE') {
    const activeId = getActivePlayerId(state);
    if (activeId) {
      addLog(state, 'TURN TIMER EXPIRED - AUTO-ENDING TURN', 'system');
      endTurn(state, activeId);
      return true;
    }
  }

  return false;
}

export function handlePlayerDisconnect(
  state: ServerGameState,
  playerId: string
): boolean {
  if (state.phase === 'LOBBY' || state.phase === 'GAME_OVER') return false;

  if (state.phase === 'PENDING_CHOICE' && state.pendingChoice?.actorId === playerId) {
    addLog(state, 'PLAYER DISCONNECTED MID-CHOICE - AUTO-RESOLVING', 'system');
    return handleTurnTimeout(state);
  }

  if (
    state.phase === 'REACTION_PHASE' &&
    state.reactionEligiblePlayerIds.includes(playerId) &&
    !state.reactionAcceptedIds.includes(playerId)
  ) {
    addLog(state, 'PLAYER DISCONNECTED IN REACTION WINDOW - AUTO-PASSING', 'system');
    acceptReaction(state, playerId);
    return true;
  }

  return false;
}

export function processDrawQueue(state: ServerGameState): void {
  while (state.drawQueue.length > 0) {
    const item = state.drawQueue.shift()!;
    const player = getPlayer(state, item.playerId);
    if (!player || !player.alive) {
      state.drawQueue = state.drawQueue.filter((q) => q.playerId !== item.playerId);
      continue;
    }
    if (!ensureDrawPileAvailable(state)) continue;
    const drawn = state.drawPile.shift()!;
    player.hand.push(drawn);
    addLog(state, `${player.name} DREW A CARD`, 'info');
  }

  if (state.phase === 'GAME_OVER') return;

  if (state.pendingEndTurn) {
    const active = getPlayer(state, getActivePlayerId(state));
    finishEndTurnAndAdvance(state, active);
  } else {
    state.phase = 'ACTION_PHASE';
    resetTurnDeadline(state);
  }
}

function afterStackResolved(state: ServerGameState): void {
  if (state.phase === 'GAME_OVER') return;

  // Check if any player lost a NEGATIVE Power-Up and exceeds their dynamic tray cap!
  while (state.excessExileQueue.length > 0) {
    const pid = state.excessExileQueue.shift()!;
    const p = getPlayer(state, pid);
    if (p && p.alive && p.powerUps.length > getMaxPowerUpSlots(state, p)) {
      state.phase = 'PENDING_CHOICE';
      state.pendingChoice = {
        type: 'EXILE_EXCESS_POWERUP',
        actorId: p.id,
      };
      resetTurnDeadline(state);
      return;
    }
  }

  // DOUBLE_BARREL queued follow-up BOMB attack!
  while (state.bombQueue.length > 0) {
    const nextBomb = state.bombQueue.shift()!;
    const actor = getPlayer(state, nextBomb.actorId);
    const target = getPlayer(state, nextBomb.targetId);
    if (!actor || !actor.alive || !target || !target.alive) continue;
    addLog(
      state,
      `DOUBLE BARREL LAUNCHED SECOND BOMB AT ${target.name}!`,
      'danger'
    );
    pushToStackAndOpenReaction(state, {
      id: nextUid(state, 'stk'),
      card: nextBomb.card,
      actorId: actor.id,
      targetId: target.id,
      source: 'PLAY',
      isGlobal: false,
    });
    return;
  }

  if (state.packQueue.length > 0) {
    if (processPackQueue(state)) return;
  }
  if (state.drawQueue.length > 0) {
    processDrawQueue(state);
    return;
  }
  if (state.pendingEndTurn) {
    const active = getPlayer(state, getActivePlayerId(state));
    finishEndTurnAndAdvance(state, active);
    return;
  }
  state.phase = 'ACTION_PHASE';
  resetTurnDeadline(state);
}

function onTurnStart(state: ServerGameState, player: ServerPlayer): void {
  player.quickDrawUsedThisTurn = false;
  player.proactivePlaysThisTurn = 0;
  player.cardsPlayedThisTurn = 0;
  player.playedBombThisTurn = false;
  player.bypassUsedThisTurn = 0;
  player.wireCutterUsedThisTurn = false;
  player.sleightUsedThisTurn = false;
  player.smokeScreened = false;
  player.minimalistShield = false;

  if (!isChaosMode(state)) {
    state.phase = 'ACTION_PHASE';
    resetTurnDeadline(state);
    return;
  }

  // HOLOFOIL Edition: draw +1 card per equipped HOLOFOIL Power-Up before ACTION_PHASE!
  const holoInstances = player.powerUps.filter((u) => u.edition === 'HOLOFOIL');
  for (const hInst of holoInstances) {
    drawTopCard(state, player);
    state.callbacks.onPowerUpTriggered?.(
      player.id,
      hInst.id,
      'HOLOFOIL +1',
      false,
      'HOLOFOIL'
    );
    addLog(
      state,
      `HOLOFOIL ${POWER_UP_METADATA[hInst.id].name} DREW +1 CARD FOR ${player.name}!`,
      'booster'
    );
  }

  // BOMB_RADAR pulse at turn start (enables MONOCHROME BOMB_RADAR +2 draw!)
  if (
    hasPowerUp(state, player, 'BOMB_RADAR') &&
    (state.drawPile[0]?.type === 'BOMB' ||
      state.drawPile[0]?.type === 'TIME_BOMB')
  ) {
    emitPowerUpTrigger(state, player, 'BOMB_RADAR');
  }

  // LUCKY_SEVEN: if starting turn with >= 7 cards, draw 1 extra (2 with MIMIC)!
  const l7 = getEffectivePowerUpCount(state, player, 'LUCKY_SEVEN');
  if (l7 > 0 && player.hand.length >= 7) {
    for (let i = 0; i < l7; i++) drawTopCard(state, player);
    emitPowerUpTrigger(state, player, 'LUCKY_SEVEN');
    addLog(state, `LUCKY SEVEN DREW ${l7} EXTRA CARD(S) FOR ${player.name}!`, 'booster');
  }

  // FORTIFY (Fortress Protocol): recharge Bunker Shield charges at start of every turn!
  const fortMax = getEffectivePowerUpCount(state, player, 'FORTIFY');
  player.fortifyCharges = fortMax;

  // CHAOS_CORE: every 3rd turn start (2nd with MIMIC) opens a free 3-card pack
  const coreCount = getEffectivePowerUpCount(state, player, 'CHAOS_CORE');
  if (coreCount > 0) {
    player.chaosCoreTurns += 1;
    const interval = coreCount >= 2 ? 2 : 3;
    if (player.chaosCoreTurns >= interval) {
      player.chaosCoreTurns = 0;
      emitPowerUpTrigger(state, player, 'CHAOS_CORE');
      addLog(state, `CHAOS CORE ACTIVATED! FREE BOOSTER PACK FOR ${player.name}!`, 'booster');
      if (openPackForPlayer(state, player.id, 'CHAOS_CORE')) return;
    }
  }

  state.phase = 'ACTION_PHASE';
  resetTurnDeadline(state);
}

function advanceTurn(state: ServerGameState): void {
  state.pendingEndTurn = false;
  state.revealedHands = {};

  const prevActiveId = getActivePlayerId(state);
  const prevActive = getPlayer(state, prevActiveId);
  if (prevActive) {
    prevActive.blocked = false;
  }

  if (checkWinCondition(state)) return;

  const n = state.turnOrder.length;
  for (let step = 1; step <= n; step++) {
    const idx =
      (((state.currentTurnIndex + step * state.turnDirection) % n) + n) % n;
    const candidate = getPlayer(state, state.turnOrder[idx]);
    if (candidate && candidate.alive) {
      state.currentTurnIndex = idx;
      addLog(state, `--- ${candidate.name}'S TURN ---`, 'system');
      onTurnStart(state, candidate);
      return;
    }
  }
}

export function serializeForPlayer(
  state: ServerGameState,
  playerId: string
): SanitizedGameState {
  const me = getPlayer(state, playerId);
  const myRevealedTargets = new Set(state.revealedHands[playerId] ?? []);
  const activeId = getActivePlayerId(state);

  const players: PlayerPublicView[] = state.players.map((p) => {
    const hideHandCount =
      p.id !== playerId &&
      ((isChaosMode(state) && hasPowerUp(state, p, 'PHANTOM_SHROUD')) ||
        p.smokeScreened);

    const bypassCap =
      p.id === playerId ? getEffectivePowerUpCount(state, p, 'BYPASS_CHIP') : 0;
    const hasOverclock =
      p.id === playerId && hasPowerUp(state, p, 'OVERCLOCK');

    const view: PlayerPublicView = {
      id: p.id,
      name: p.name,
      isBot: p.isBot,
      isHost: p.isHost,
      alive: p.alive,
      connected: p.connected,
      handCount: hideHandCount ? null : p.hand.length,
      skipDraw: p.skipDraw,
      blocked: p.blocked,
      smokeScreened: p.smokeScreened,
      minimalistShield: p.minimalistShield,
      fortifyCharges: p.fortifyCharges,
      attachedTimeBomb: p.attachedTimeBomb
        ? {
            ticksRemaining: p.attachedTimeBomb.ticksRemaining,
            sourcePlayerId: p.attachedTimeBomb.sourcePlayerId,
          }
        : null,
      powerUps: isChaosMode(state)
        ? p.powerUps.map((u) => ({ ...u }))
        : [],
      maxPowerUpSlots: getMaxPowerUpSlots(state, p),
      bypassRemaining:
        p.id === playerId && p.blocked
          ? Math.max(0, bypassCap - p.bypassUsedThisTurn)
          : undefined,
      overclockPlaysRemaining: hasOverclock
        ? Math.max(0, 2 - p.proactivePlaysThisTurn)
        : undefined,
      wireCutterAvailable:
        p.id === playerId &&
        hasPowerUp(state, p, 'WIRE_CUTTER') &&
        !p.wireCutterUsedThisTurn &&
        p.hand.length >= 2,
      sleightAvailable:
        p.id === playerId &&
        hasPowerUp(state, p, 'SLEIGHT_OF_HAND') &&
        !p.sleightUsedThisTurn &&
        state.discardPile.length > 0 &&
        p.hand.length > 0,
    };
    if (p.id !== playerId && myRevealedTargets.has(p.id)) {
      view.revealedHand = p.hand.map((c) => ({ ...c }));
    }
    return view;
  });

  // BOMB_RADAR: privately alerts owner on their turn when drawPile[0] is BOMB or TIME_BOMB
  const bombRadarAlert = Boolean(
    isChaosMode(state) &&
      me &&
      me.alive &&
      activeId === playerId &&
      hasPowerUp(state, me, 'BOMB_RADAR') &&
      (state.drawPile[0]?.type === 'BOMB' ||
        state.drawPile[0]?.type === 'TIME_BOMB')
  );

  // CARD_COUNTER: owner-only exact counts of BOMB, TIME_BOMB, and DEFUSE remaining in drawPile
  let cardCounterInfo: CardCounterInfo | undefined;
  if (isChaosMode(state) && me && me.alive && hasPowerUp(state, me, 'CARD_COUNTER')) {
    cardCounterInfo = {
      bombs: state.drawPile.filter((c) => c.type === 'BOMB').length,
      timeBombs: state.drawPile.filter((c) => c.type === 'TIME_BOMB').length,
      defuses: state.drawPile.filter((c) => c.type === 'DEFUSE').length,
    };
  }

  let sanitizedChoice: SanitizedPendingChoice | null = null;
  if (state.pendingChoice) {
    const c = state.pendingChoice;
    switch (c.type) {
      case 'GRAB_CARD': {
        const target = getPlayer(state, c.targetId);
        const actor = getPlayer(state, c.actorId);
        let bombIndices: number[] | undefined;
        if (
          c.actorId === playerId &&
          target &&
          hasPowerUp(state, actor, 'MAGNETIC_GLOVES')
        ) {
          bombIndices = target.hand
            .map((card, i) => ({ card, i }))
            .filter((x) => x.card.type === 'BOMB' || x.card.type === 'TIME_BOMB')
            .map((x) => x.i);
        }
        sanitizedChoice = {
          type: 'GRAB_CARD',
          actorId: c.actorId,
          targetId: c.targetId,
          targetHandCount: target?.hand.length ?? 0,
          remainingPicks: c.remainingPicks,
          bombIndices,
        };
        break;
      }
      case 'DONATION_PICK_TARGET':
      case 'REVEAL_PICK_TARGET': {
        sanitizedChoice = {
          type: c.type,
          actorId: c.actorId,
          validTargetIds: [...c.validTargetIds],
        };
        break;
      }
      case 'DONATION_GIVE_CARD': {
        sanitizedChoice = {
          type: 'DONATION_GIVE_CARD',
          actorId: c.actorId,
          donorId: c.donorId,
          receiverId: c.receiverId,
          remainingPicks: c.remainingPicks,
        };
        break;
      }
      case 'SEARCH_PICK':
      case 'JUNKYARD_PICK':
      case 'SALVAGE_PICK': {
        sanitizedChoice = {
          type: c.type,
          actorId: c.actorId,
          cardCount: c.cards.length,
          cards:
            c.actorId === playerId ? c.cards.map((x) => ({ ...x })) : undefined,
        };
        break;
      }
      case 'POWER_UP_PICK': {
        const actor = getPlayer(state, c.actorId);
        const maxSlots = getMaxPowerUpSlots(state, actor);
        sanitizedChoice = {
          type: 'POWER_UP_PICK',
          actorId: c.actorId,
          packType: c.packType,
          optionCount: c.options.length,
          options:
            c.actorId === playerId
              ? c.options.map((u) => ({ ...u }))
              : undefined,
          needsReplace: (actor?.powerUps.length ?? 0) >= maxSlots,
          maxSlots,
        };
        break;
      }
      case 'POWER_SIPHON_PICK': {
        sanitizedChoice = {
          type: 'POWER_SIPHON_PICK',
          actorId: c.actorId,
          targets: c.targets.map((t) => ({
            playerId: t.playerId,
            powerUps: t.powerUps.map((u) => ({ ...u })),
          })),
          isMirroredResolution: c.isMirroredResolution,
        };
        break;
      }
      case 'POWER_SIPHON_REPLACE': {
        sanitizedChoice = {
          type: 'POWER_SIPHON_REPLACE',
          actorId: c.actorId,
          stolenPowerUp: { ...c.stolenPowerUp },
          fromPlayerId: c.fromPlayerId,
        };
        break;
      }
      case 'EXILE_EXCESS_POWERUP': {
        const actor = getPlayer(state, c.actorId);
        const maxSlots = getMaxPowerUpSlots(state, actor);
        sanitizedChoice = {
          type: 'EXILE_EXCESS_POWERUP',
          actorId: c.actorId,
          maxSlots,
          excessCount: Math.max(1, (actor?.powerUps.length ?? 0) - maxSlots),
        };
        break;
      }
      case 'TIME_THIEF_PICK': {
        sanitizedChoice = {
          type: 'TIME_THIEF_PICK',
          actorId: c.actorId,
          afflictedPlayerIds: [...c.afflictedPlayerIds],
          validTargetIds: [...c.validTargetIds],
        };
        break;
      }
      case 'WIRE_CUTTER_DISCARD': {
        sanitizedChoice = {
          type: 'WIRE_CUTTER_DISCARD',
          actorId: c.actorId,
          requiredCount: 2,
        };
        break;
      }
      case 'SLEIGHT_SWAP_PICK': {
        const top = state.discardPile[state.discardPile.length - 1];
        if (top) {
          sanitizedChoice = {
            type: 'SLEIGHT_SWAP_PICK',
            actorId: c.actorId,
            discardTop: { ...top },
          };
        }
        break;
      }
    }
  }

  return {
    roomCode: state.roomCode,
    phase: state.phase,
    settings: { ...state.settings },
    players,
    turnOrder: [...state.turnOrder],
    currentTurnIndex: state.currentTurnIndex,
    activePlayerId: activeId,
    turnDirection: state.turnDirection,
    deckConfig: { ...state.deckConfig },
    deckCount: state.drawPile.length,
    discardCount: state.discardPile.length,
    discardTop:
      state.discardPile.length > 0
        ? { ...state.discardPile[state.discardPile.length - 1] }
        : null,
    discardHistory: state.discardPile.slice(-6).map((c) => ({ ...c })),
    powerUpPileCount: state.powerUpPile.length,
    exiledPowerUps: state.exiledPowerUps.map((u) => ({ ...u })),
    bombRadarAlert,
    cardCounterInfo,
    myHand: me ? me.hand.map((c) => ({ ...c })) : [],
    myId: playerId,
    actionStack: state.actionStack.map((e) => ({
      ...e,
      card: { ...e.card },
    })),
    reactionDeadline: state.reactionDeadline,
    reactionDurationMs: state.reactionDurationMs,
    turnDeadline: state.turnDeadline,
    reactionEligiblePlayerIds: [...state.reactionEligiblePlayerIds],
    reactionAcceptedIds: [...state.reactionAcceptedIds],
    pendingChoice: sanitizedChoice,
    drawQueueCount: state.drawQueue.length,
    packQueueCount: state.packQueue.length,
    winnerId: state.winnerId,
    logs: state.logs.map((l) => ({ ...l })),
  };
}
