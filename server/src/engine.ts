import {
  ALL_CARD_TYPES,
  ALL_POWER_UP_IDS,
  CARD_METADATA,
  DEFAULT_ROOM_SETTINGS,
  POWER_UP_METADATA,
  autoScaleDeckConfig,
  createDefaultDeckConfig,
  isBoosterCardType,
  validateDeckConfig,
  type ActionStackEntry,
  type CardInstance,
  type CardType,
  type ChoiceSubmissionPayload,
  type CombatLogEntry,
  type DeckConfig,
  type GamePhase,
  type PlayerPublicView,
  type PowerUpId,
  type RoomSettings,
  type SanitizedGameState,
  type SanitizedPendingChoice,
} from '@bomb/shared';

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
  powerUps: PowerUpId[];
  safeHandsUsedThisTurn: number;
  bypassUsedThisTurn: number;
  chaosCoreTurns: number;
}

export interface QueuedDraw {
  playerId: string;
  fromDrawCard: boolean;
}

export interface QueuedPack {
  playerId: string;
  packType: 'POWER_UP' | 'MEGA_PACK' | 'SUPPLY_DROP' | 'CHAOS_CORE';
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
      type: 'POWER_UP_PICK';
      actorId: string;
      packType: 'POWER_UP' | 'MEGA_PACK' | 'SUPPLY_DROP' | 'CHAOS_CORE';
      options: PowerUpId[];
      sourceCard?: CardInstance;
    }
  | {
      type: 'POWER_SIPHON_PICK';
      actorId: string;
      targets: Array<{ playerId: string; powerUps: PowerUpId[] }>;
      sourceCard: CardInstance;
      isMirroredResolution?: boolean;
    }
  | {
      type: 'POWER_SIPHON_REPLACE';
      actorId: string;
      stolenPowerUpId: PowerUpId;
      fromPlayerId: string;
      sourceCard?: CardInstance;
    };

export interface EngineCallbacks {
  onStateChange?: () => void;
  onDeckReshuffled?: (count: number, message: string) => void;
  onPowerUpTriggered?: (
    playerId: string,
    powerUpId: PowerUpId,
    label: string,
    exiled?: boolean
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
  powerUpPile: PowerUpId[];
  exiledPowerUps: PowerUpId[];
  actionStack: ActionStackEntry[];
  reactionDeadline: number | null;
  reactionDurationMs: number;
  turnDeadline: number | null;
  reactionEligiblePlayerIds: string[];
  reactionAcceptedIds: string[];
  pendingChoice: InternalPendingChoice | null;
  drawQueue: QueuedDraw[];
  packQueue: QueuedPack[];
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
    actionStack: [],
    reactionDeadline: null,
    reactionDurationMs: settings.reactionTimerSec * 1000,
    turnDeadline: null,
    reactionEligiblePlayerIds: [],
    reactionAcceptedIds: [],
    pendingChoice: null,
    drawQueue: [],
    packQueue: [],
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

export function getEffectivePowerUpCount(
  state: ServerGameState,
  player: ServerPlayer | undefined,
  targetId: PowerUpId
): number {
  if (!player || !isChaosMode(state)) return 0;
  let count = 0;
  for (let i = 0; i < player.powerUps.length; i++) {
    const pid = player.powerUps[i];
    if (pid === targetId) {
      count += 1;
    } else if (pid === 'MIMIC' && i > 0 && player.powerUps[i - 1] === targetId) {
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

function emitPowerUpTrigger(
  state: ServerGameState,
  player: ServerPlayer,
  powerUpId: PowerUpId,
  customLabel?: string,
  exiled = false
): void {
  const label = customLabel ?? POWER_UP_METADATA[powerUpId].callout;
  state.callbacks.onPowerUpTriggered?.(player.id, powerUpId, label, exiled);
}

/**
 * Consumes a 1-use Power-Up (BLAST_VEST, AUTO_DEFLECTOR, GLASS_CANNON).
 * If MIMIC is immediately to its right, MIMIC triggers and is permanently exiled FIRST,
 * preserving the original Power-Up for a second use!
 */
export function consumeOneUsePowerUp(
  state: ServerGameState,
  player: ServerPlayer | undefined,
  targetId: PowerUpId
): PowerUpId | null {
  if (!player || !isChaosMode(state)) return null;
  const mimicIdx = player.powerUps.findIndex(
    (pid, idx) => pid === 'MIMIC' && idx > 0 && player.powerUps[idx - 1] === targetId
  );
  if (mimicIdx !== -1) {
    player.powerUps.splice(mimicIdx, 1);
    state.exiledPowerUps.push('MIMIC');
    emitPowerUpTrigger(state, player, 'MIMIC', 'COPIED!', true);
    addLog(
      state,
      `${player.name}'S MIMIC COPIED ${POWER_UP_METADATA[targetId].name} AND WAS EXILED!`,
      'booster'
    );
    return 'MIMIC';
  }

  const idx = player.powerUps.indexOf(targetId);
  if (idx !== -1) {
    player.powerUps.splice(idx, 1);
    state.exiledPowerUps.push(targetId);
    emitPowerUpTrigger(state, player, targetId, undefined, true);
    addLog(
      state,
      `${player.name}'S ${POWER_UP_METADATA[targetId].name} TRIGGERED AND WAS EXILED!`,
      'booster'
    );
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
    powerUps: [],
    safeHandsUsedThisTurn: 0,
    bypassUsedThisTurn: 0,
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

  const modeChanged = next.gameMode !== state.settings.gameMode;
  state.settings = next;
  state.reactionDurationMs = next.reactionTimerSec * 1000;

  if (modeChanged) {
    if (next.gameMode === 'CLASSIC') {
      for (const type of ALL_CARD_TYPES) {
        if (isBoosterCardType(type)) {
          state.deckConfig[type] = 0;
        }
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

  // Enforce Classic booster lock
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

  const nonBombs: CardInstance[] = [];
  const bombs: CardInstance[] = [];

  for (const type of ALL_CARD_TYPES) {
    const count = state.deckConfig[type] ?? 0;
    for (let i = 0; i < count; i++) {
      const card: CardInstance = {
        id: nextUid(state, 'c'),
        type,
      };
      if (type === 'BOMB') {
        bombs.push(card);
      } else {
        nonBombs.push(card);
      }
    }
  }

  shuffleArray(nonBombs, state.rng);

  for (const player of state.players) {
    player.alive = true;
    player.skipDraw = false;
    player.blocked = false;
    player.hand = [];
    player.powerUps = [];
    player.safeHandsUsedThisTurn = 0;
    player.bypassUsedThisTurn = 0;
    player.chaosCoreTurns = 0;
    for (let i = 0; i < 5; i++) {
      const dealt = nonBombs.shift();
      if (dealt) player.hand.push(dealt);
    }
  }

  state.drawPile = shuffleArray([...nonBombs, ...bombs], state.rng);
  state.discardPile = [];
  state.powerUpPile =
    state.settings.gameMode === 'CHAOS'
      ? shuffleArray([...ALL_POWER_UP_IDS], state.rng)
      : [];
  state.exiledPowerUps = [];
  state.actionStack = [];
  state.reactionDeadline = null;
  state.reactionDurationMs = state.settings.reactionTimerSec * 1000;
  state.reactionEligiblePlayerIds = [];
  state.reactionAcceptedIds = [];
  state.pendingChoice = null;
  state.drawQueue = [];
  state.packQueue = [];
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
  state.callbacks.onBanner?.(
    `${state.settings.gameMode} MODE - WATCH FOR BOMBS`,
    'system'
  );
  return { ok: true };
}

export function ensureDrawPileAvailable(state: ServerGameState): boolean {
  if (state.drawPile.length > 0) {
    return true;
  }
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

function drawGuaranteedNonBomb(
  state: ServerGameState,
  player: ServerPlayer
): boolean {
  if (state.drawPile.length === 0) {
    ensureDrawPileAvailable(state);
  }
  let idx = state.drawPile.findIndex((c) => c.type !== 'BOMB');
  if (idx === -1 && state.discardPile.some((c) => c.type !== 'BOMB')) {
    // Fallback to discard non-bomb if drawPile is 100% bombs
    const dIdx = state.discardPile.findIndex((c) => c.type !== 'BOMB');
    if (dIdx !== -1) {
      const [c] = state.discardPile.splice(dIdx, 1);
      player.hand.push(c);
      return true;
    }
  }
  if (idx === -1) return false;
  const [safe] = state.drawPile.splice(idx, 1);
  player.hand.push(safe);
  return true;
}

function drawRandomNonBombFromDiscard(
  state: ServerGameState,
  player: ServerPlayer
): boolean {
  const validIndices: number[] = [];
  for (let i = 0; i < state.discardPile.length; i++) {
    if (state.discardPile[i].type !== 'BOMB') validIndices.push(i);
  }
  if (validIndices.length === 0) return false;
  const pickIdx =
    validIndices[Math.floor(state.rng() * validIndices.length)];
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
): Array<{ playerId: string; powerUps: PowerUpId[] }> {
  return getAlivePlayers(state)
    .filter((p) => p.id !== actorId && p.powerUps.length > 0)
    .map((p) => ({ playerId: p.id, powerUps: [...p.powerUps] }));
}

function pushToStackAndOpenReaction(
  state: ServerGameState,
  entry: ActionStackEntry,
  customDurationMs?: number
): void {
  state.actionStack.push(entry);
  if (entry.card.type === 'BOMB') {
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

  // Classic mode strictly blocks all 4 booster cards
  if (!isChaosMode(state) && isBoosterCardType(card.type)) {
    return { ok: false, error: 'BOOSTER CARDS ARE DISABLED IN CLASSIC MODE' };
  }

  // BLOCK rule fix:
  // While blocked === true, player CANNOT initiate proactive plays in ACTION_PHASE,
  // EXCEPT:
  //   1) DISABLE strictly to self-cleanse BLOCK / SKIP
  //   2) BYPASS_CHIP permitting up to N proactive plays (1, or 2 with MIMIC)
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
            'BLOCKED - CANNOT INITIATE PLAYS; REACTIONS STILL ALLOWED (USE DISABLE TO CLEANSE)',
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
    player.blocked = false;
    player.skipDraw = false;
    state.discardPile.push(card);
    addLog(
      state,
      `${player.name} PLAYED DISABLE TO SELF-CLEANSE STATUS EFFECTS`,
      'defense'
    );
    // SILENCER also triggers on resolving DISABLE
    const silencerCount = getEffectivePowerUpCount(state, player, 'SILENCER');
    if (silencerCount > 0) {
      for (let i = 0; i < silencerCount; i++) {
        drawGuaranteedNonBomb(state, player);
      }
      emitPowerUpTrigger(state, player, 'SILENCER');
    }
    return { ok: true };
  }

  if (card.type === 'DEFUSE' || card.type === 'MIRROR') {
    return { ok: false, error: `${card.type} CAN ONLY BE PLAYED AS A REACTION` };
  }

  if (card.type === 'JUNKYARD' && state.discardPile.length === 0) {
    return { ok: false, error: 'DISCARD PILE IS EMPTY' };
  }

  if (card.type === 'POWER_SIPHON') {
    const siphonTargets = getPowerSiphonTargets(state, playerId);
    if (siphonTargets.length === 0) {
      return {
        ok: false,
        error: 'NO OPPONENT HOLDS A POWER-UP TO SIPHON',
      };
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

  // Commit bypass charge if applicable
  if (usedBypass) {
    player.bypassUsedThisTurn += 1;
    emitPowerUpTrigger(state, player, 'BYPASS_CHIP');
    addLog(state, `${player.name} USED BYPASS CHIP WHILE BLOCKED!`, 'booster');
  }

  // Remove card from hand
  player.hand.splice(cardIdx, 1);

  // POWER_SIPHON: pick opponent + specific Power-Up (or use direct params)
  if (card.type === 'POWER_SIPHON') {
    const siphonTargets = getPowerSiphonTargets(state, playerId);
    if (targetId && siphonPowerUpId) {
      const tEntry = siphonTargets.find((t) => t.playerId === targetId);
      if (!tEntry || !tEntry.powerUps.includes(siphonPowerUpId)) {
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

  // Target-selectable aggressive cards: DONATION & REVEAL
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

  // Directional aggressive cards: BOMB, SKIP, BLOCK, GRAB
  if (
    card.type === 'BOMB' ||
    card.type === 'SKIP' ||
    card.type === 'BLOCK' ||
    card.type === 'GRAB'
  ) {
    const nextTargetId = getNextAlivePlayerId(state, playerId);
    if (!nextTargetId) {
      player.hand.push(card);
      return { ok: false, error: 'NO NEXT ALIVE PLAYER' };
    }
    const targetPlayer = getPlayer(state, nextTargetId);
    addLog(
      state,
      `${player.name} LAUNCHED ${CARD_METADATA[card.type].label} AT ${targetPlayer?.name}`,
      card.type === 'BOMB' ? 'danger' : 'action'
    );
    let customDur: number | undefined;
    if (card.type === 'BOMB') {
      state.callbacks.onBanner?.(
        `BOMB THROWN AT ${targetPlayer?.name}!`,
        'danger'
      );
      if (hasPowerUp(state, player, 'HOT_POTATO')) {
        const halfSec = Math.max(
          2,
          Math.floor(state.settings.reactionTimerSec / 2)
        );
        customDur = halfSec * 1000;
        emitPowerUpTrigger(state, player, 'HOT_POTATO');
        addLog(
          state,
          `HOT POTATO HALVED ${targetPlayer?.name}'S REACTION TIMER TO ${halfSec}S!`,
          'booster'
        );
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

function getUnderlyingUncancelledBase(
  stack: ActionStackEntry[]
): ActionStackEntry | null {
  for (let i = stack.length - 1; i >= 0; i--) {
    const t = stack[i].card.type;
    if (t !== 'MIRROR' && t !== 'DISABLE') {
      return stack[i];
    }
  }
  return null;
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
    if (drawGuaranteedNonBomb(state, player)) actual++;
  }
  if (actual > 0) {
    emitPowerUpTrigger(state, player, 'SECOND_WIND', `+${actual} SAFE!`);
    addLog(
      state,
      `SECOND WIND GRANTED ${player.name} ${actual} SAFE CARDS!`,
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
    if (drawRandomNonBombFromDiscard(state, player)) salvaged++;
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

/**
 * REACTION_PHASE:
 * Strictly NEVER restricted by `player.blocked`!
 * Blocked players can freely play DEFUSE, MIRROR, DISABLE, or counter-BOMB.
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
  const base = getUnderlyingUncancelledBase(state.actionStack);

  // Case 1: Top of stack is BOMB
  if (top.card.type === 'BOMB') {
    if (top.targetId !== playerId) {
      return { ok: false, error: 'ONLY THE BOMB TARGET CAN REACT' };
    }
    if (card.type === 'DISABLE') {
      return { ok: false, error: 'CANNOT DISABLE A BOMB' };
    }
    if (card.type === 'DEFUSE') {
      player.hand.splice(cardIdx, 1);
      state.discardPile.push(card);
      const bombCard = top.card;
      for (let i = 0; i < state.actionStack.length - 1; i++) {
        state.discardPile.push(state.actionStack[i].card);
      }
      player.hand.push(bombCard);
      state.actionStack = [];
      state.reactionDeadline = null;
      state.reactionEligiblePlayerIds = [];
      state.reactionAcceptedIds = [];
      addLog(
        state,
        `${player.name} DEFUSED THE BOMB AND STORED IT IN HAND!`,
        'defense'
      );
      state.callbacks.onBanner?.(`${player.name} DEFUSED THE BOMB`, 'defense');
      triggerScavengerIfOwned(state, player);
      triggerSecondWindIfOwned(state, player);
      afterStackResolved(state);
      return { ok: true };
    }
    if (card.type === 'MIRROR') {
      if (top.source !== 'PLAY') {
        return {
          ok: false,
          error: 'CANNOT MIRROR A DRAWN BOMB (USE DEFUSE OR BOMB)',
        };
      }
      player.hand.splice(cardIdx, 1);
      const sender = getPlayer(state, top.actorId);
      addLog(
        state,
        `${player.name} MIRRORED THE BOMB BACK AT ${sender?.name}!`,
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
      openReactionWindow(state, [top.actorId]);
      return { ok: true };
    }
    if (card.type === 'BOMB') {
      player.hand.splice(cardIdx, 1);
      const counterTargetId =
        top.source === 'PLAY'
          ? top.actorId
          : getNextAlivePlayerId(state, playerId);
      if (!counterTargetId) {
        player.hand.push(card);
        return { ok: false, error: 'NO TARGET FOR COUNTER BOMB' };
      }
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
      triggerSecondWindIfOwned(state, player);
      let customDur: number | undefined;
      if (hasPowerUp(state, player, 'HOT_POTATO')) {
        const halfSec = Math.max(
          2,
          Math.floor(state.settings.reactionTimerSec / 2)
        );
        customDur = halfSec * 1000;
        emitPowerUpTrigger(state, player, 'HOT_POTATO');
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
      error: 'ONLY DEFUSE, MIRROR (INCOMING), OR BOMB CAN COUNTER A BOMB',
    };
  }

  // Case 2: Top of stack is MIRROR
  if (top.card.type === 'MIRROR') {
    if (base && base.card.type === 'BOMB' && top.targetId === playerId) {
      if (card.type === 'DEFUSE') {
        player.hand.splice(cardIdx, 1);
        state.discardPile.push(card);
        for (const entry of state.actionStack) {
          if (entry.id === base.id) {
            player.hand.push(entry.card);
          } else {
            state.discardPile.push(entry.card);
          }
        }
        state.actionStack = [];
        state.reactionDeadline = null;
        state.reactionEligiblePlayerIds = [];
        state.reactionAcceptedIds = [];
        addLog(
          state,
          `${player.name} DEFUSED THE DEFLECTED BOMB AND STORED IT!`,
          'defense'
        );
        triggerScavengerIfOwned(state, player);
        triggerSecondWindIfOwned(state, player);
        afterStackResolved(state);
        return { ok: true };
      }
      if (card.type === 'BOMB') {
        player.hand.splice(cardIdx, 1);
        const targetPlayer = getPlayer(state, top.actorId);
        addLog(
          state,
          `${player.name} COUNTERED WITH A BOMB AT ${targetPlayer?.name}!`,
          'danger'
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
        openReactionWindow(state, [top.actorId]);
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
      if (base && base.card.type === 'BOMB') {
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
      openReactionWindow(state, [top.actorId]);
      return { ok: true };
    }
    if (card.type === 'DISABLE') {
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
    return { ok: false, error: 'PLAY MIRROR OR DISABLE TO COUNTER MIRROR' };
  }

  // Case 3: Top of stack is DISABLE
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
      return {
        ok: false,
        error: 'SILENCER: THIS DISABLE CANNOT BE COUNTERED',
      };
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

  // Case 4: Global cards (RESET, UNIVERSAL_DRAW, SUPPLY_DROP)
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

  // Case 5: Targeted aggressive cards (SKIP, BLOCK, GRAB, DONATION, REVEAL, POWER_SIPHON)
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

  // Case 6: Non-targeted utility/draw/booster cards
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

  // LIFO Disable cancellations
  for (let i = stack.length - 1; i >= 1; i--) {
    if (!stack[i].cancelled && stack[i].card.type === 'DISABLE') {
      stack[i - 1].cancelled = true;
    }
  }

  // Discard all DISABLE cards and trigger SILENCER for uncancelled DISABLEs
  for (const entry of stack) {
    if (entry.card.type === 'DISABLE') {
      state.discardPile.push(entry.card);
      if (!entry.cancelled) {
        const owner = getPlayer(state, entry.actorId);
        const silencerCount = getEffectivePowerUpCount(state, owner, 'SILENCER');
        if (owner && owner.alive && silencerCount > 0) {
          for (let k = 0; k < silencerCount; k++) {
            drawGuaranteedNonBomb(state, owner);
          }
          emitPowerUpTrigger(state, owner, 'SILENCER');
          addLog(
            state,
            `SILENCER DREW ${silencerCount} SAFE CARD(S) FOR ${owner.name}!`,
            'booster'
          );
        }
      }
    }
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
    const victim = getPlayer(state, victimId);

    // Check BLAST_VEST before eliminating!
    if (victim && victim.alive && consumeOneUsePowerUp(state, victim, 'BLAST_VEST')) {
      for (const entry of stack) {
        if (entry.card.type === 'DISABLE') continue;
        if (entry.id === lastBomb.id) {
          // Shuffle that BOMB back into drawPile!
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

    // Discard all non-DISABLE stack cards
    for (const entry of stack) {
      if (entry.card.type !== 'DISABLE') {
        state.discardPile.push(entry.card);
      }
    }

    if (victim && victim.alive) {
      eliminatePlayer(state, victim);
      if (checkWinCondition(state)) {
        return;
      }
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
      if (!stack[i].cancelled) {
        mirrorCount++;
      }
    } else if (stack[i].card.type !== 'DISABLE') {
      state.discardPile.push(stack[i].card);
    }
  }

  if (base.cancelled) {
    state.discardPile.push(base.card);
    addLog(
      state,
      `${CARD_METADATA[base.card.type].label} WAS CANCELLED!`,
      'defense'
    );
    afterStackResolved(state);
    return;
  }

  const swapped = mirrorCount % 2 === 1 && base.targetId !== null;
  const effectiveActorId = swapped ? (base.targetId as string) : base.actorId;
  const effectiveTargetId = swapped ? base.actorId : base.targetId;

  executeCardEffect(
    state,
    base.card,
    effectiveActorId,
    effectiveTargetId,
    swapped,
    base.siphonPowerUpId
  );
}

function eliminatePlayer(state: ServerGameState, victim: ServerPlayer): void {
  victim.alive = false;
  victim.blocked = false;
  victim.skipDraw = false;

  // Permanently exile all Power-Ups held by eliminated player
  if (victim.powerUps.length > 0) {
    state.exiledPowerUps.push(...victim.powerUps);
    addLog(
      state,
      `${victim.name}'S POWER-UPS (${victim.powerUps.length}) WERE PERMANENTLY EXILED!`,
      'booster'
    );
    victim.powerUps = [];
  }

  // VAMPIRE_DECK: other alive players salvage 1 random non-Bomb from victim's hand or discardPile
  if (isChaosMode(state)) {
    for (const other of getAlivePlayers(state)) {
      if (other.id === victim.id) continue;
      const vampCount = getEffectivePowerUpCount(state, other, 'VAMPIRE_DECK');
      if (vampCount <= 0) continue;
      let drained = 0;
      for (let i = 0; i < vampCount; i++) {
        const victimNonBombs = victim.hand
          .map((c, idx) => ({ c, idx }))
          .filter((x) => x.c.type !== 'BOMB');
        if (victimNonBombs.length > 0) {
          const pick =
            victimNonBombs[Math.floor(state.rng() * victimNonBombs.length)];
          const [stolen] = victim.hand.splice(pick.idx, 1);
          other.hand.push(stolen);
          drained++;
        } else if (drawRandomNonBombFromDiscard(state, other)) {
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

  // Remove victim's remaining queued draws and packs
  state.drawQueue = state.drawQueue.filter((q) => q.playerId !== victim.id);
  state.packQueue = state.packQueue.filter((q) => q.playerId !== victim.id);

  addLog(state, `${victim.name} WAS ELIMINATED BY A BOMB!`, 'danger');
  state.callbacks.onBanner?.(`${victim.name} ELIMINATED!`, 'danger');
}

function drawBoosterOptions(
  state: ServerGameState,
  packType: 'POWER_UP' | 'MEGA_PACK' | 'SUPPLY_DROP' | 'CHAOS_CORE'
): PowerUpId[] {
  if (state.powerUpPile.length === 0) return [];

  if (packType === 'MEGA_PACK') {
    const desired = Math.min(5, state.powerUpPile.length);
    const chosen: PowerUpId[] = [];
    // Prioritize at least 2 RARE Power-Ups if available
    const rareIndices: number[] = [];
    for (let i = 0; i < state.powerUpPile.length; i++) {
      if (POWER_UP_METADATA[state.powerUpPile[i]].rarity === 'RARE') {
        rareIndices.push(i);
      }
    }
    shuffleArray(rareIndices, state.rng);
    const pickedRares = rareIndices.slice(0, Math.min(2, rareIndices.length));
    // Splice from highest index down to avoid index shift
    pickedRares.sort((a, b) => b - a);
    for (const rIdx of pickedRares) {
      const [id] = state.powerUpPile.splice(rIdx, 1);
      chosen.push(id);
    }
    while (chosen.length < desired && state.powerUpPile.length > 0) {
      chosen.push(state.powerUpPile.shift()!);
    }
    return shuffleArray(chosen, state.rng);
  }

  const desired = Math.min(3, state.powerUpPile.length);
  const chosen: PowerUpId[] = [];
  for (let i = 0; i < desired; i++) {
    chosen.push(state.powerUpPile.shift()!);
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
    drawGuaranteedNonBomb(state, player);
    const msg = 'BOOSTER PILE DEPLETED - SAFE DRAW';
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
    const opened = openPackForPlayer(state, next.playerId, next.packType);
    if (opened) return true;
  }
  return false;
}

function applySkipOrBlockTargets(
  state: ServerGameState,
  kind: 'SKIP' | 'BLOCK',
  actor: ServerPlayer | undefined,
  primaryTarget: ServerPlayer | undefined
): void {
  if (!primaryTarget || !primaryTarget.alive) return;

  // Determine target list (CHAIN_REACTION expands to 2 or 3 targets when >= 3 alive)
  const targets: ServerPlayer[] = [primaryTarget];
  const aliveCount = getAlivePlayers(state).length;
  const chainCount = getEffectivePowerUpCount(state, actor, 'CHAIN_REACTION');
  if (actor && chainCount > 0 && aliveCount >= 3) {
    const extraCount = chainCount; // +1 for CHAIN_REACTION, +2 with MIMIC
    const nextIds = getNextNAlivePlayerIds(state, primaryTarget.id, extraCount);
    for (const nid of nextIds) {
      if (nid === actor.id) continue;
      const p = getPlayer(state, nid);
      if (p && p.alive && !targets.some((t) => t.id === p.id)) {
        targets.push(p);
      }
    }
    if (targets.length > 1) {
      emitPowerUpTrigger(state, actor, 'CHAIN_REACTION');
    }
  }

  for (const t of targets) {
    // AUTO_DEFLECTOR reflects SKIP/BLOCK back to actor!
    if (actor && actor.alive && consumeOneUsePowerUp(state, t, 'AUTO_DEFLECTOR')) {
      if (kind === 'SKIP') {
        actor.skipDraw = true;
        addLog(
          state,
          `${t.name}'S AUTO DEFLECTOR BOUNCED SKIP BACK TO ${actor.name}!`,
          'booster'
        );
      } else {
        actor.blocked = true;
        addLog(
          state,
          `${t.name}'S AUTO DEFLECTOR BOUNCED BLOCK BACK TO ${actor.name}!`,
          'booster'
        );
      }
      continue;
    }

    if (kind === 'SKIP') {
      t.skipDraw = true;
      addLog(state, `${t.name} IS MARKED SKIP DRAW`, 'action');
    } else {
      t.blocked = true;
      addLog(state, `${t.name} IS BLOCKED FOR THEIR NEXT TURN`, 'action');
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

  switch (card.type) {
    case 'SKIP': {
      state.discardPile.push(card);
      applySkipOrBlockTargets(state, 'SKIP', actor, target);
      afterStackResolved(state);
      return;
    }

    case 'BLOCK': {
      state.discardPile.push(card);
      applySkipOrBlockTargets(state, 'BLOCK', actor, target);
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
          addLog(
            state,
            `${target.name}'S KEVLAR POCKET BLOCKED REVEAL!`,
            'booster'
          );
        } else {
          if (!state.revealedHands[actorId]) {
            state.revealedHands[actorId] = [];
          }
          if (!state.revealedHands[actorId].includes(target.id)) {
            state.revealedHands[actorId].push(target.id);
          }
          addLog(
            state,
            `${actor.name} REVEALED ${target.name}'S HAND UNTIL END OF TURN`,
            'info'
          );
        }
      }
      afterStackResolved(state);
      return;
    }

    case 'SHUFFLE': {
      state.discardPile.push(card);
      shuffleArray(state.drawPile, state.rng);
      addLog(state, `${actor?.name} SHUFFLED THE DRAW PILE`, 'info');
      // BOMB_MAGNET: secretly place 1 BOMB at index 1 (2nd card from top)
      if (
        actor &&
        hasPowerUp(state, actor, 'BOMB_MAGNET') &&
        state.drawPile.length >= 2
      ) {
        const bombIdx = state.drawPile.findIndex((c) => c.type === 'BOMB');
        if (bombIdx !== -1) {
          const [bombCard] = state.drawPile.splice(bombIdx, 1);
          // Ensure index 0 is non-Bomb if any non-Bomb exists
          if (state.drawPile[0]?.type === 'BOMB') {
            const safeIdx = state.drawPile.findIndex((c) => c.type !== 'BOMB');
            if (safeIdx !== -1) {
              [state.drawPile[0], state.drawPile[safeIdx]] = [
                state.drawPile[safeIdx],
                state.drawPile[0],
              ];
            }
          }
          state.drawPile.splice(1, 0, bombCard);
          emitPowerUpTrigger(state, actor, 'BOMB_MAGNET');
          addLog(state, `BOMB MAGNET RIGGED THE DECK!`, 'booster');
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
      if (actor && hasPowerUp(state, actor, 'REVERSE_ENGINE')) {
        actor.skipDraw = true;
        emitPowerUpTrigger(state, actor, 'REVERSE_ENGINE');
        addLog(
          state,
          `REVERSE ENGINE GRANTED ${actor.name} SKIP DRAW THIS TURN!`,
          'booster'
        );
      }
      afterStackResolved(state);
      return;
    }

    case 'SEARCH': {
      if (state.drawPile.length === 0) {
        ensureDrawPileAvailable(state);
      }
      if (state.drawPile.length === 0) {
        state.discardPile.push(card);
        addLog(state, 'SEARCH FAILED: NO CARDS IN DECK', 'info');
        afterStackResolved(state);
        return;
      }
      const sharkBonus =
        2 * getEffectivePowerUpCount(state, actor, 'CARD_SHARK');
      if (sharkBonus > 0 && actor) {
        emitPowerUpTrigger(state, actor, 'CARD_SHARK');
      }
      const depth = Math.min(5 + sharkBonus, state.drawPile.length);
      const topCards = state.drawPile.slice(0, depth);
      state.phase = 'PENDING_CHOICE';
      state.pendingChoice = {
        type: 'SEARCH_PICK',
        actorId,
        cards: topCards,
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
      const sharkBonus =
        2 * getEffectivePowerUpCount(state, actor, 'CARD_SHARK');
      if (sharkBonus > 0 && actor) {
        emitPowerUpTrigger(state, actor, 'CARD_SHARK');
      }
      const depth = Math.min(5 + sharkBonus, state.discardPile.length);
      const bottomCards = state.discardPile.slice(0, depth);
      state.phase = 'PENDING_CHOICE';
      state.pendingChoice = {
        type: 'JUNKYARD_PICK',
        actorId,
        cards: bottomCards,
        sourceCard: card,
      };
      resetTurnDeadline(state);
      return;
    }

    case 'DRAW': {
      state.discardPile.push(card);
      state.drawQueue.push({ playerId: actorId, fromDrawCard: true });
      processDrawQueue(state);
      return;
    }

    case 'DOUBLE_DRAW': {
      state.discardPile.push(card);
      state.drawQueue.push(
        { playerId: actorId, fromDrawCard: true },
        { playerId: actorId, fromDrawCard: true }
      );
      processDrawQueue(state);
      return;
    }

    case 'TRIPLE_DRAW': {
      state.discardPile.push(card);
      state.drawQueue.push(
        { playerId: actorId, fromDrawCard: true },
        { playerId: actorId, fromDrawCard: true },
        { playerId: actorId, fromDrawCard: true }
      );
      processDrawQueue(state);
      return;
    }

    case 'ULTRA_DRAW': {
      state.discardPile.push(card);
      state.drawQueue.push(
        { playerId: actorId, fromDrawCard: true },
        { playerId: actorId, fromDrawCard: true },
        { playerId: actorId, fromDrawCard: true },
        { playerId: actorId, fromDrawCard: true }
      );
      processDrawQueue(state);
      return;
    }

    case 'UNIVERSAL_DRAW': {
      state.discardPile.push(card);
      state.drawQueue.push(
        { playerId: actorId, fromDrawCard: false },
        { playerId: actorId, fromDrawCard: false }
      );
      const n = state.turnOrder.length;
      const startIdx = state.turnOrder.indexOf(actorId);
      for (let step = 1; step < n; step++) {
        const idx = (((startIdx + step * state.turnDirection) % n) + n) % n;
        const pid = state.turnOrder[idx];
        const p = getPlayer(state, pid);
        if (p && p.alive && p.id !== actorId) {
          // TAX_COLLECTOR: skip forced draw and pull 1 random non-Bomb from discardPile
          const taxCount = getEffectivePowerUpCount(state, p, 'TAX_COLLECTOR');
          if (taxCount > 0) {
            for (let t = 0; t < taxCount; t++) {
              drawRandomNonBombFromDiscard(state, p);
            }
            emitPowerUpTrigger(state, p, 'TAX_COLLECTOR');
            addLog(
              state,
              `TAX COLLECTOR LET ${p.name} SKIP UNIVERSAL DRAW AND SALVAGE FROM DISCARD!`,
              'booster'
            );
          } else {
            state.drawQueue.push({ playerId: p.id, fromDrawCard: false });
          }
        }
      }
      addLog(state, 'UNIVERSAL DRAW WAVE INITIATED!', 'danger');
      processDrawQueue(state);
      return;
    }

    case 'RESET': {
      const alive = getAlivePlayers(state);
      // RESET_ANCHOR: keep 1+ card per player BEFORE recycling hands
      const anchoredByPlayer = new Map<string, CardInstance[]>();
      for (const p of alive) {
        const anchorCount = getEffectivePowerUpCount(state, p, 'RESET_ANCHOR');
        if (anchorCount > 0 && p.hand.length > 0) {
          const kept: CardInstance[] = [];
          for (let k = 0; k < anchorCount && p.hand.length > 0; k++) {
            let pickIdx = p.hand.findIndex((c) => c.type === 'DEFUSE');
            if (pickIdx === -1) {
              pickIdx = p.hand.findIndex((c) => c.type === 'MIRROR');
            }
            if (pickIdx === -1) {
              pickIdx = Math.floor(state.rng() * p.hand.length);
            }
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

      const nonBombs: CardInstance[] = [];
      const bombs: CardInstance[] = [];
      for (const c of pool) {
        if (c.type === 'BOMB') bombs.push(c);
        else nonBombs.push(c);
      }

      shuffleArray(nonBombs, state.rng);

      for (const p of alive) {
        const kept = anchoredByPlayer.get(p.id) ?? [];
        p.hand.push(...kept);
        for (let i = 0; i < 3; i++) {
          const safe = nonBombs.shift();
          if (safe) p.hand.push(safe);
        }
      }

      state.drawPile = shuffleArray([...nonBombs, ...bombs], state.rng);
      addLog(
        state,
        'GLOBAL RESET COMPLETE: HANDS & DISCARD RECYCLED, 3 SAFE CARDS DEALT!',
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
      if (!processPackQueue(state)) {
        afterStackResolved(state);
      }
      return;
    }

    case 'POWER_SIPHON': {
      if (!actor || !target || !target.alive || target.powerUps.length === 0) {
        state.discardPile.push(card);
        addLog(state, 'POWER SIPHON NO-OP: TARGET HOLDS NO POWER-UPS', 'info');
        afterStackResolved(state);
        return;
      }

      // If MIRRORed, the new stealer (effectiveActor) picks which Power-Up to steal from the original caster!
      if (wasMirrored || !siphonPowerUpId || !target.powerUps.includes(siphonPowerUpId)) {
        state.phase = 'PENDING_CHOICE';
        state.pendingChoice = {
          type: 'POWER_SIPHON_PICK',
          actorId: actor.id,
          targets: [{ playerId: target.id, powerUps: [...target.powerUps] }],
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
  const idx = victim.powerUps.indexOf(powerUpId);
  if (idx === -1) {
    if (sourceCard) state.discardPile.push(sourceCard);
    afterStackResolved(state);
    return;
  }

  // If stealer already has 3 Power-Ups, prompt permanent discard to make room!
  if (stealer.powerUps.length >= 3) {
    state.phase = 'PENDING_CHOICE';
    state.pendingChoice = {
      type: 'POWER_SIPHON_REPLACE',
      actorId: stealer.id,
      stolenPowerUpId: powerUpId,
      fromPlayerId: victim.id,
      sourceCard,
    };
    resetTurnDeadline(state);
    return;
  }

  victim.powerUps.splice(idx, 1);
  stealer.powerUps.push(powerUpId);
  if (sourceCard) state.discardPile.push(sourceCard);
  addLog(
    state,
    `${stealer.name} SIPHONED ${POWER_UP_METADATA[powerUpId].name} FROM ${victim.name}!`,
    'booster'
  );
  state.callbacks.onBanner?.(
    `${stealer.name} STOLE ${POWER_UP_METADATA[powerUpId].name}!`,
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
      if (!tid || !pid || !tEntry || !tEntry.powerUps.includes(pid)) {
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
      if (!replaceId || !stealer.powerUps.includes(replaceId)) {
        return {
          ok: false,
          error: 'SELECT AN EXISTING POWER-UP TO PERMANENTLY DISCARD',
        };
      }
      const repIdx = stealer.powerUps.indexOf(replaceId);
      const vicIdx = victim.powerUps.indexOf(choice.stolenPowerUpId);
      if (vicIdx !== -1) {
        victim.powerUps.splice(vicIdx, 1);
        stealer.powerUps.splice(repIdx, 1, choice.stolenPowerUpId);
        state.exiledPowerUps.push(replaceId);
        emitPowerUpTrigger(state, stealer, replaceId, 'EXILED!', true);
        addLog(
          state,
          `${stealer.name} EXILED ${POWER_UP_METADATA[replaceId].name} AND STOLE ${POWER_UP_METADATA[choice.stolenPowerUpId].name}!`,
          'booster'
        );
      }
      if (choice.sourceCard) state.discardPile.push(choice.sourceCard);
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
      if (!chosenId || !choice.options.includes(chosenId)) {
        return { ok: false, error: 'SELECT A POWER-UP FROM THE PACK OR SKIP' };
      }

      if (actor.powerUps.length >= 3) {
        const replaceId = payload.replacePowerUpId;
        if (!replaceId || !actor.powerUps.includes(replaceId)) {
          return {
            ok: false,
            error:
              'TRAY FULL (3/3): SELECT AN EXISTING POWER-UP TO PERMANENTLY EXILE',
          };
        }
        const repIdx = actor.powerUps.indexOf(replaceId);
        actor.powerUps.splice(repIdx, 1, chosenId);
        state.exiledPowerUps.push(replaceId);
        emitPowerUpTrigger(state, actor, replaceId, 'EXILED!', true);
        addLog(
          state,
          `${actor.name} PERMANENTLY EXILED ${POWER_UP_METADATA[replaceId].name} TO EQUIP ${POWER_UP_METADATA[chosenId].name}!`,
          'booster'
        );
      } else {
        actor.powerUps.push(chosenId);
        addLog(
          state,
          `${actor.name} EQUIPPED ${POWER_UP_METADATA[chosenId].name}!`,
          'booster'
        );
      }

      // Return ONLY unchosen options to powerUpPile and shuffle
      const unchosen = choice.options.filter((id) => id !== chosenId);
      state.powerUpPile.push(...unchosen);
      shuffleArray(state.powerUpPile, state.rng);

      if (choice.sourceCard) state.discardPile.push(choice.sourceCard);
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
      // KEVLAR_POCKET: GRAB cannot steal any DEFUSE card
      if (
        hasPowerUp(state, target, 'KEVLAR_POCKET') &&
        target.hand[stealIdx].type === 'DEFUSE'
      ) {
        const nonDefuseIndices = target.hand
          .map((c, i) => ({ c, i }))
          .filter((x) => x.c.type !== 'DEFUSE');
        emitPowerUpTrigger(state, target, 'KEVLAR_POCKET');
        if (nonDefuseIndices.length === 0) {
          addLog(
            state,
            `${target.name}'S KEVLAR POCKET PROTECTED ALL DEFUSE CARDS FROM GRAB!`,
            'booster'
          );
          stealIdx = -1;
        } else {
          stealIdx =
            nonDefuseIndices[Math.floor(state.rng() * nonDefuseIndices.length)]
              .i;
          addLog(
            state,
            `${target.name}'S KEVLAR POCKET PROTECTED DEFUSE FROM GRAB!`,
            'booster'
          );
        }
      }

      if (stealIdx !== -1) {
        const [stolen] = target.hand.splice(stealIdx, 1);
        actor.hand.push(stolen);
        addLog(
          state,
          `${actor.name} GRABBED A HIDDEN CARD FROM ${target.name}`,
          'action'
        );
      }

      choice.remainingPicks -= 1;
      if (choice.remainingPicks > 0 && target.hand.length > 0 && stealIdx !== -1) {
        resetTurnDeadline(state);
        return { ok: true };
      }

      // POCKET_SAND: attacker becomes blocked for their next turn
      if (hasPowerUp(state, target, 'POCKET_SAND')) {
        actor.blocked = true;
        emitPowerUpTrigger(state, target, 'POCKET_SAND');
        addLog(
          state,
          `${target.name}'S POCKET SAND BLOCKED ${actor.name}!`,
          'booster'
        );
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
      if (idx === -1) {
        return { ok: false, error: 'CARD NOT IN YOUR HAND' };
      }
      const [given] = donor.hand.splice(idx, 1);
      receiver.hand.push(given);
      addLog(
        state,
        `${donor.name} DONATED A CARD TO ${receiver.name}`,
        'action'
      );

      choice.remainingPicks -= 1;
      if (choice.remainingPicks > 0 && donor.hand.length > 0) {
        resetTurnDeadline(state);
        return { ok: true };
      }

      // POCKET_SAND: attacker (receiver) becomes blocked
      if (hasPowerUp(state, donor, 'POCKET_SAND')) {
        receiver.blocked = true;
        emitPowerUpTrigger(state, donor, 'POCKET_SAND');
        addLog(
          state,
          `${donor.name}'S POCKET SAND BLOCKED ${receiver.name}!`,
          'booster'
        );
      }

      state.discardPile.push(choice.sourceCard);
      state.pendingChoice = null;
      afterStackResolved(state);
      return { ok: true };
    }

    case 'SEARCH_PICK': {
      const actor = getPlayer(state, choice.actorId);
      const cid = payload.cardId;
      const valid = choice.cards.some((c) => c.id === cid);
      if (!actor || !cid || !valid) {
        return { ok: false, error: 'INVALID SEARCH CARD SELECTION' };
      }
      const deckIdx = state.drawPile.findIndex((c) => c.id === cid);
      if (deckIdx !== -1) {
        const [picked] = state.drawPile.splice(deckIdx, 1);
        actor.hand.push(picked);
      }
      state.discardPile.push(choice.sourceCard);
      state.pendingChoice = null;
      addLog(
        state,
        `${actor.name} SALVAGED 1 CARD VIA SEARCH (DECK ORDER PRESERVED)`,
        'info'
      );
      afterStackResolved(state);
      return { ok: true };
    }

    case 'JUNKYARD_PICK': {
      const actor = getPlayer(state, choice.actorId);
      const cid = payload.cardId;
      const valid = choice.cards.some((c) => c.id === cid);
      if (!actor || !cid || !valid) {
        return { ok: false, error: 'INVALID JUNKYARD CARD SELECTION' };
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
        `${actor.name} RECOVERED A CARD FROM THE JUNKYARD`,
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

  if (player.skipDraw) {
    player.skipDraw = false;
    addLog(state, `${player.name} SKIPPED THEIR END-OF-TURN DRAW`, 'info');
    advanceTurn(state);
    return { ok: true };
  }

  const endDraws = hasPowerUp(state, player, 'OVERCLOCK') ? 2 : 1;
  for (let i = 0; i < endDraws; i++) {
    state.drawQueue.push({ playerId: player.id, fromDrawCard: false });
  }
  processDrawQueue(state);
  return { ok: true };
}

/**
 * AFK Turn Timer Auto-Advance:
 * At 0s, auto-resolves any PENDING_CHOICE randomly and triggers END TURN so AFK players never stall.
 */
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
      case 'JUNKYARD_PICK': {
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
          powerUpId: t?.powerUps[0],
        });
        return true;
      }
      case 'POWER_SIPHON_REPLACE': {
        const p = getPlayer(state, c.actorId);
        submitChoice(state, c.actorId, { replacePowerUpId: p?.powerUps[0] });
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

export function processDrawQueue(state: ServerGameState): void {
  while (state.drawQueue.length > 0) {
    const item = state.drawQueue.shift()!;
    const player = getPlayer(state, item.playerId);
    if (!player || !player.alive) {
      state.drawQueue = state.drawQueue.filter((q) => q.playerId !== item.playerId);
      continue;
    }

    const available = ensureDrawPileAvailable(state);
    if (!available) {
      continue;
    }

    const drawn = state.drawPile.shift()!;
    if (drawn.type === 'BOMB') {
      // SAFE_HANDS: first time each turn (or twice with MIMIC) drawing a Bomb via DRAW..ULTRA_DRAW
      if (item.fromDrawCard) {
        const safeCap = getEffectivePowerUpCount(state, player, 'SAFE_HANDS');
        if (player.safeHandsUsedThisTurn < safeCap) {
          player.safeHandsUsedThisTurn += 1;
          state.drawPile.push(drawn); // safely to bottom of drawPile
          emitPowerUpTrigger(state, player, 'SAFE_HANDS');
          addLog(
            state,
            `${player.name}'S SAFE HANDS MOVED A DRAWN BOMB TO THE BOTTOM OF THE DECK!`,
            'booster'
          );
          continue;
        }
      }

      addLog(state, `${player.name} DREW A BOMB!`, 'danger');
      state.callbacks.onBanner?.(`${player.name} DREW A BOMB!`, 'danger');
      state.actionStack.push({
        id: nextUid(state, 'stk'),
        card: drawn,
        actorId: player.id,
        targetId: player.id,
        source: 'DRAW_BOMB',
        isGlobal: false,
      });
      openReactionWindow(state, [player.id]);
      return;
    }

    player.hand.push(drawn);
    addLog(state, `${player.name} DREW A CARD`, 'info');
  }

  if (state.phase === 'GAME_OVER') return;

  if (state.pendingEndTurn) {
    advanceTurn(state);
  } else {
    state.phase = 'ACTION_PHASE';
    resetTurnDeadline(state);
  }
}

function afterStackResolved(state: ServerGameState): void {
  if (state.phase === 'GAME_OVER') return;
  if (state.packQueue.length > 0) {
    if (processPackQueue(state)) return;
  }
  if (state.drawQueue.length > 0) {
    processDrawQueue(state);
    return;
  }
  if (state.pendingEndTurn) {
    advanceTurn(state);
    return;
  }
  state.phase = 'ACTION_PHASE';
  resetTurnDeadline(state);
}

function onTurnStart(state: ServerGameState, player: ServerPlayer): void {
  player.safeHandsUsedThisTurn = 0;
  player.bypassUsedThisTurn = 0;

  if (!isChaosMode(state)) {
    state.phase = 'ACTION_PHASE';
    resetTurnDeadline(state);
    return;
  }

  // OVERCLOCK: draw 1 guaranteed non-Bomb card at start of turn
  if (hasPowerUp(state, player, 'OVERCLOCK')) {
    if (drawGuaranteedNonBomb(state, player)) {
      emitPowerUpTrigger(state, player, 'OVERCLOCK');
      addLog(
        state,
        `OVERCLOCK GRANTED ${player.name} 1 SAFE START-OF-TURN DRAW!`,
        'booster'
      );
    }
  }

  // CHAOS_CORE: every 3rd turn start (or every 2nd with MIMIC) opens a free 3-card pack
  const coreCount = getEffectivePowerUpCount(state, player, 'CHAOS_CORE');
  if (coreCount > 0) {
    player.chaosCoreTurns += 1;
    const interval = coreCount >= 2 ? 2 : 3;
    if (player.chaosCoreTurns >= interval) {
      player.chaosCoreTurns = 0;
      emitPowerUpTrigger(state, player, 'CHAOS_CORE');
      addLog(
        state,
        `CHAOS CORE ACTIVATED! FREE BOOSTER PACK FOR ${player.name}!`,
        'booster'
      );
      const opened = openPackForPlayer(state, player.id, 'CHAOS_CORE');
      if (opened) return;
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
      isChaosMode(state) &&
      p.id !== playerId &&
      hasPowerUp(state, p, 'PHANTOM_SHROUD');

    const bypassCap =
      p.id === playerId ? getEffectivePowerUpCount(state, p, 'BYPASS_CHIP') : 0;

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
      powerUps: isChaosMode(state) ? [...p.powerUps] : [],
      bypassRemaining:
        p.id === playerId && p.blocked
          ? Math.max(0, bypassCap - p.bypassUsedThisTurn)
          : undefined,
    };
    if (p.id !== playerId && myRevealedTargets.has(p.id)) {
      view.revealedHand = p.hand.map((c) => ({ ...c }));
    }
    return view;
  });

  // BOMB_RADAR: strictly private alert only to owner on their turn when top of drawPile is BOMB
  const bombRadarAlert = Boolean(
    isChaosMode(state) &&
      me &&
      me.alive &&
      activeId === playerId &&
      hasPowerUp(state, me, 'BOMB_RADAR') &&
      state.drawPile[0]?.type === 'BOMB'
  );

  let sanitizedChoice: SanitizedPendingChoice | null = null;
  if (state.pendingChoice) {
    const c = state.pendingChoice;
    switch (c.type) {
      case 'GRAB_CARD': {
        const target = getPlayer(state, c.targetId);
        sanitizedChoice = {
          type: 'GRAB_CARD',
          actorId: c.actorId,
          targetId: c.targetId,
          targetHandCount: target?.hand.length ?? 0,
          remainingPicks: c.remainingPicks,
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
      case 'SEARCH_PICK': {
        sanitizedChoice = {
          type: 'SEARCH_PICK',
          actorId: c.actorId,
          cardCount: c.cards.length,
          cards:
            c.actorId === playerId ? c.cards.map((x) => ({ ...x })) : undefined,
        };
        break;
      }
      case 'JUNKYARD_PICK': {
        sanitizedChoice = {
          type: 'JUNKYARD_PICK',
          actorId: c.actorId,
          cardCount: c.cards.length,
          cards:
            c.actorId === playerId ? c.cards.map((x) => ({ ...x })) : undefined,
        };
        break;
      }
      case 'POWER_UP_PICK': {
        const actor = getPlayer(state, c.actorId);
        sanitizedChoice = {
          type: 'POWER_UP_PICK',
          actorId: c.actorId,
          packType: c.packType,
          optionCount: c.options.length,
          options: c.actorId === playerId ? [...c.options] : undefined,
          needsReplace: (actor?.powerUps.length ?? 0) >= 3,
        };
        break;
      }
      case 'POWER_SIPHON_PICK': {
        sanitizedChoice = {
          type: 'POWER_SIPHON_PICK',
          actorId: c.actorId,
          targets: c.targets.map((t) => ({
            playerId: t.playerId,
            powerUps: [...t.powerUps],
          })),
          isMirroredResolution: c.isMirroredResolution,
        };
        break;
      }
      case 'POWER_SIPHON_REPLACE': {
        sanitizedChoice = {
          type: 'POWER_SIPHON_REPLACE',
          actorId: c.actorId,
          stolenPowerUpId: c.stolenPowerUpId,
          fromPlayerId: c.fromPlayerId,
        };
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
    exiledPowerUps: [...state.exiledPowerUps],
    bombRadarAlert,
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
