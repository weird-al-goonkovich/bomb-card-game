import {
  ALL_CARD_TYPES,
  CARD_METADATA,
  createDefaultDeckConfig,
  validateDeckConfig,
  type ActionStackEntry,
  type CardInstance,
  type CardType,
  type CombatLogEntry,
  type DeckConfig,
  type GamePhase,
  type PlayerPublicView,
  type SanitizedGameState,
  type SanitizedPendingChoice,
} from '@bomb/shared';

export const REACTION_TIMEOUT_MS = 8000;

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
}

export type InternalPendingChoice =
  | {
      type: 'GRAB_CARD';
      actorId: string;
      targetId: string;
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
    };

export interface EngineCallbacks {
  onStateChange?: () => void;
  onDeckReshuffled?: (count: number, message: string) => void;
  onBanner?: (
    message: string,
    tone: 'info' | 'danger' | 'defense' | 'action' | 'system'
  ) => void;
}

export interface ServerGameState {
  roomCode: string;
  phase: GamePhase;
  players: ServerPlayer[];
  turnOrder: string[];
  currentTurnIndex: number;
  turnDirection: 1 | -1;
  deckConfig: DeckConfig;
  drawPile: CardInstance[];
  discardPile: CardInstance[];
  actionStack: ActionStackEntry[];
  reactionDeadline: number | null;
  reactionEligiblePlayerIds: string[];
  reactionAcceptedIds: string[];
  pendingChoice: InternalPendingChoice | null;
  drawQueue: string[];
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
  return {
    roomCode,
    phase: 'LOBBY',
    players: [],
    turnOrder: [],
    currentTurnIndex: 0,
    turnDirection: 1,
    deckConfig: createDefaultDeckConfig(),
    drawPile: [],
    discardPile: [],
    actionStack: [],
    reactionDeadline: null,
    reactionEligiblePlayerIds: [],
    reactionAcceptedIds: [],
    pendingChoice: null,
    drawQueue: [],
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
  const id = `${prefix}_${state.nextIdCounter++}`;
  return id;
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
  if (state.logs.length > 80) {
    state.logs.splice(0, state.logs.length - 80);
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

export function getNextAlivePlayerId(
  state: ServerGameState,
  fromPlayerId: string
): string | null {
  const n = state.turnOrder.length;
  if (n === 0) return null;
  const startIdx = state.turnOrder.indexOf(fromPlayerId);
  if (startIdx === -1) return null;

  for (let step = 1; step <= n; step++) {
    const idx = (((startIdx + step * state.turnDirection) % n) + n) % n;
    const candidateId = state.turnOrder[idx];
    const candidate = getPlayer(state, candidateId);
    if (candidate && candidate.alive && candidate.id !== fromPlayerId) {
      return candidate.id;
    }
  }
  return null;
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
  if (state.players.length >= 6) {
    return { ok: false, error: 'ROOM IS FULL (MAX 6 PLAYERS)' };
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

export function updateDeckConfig(
  state: ServerGameState,
  deckConfig: DeckConfig
): EngineActionResult {
  if (state.phase !== 'LOBBY') {
    return { ok: false, error: 'CAN ONLY EDIT DECK IN LOBBY' };
  }
  const sanitized = {} as DeckConfig;
  for (const type of ALL_CARD_TYPES) {
    const raw = Number(deckConfig[type]);
    if (!Number.isInteger(raw) || raw < 0 || raw > 99) {
      return { ok: false, error: `INVALID COUNT FOR ${type}` };
    }
    sanitized[type] = raw;
  }
  state.deckConfig = sanitized;
  return { ok: true };
}

export function startGame(state: ServerGameState): EngineActionResult {
  if (state.phase !== 'LOBBY' && state.phase !== 'GAME_OVER') {
    return { ok: false, error: 'GAME ALREADY RUNNING' };
  }
  if (state.players.length < 2) {
    return { ok: false, error: 'NEED AT LEAST 2 PLAYERS TO START' };
  }
  const validation = validateDeckConfig(state.deckConfig, state.players.length);
  if (!validation.valid) {
    return { ok: false, error: validation.errors[0] };
  }

  // Build deck separated into non-bombs and bombs
  const nonBombs: CardInstance[] = [];
  const bombs: CardInstance[] = [];

  for (const type of ALL_CARD_TYPES) {
    const count = state.deckConfig[type];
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

  // Reset player states and deal 5 non-Bomb cards each
  for (const player of state.players) {
    player.alive = true;
    player.skipDraw = false;
    player.blocked = false;
    player.hand = [];
    for (let i = 0; i < 5; i++) {
      const dealt = nonBombs.shift();
      if (dealt) player.hand.push(dealt);
    }
  }

  // Shuffle Bombs into remaining draw pile
  state.drawPile = shuffleArray([...nonBombs, ...bombs], state.rng);
  state.discardPile = [];
  state.actionStack = [];
  state.reactionDeadline = null;
  state.reactionEligiblePlayerIds = [];
  state.reactionAcceptedIds = [];
  state.pendingChoice = null;
  state.drawQueue = [];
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

  const first = getPlayer(state, state.turnOrder[0]);
  addLog(
    state,
    `MATCH STARTED! ${first?.name ?? 'PLAYER'} TAKES THE FIRST TURN.`,
    'system'
  );
  state.callbacks.onBanner?.('MATCH STARTED - WATCH FOR BOMBS', 'system');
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

function checkWinCondition(state: ServerGameState): boolean {
  const alive = getAlivePlayers(state);
  if (alive.length <= 1) {
    state.winnerId = alive[0]?.id ?? null;
    state.phase = 'GAME_OVER';
    state.actionStack = [];
    state.reactionDeadline = null;
    state.reactionEligiblePlayerIds = [];
    state.reactionAcceptedIds = [];
    state.pendingChoice = null;
    state.drawQueue = [];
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
  eligibleIds: string[]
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
  state.phase = 'REACTION_PHASE';
  state.reactionEligiblePlayerIds = uniqueAlive;
  state.reactionAcceptedIds = [];
  state.reactionDeadline = Date.now() + REACTION_TIMEOUT_MS;
}

function getOtherAliveIds(state: ServerGameState, excludeId: string): string[] {
  return getAlivePlayers(state)
    .filter((p) => p.id !== excludeId)
    .map((p) => p.id);
}

function pushToStackAndOpenReaction(
  state: ServerGameState,
  entry: ActionStackEntry
): void {
  state.actionStack.push(entry);
  if (entry.card.type === 'BOMB') {
    openReactionWindow(state, entry.targetId ? [entry.targetId] : []);
  } else if (entry.isGlobal) {
    openReactionWindow(state, getOtherAliveIds(state, entry.actorId));
  } else if (entry.targetId) {
    openReactionWindow(state, [entry.targetId]);
  } else {
    openReactionWindow(state, getOtherAliveIds(state, entry.actorId));
  }
}

export function playCard(
  state: ServerGameState,
  playerId: string,
  cardId: string,
  targetId?: string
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

  // Blocked players can only play DISABLE to clear their own status
  if (player.blocked) {
    if (card.type !== 'DISABLE') {
      return {
        ok: false,
        error: 'YOU ARE BLOCKED THIS TURN (PLAY DISABLE TO CLEAR)',
      };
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
      `${player.name} PLAYED DISABLE TO CLEAR SELF STATUS EFFECTS`,
      'defense'
    );
    return { ok: true };
  }

  if (card.type === 'DEFUSE' || card.type === 'MIRROR') {
    return { ok: false, error: `${card.type} CAN ONLY BE PLAYED AS A REACTION` };
  }

  if (card.type === 'JUNKYARD' && state.discardPile.length === 0) {
    return { ok: false, error: 'DISCARD PILE IS EMPTY' };
  }

  const otherAlive = getOtherAliveIds(state, playerId);
  if (
    (card.type === 'DONATION' || card.type === 'REVEAL') &&
    otherAlive.length === 0
  ) {
    return { ok: false, error: 'NO VALID TARGETS' };
  }

  // Remove card from hand
  player.hand.splice(cardIdx, 1);

  // Target-selectable aggressive cards: DONATION & REVEAL
  if (card.type === 'DONATION' || card.type === 'REVEAL') {
    if (targetId) {
      if (!otherAlive.includes(targetId)) {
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
    // Enter PENDING_CHOICE to pick target
    state.phase = 'PENDING_CHOICE';
    state.pendingChoice = {
      type: card.type === 'DONATION' ? 'DONATION_PICK_TARGET' : 'REVEAL_PICK_TARGET',
      actorId: playerId,
      validTargetIds: otherAlive,
      sourceCard: card,
    };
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
    if (card.type === 'BOMB') {
      state.callbacks.onBanner?.(
        `BOMB THROWN AT ${targetPlayer?.name}!`,
        'danger'
      );
    }
    pushToStackAndOpenReaction(state, {
      id: nextUid(state, 'stk'),
      card,
      actorId: playerId,
      targetId: nextTargetId,
      source: 'PLAY',
      isGlobal: false,
    });
    return { ok: true };
  }

  // Global cards: UNIVERSAL_DRAW, RESET
  if (card.type === 'UNIVERSAL_DRAW' || card.type === 'RESET') {
    addLog(
      state,
      `${player.name} TRIGGERED GLOBAL ${CARD_METADATA[card.type].label}!`,
      'danger'
    );
    state.callbacks.onBanner?.(
      `GLOBAL ${CARD_METADATA[card.type].label} TRIGGERED!`,
      'action'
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

  // Non-targeted utility & draw cards: SHUFFLE, REVERSE, SEARCH, JUNKYARD, DRAW..ULTRA_DRAW
  addLog(
    state,
    `${player.name} PLAYED ${CARD_METADATA[card.type].label}`,
    'action'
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
      // Store top Bomb safely into defuser's hand; earlier stack cards go to discard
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
      state.actionStack.push({
        id: nextUid(state, 'stk'),
        card,
        actorId: playerId,
        targetId: counterTargetId,
        source: 'PLAY',
        isGlobal: false,
      });
      openReactionWindow(state, [counterTargetId]);
      return { ok: true };
    }
    return {
      ok: false,
      error: 'ONLY DEFUSE, MIRROR (INCOMING), OR BOMB CAN COUNTER A BOMB',
    };
  }

  // Case 2: Top of stack is MIRROR
  if (top.card.type === 'MIRROR') {
    // If underlying card is a BOMB, deflected target can DEFUSE or counter-BOMB directly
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

  // Case 4: Global cards (RESET, UNIVERSAL_DRAW)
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

  // Case 5: Targeted aggressive cards (SKIP, BLOCK, GRAB, DONATION, REVEAL)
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

  // Case 6: Non-targeted utility/draw cards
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

  // Push all DISABLE cards to discardPile
  for (const entry of stack) {
    if (entry.card.type === 'DISABLE') {
      state.discardPile.push(entry.card);
    }
  }

  // Find if any BOMB is on the stack
  let lastBombIdx = -1;
  for (let i = stack.length - 1; i >= 0; i--) {
    if (!stack[i].cancelled && stack[i].card.type === 'BOMB') {
      lastBombIdx = i;
      break;
    }
  }

  if (lastBombIdx !== -1) {
    // Count uncancelled MIRRORs above the last BOMB
    let mirrorCount = 0;
    for (let i = lastBombIdx + 1; i < stack.length; i++) {
      if (!stack[i].cancelled && stack[i].card.type === 'MIRROR') {
        mirrorCount++;
      }
    }
    const lastBomb = stack[lastBombIdx];
    const victimId =
      mirrorCount % 2 === 1 ? lastBomb.actorId : lastBomb.targetId;

    // Discard all non-DISABLE stack cards
    for (const entry of stack) {
      if (entry.card.type !== 'DISABLE') {
        state.discardPile.push(entry.card);
      }
    }

    const victim = getPlayer(state, victimId);
    if (victim && victim.alive) {
      victim.alive = false;
      victim.blocked = false;
      victim.skipDraw = false;
      // Remove victim's remaining queued draws
      state.drawQueue = state.drawQueue.filter((id) => id !== victim.id);
      addLog(state, `${victim.name} WAS ELIMINATED BY A BOMB!`, 'danger');
      state.callbacks.onBanner?.(`${victim.name} ELIMINATED!`, 'danger');
      if (checkWinCondition(state)) {
        return;
      }
      // If the active player died, advance turn after any remaining drawQueue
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

  executeCardEffect(state, base.card, effectiveActorId, effectiveTargetId);
}

function executeCardEffect(
  state: ServerGameState,
  card: CardInstance,
  actorId: string,
  targetId: string | null
): void {
  const actor = getPlayer(state, actorId);
  const target = getPlayer(state, targetId);

  switch (card.type) {
    case 'SKIP': {
      state.discardPile.push(card);
      if (target && target.alive) {
        target.skipDraw = true;
        addLog(state, `${target.name} IS MARKED SKIP DRAW`, 'action');
      }
      afterStackResolved(state);
      return;
    }

    case 'BLOCK': {
      state.discardPile.push(card);
      if (target && target.alive) {
        target.blocked = true;
        addLog(state, `${target.name} IS BLOCKED FOR THEIR NEXT TURN`, 'action');
      }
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
      state.phase = 'PENDING_CHOICE';
      state.pendingChoice = {
        type: 'GRAB_CARD',
        actorId,
        targetId: target.id,
        sourceCard: card,
      };
      return;
    }

    case 'DONATION': {
      if (!target || !target.alive || target.hand.length === 0) {
        state.discardPile.push(card);
        addLog(state, 'DONATION SKIPPED: TARGET HAS NO CARDS', 'info');
        afterStackResolved(state);
        return;
      }
      state.phase = 'PENDING_CHOICE';
      state.pendingChoice = {
        type: 'DONATION_GIVE_CARD',
        actorId: target.id,
        donorId: target.id,
        receiverId: actorId,
        sourceCard: card,
      };
      return;
    }

    case 'REVEAL': {
      state.discardPile.push(card);
      if (actor && target && target.alive) {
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
      afterStackResolved(state);
      return;
    }

    case 'SHUFFLE': {
      state.discardPile.push(card);
      shuffleArray(state.drawPile, state.rng);
      addLog(state, `${actor?.name} SHUFFLED THE DRAW PILE`, 'info');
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
      const topCards = state.drawPile.slice(0, Math.min(5, state.drawPile.length));
      state.phase = 'PENDING_CHOICE';
      state.pendingChoice = {
        type: 'SEARCH_PICK',
        actorId,
        cards: topCards,
        sourceCard: card,
      };
      return;
    }

    case 'JUNKYARD': {
      if (state.discardPile.length === 0) {
        state.discardPile.push(card);
        addLog(state, 'JUNKYARD FAILED: DISCARD PILE EMPTY', 'info');
        afterStackResolved(state);
        return;
      }
      const bottomCards = state.discardPile.slice(
        0,
        Math.min(5, state.discardPile.length)
      );
      state.phase = 'PENDING_CHOICE';
      state.pendingChoice = {
        type: 'JUNKYARD_PICK',
        actorId,
        cards: bottomCards,
        sourceCard: card,
      };
      return;
    }

    case 'DRAW': {
      state.discardPile.push(card);
      state.drawQueue.push(actorId);
      processDrawQueue(state);
      return;
    }

    case 'DOUBLE_DRAW': {
      state.discardPile.push(card);
      state.drawQueue.push(actorId, actorId);
      processDrawQueue(state);
      return;
    }

    case 'TRIPLE_DRAW': {
      state.discardPile.push(card);
      state.drawQueue.push(actorId, actorId, actorId);
      processDrawQueue(state);
      return;
    }

    case 'ULTRA_DRAW': {
      state.discardPile.push(card);
      state.drawQueue.push(actorId, actorId, actorId, actorId);
      processDrawQueue(state);
      return;
    }

    case 'UNIVERSAL_DRAW': {
      state.discardPile.push(card);
      // 2 draws for caster, then 1 draw for each other alive player in turnDirection
      state.drawQueue.push(actorId, actorId);
      const n = state.turnOrder.length;
      const startIdx = state.turnOrder.indexOf(actorId);
      for (let step = 1; step < n; step++) {
        const idx = (((startIdx + step * state.turnDirection) % n) + n) % n;
        const pid = state.turnOrder[idx];
        const p = getPlayer(state, pid);
        if (p && p.alive && p.id !== actorId) {
          state.drawQueue.push(p.id);
        }
      }
      addLog(state, 'UNIVERSAL DRAW WAVE INITIATED!', 'danger');
      processDrawQueue(state);
      return;
    }

    case 'RESET': {
      // Return all alive players' hands + entire discardPile + RESET card back into drawPile
      const pool: CardInstance[] = [
        ...state.drawPile,
        ...state.discardPile,
        card,
      ];
      state.discardPile = [];
      state.revealedHands = {};

      const alive = getAlivePlayers(state);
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

    default: {
      state.discardPile.push(card);
      afterStackResolved(state);
      return;
    }
  }
}

export function submitChoice(
  state: ServerGameState,
  playerId: string,
  payload: { targetId?: string; cardId?: string; cardIndex?: number }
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
      const [stolen] = target.hand.splice(idx, 1);
      actor.hand.push(stolen);
      state.discardPile.push(choice.sourceCard);
      state.pendingChoice = null;
      addLog(
        state,
        `${actor.name} GRABBED A HIDDEN CARD FROM ${target.name}`,
        'action'
      );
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
      state.discardPile.push(choice.sourceCard);
      state.pendingChoice = null;
      addLog(
        state,
        `${donor.name} DONATED A CARD TO ${receiver.name}`,
        'action'
      );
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
      // Remaining top cards stay at top of drawPile in their EXACT original order!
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

  if (player.skipDraw) {
    player.skipDraw = false;
    addLog(state, `${player.name} SKIPPED THEIR END-OF-TURN DRAW`, 'info');
    advanceTurn(state);
    return { ok: true };
  }

  state.drawQueue.push(player.id);
  processDrawQueue(state);
  return { ok: true };
}

export function processDrawQueue(state: ServerGameState): void {
  while (state.drawQueue.length > 0) {
    const nextPlayerId = state.drawQueue.shift()!;
    const player = getPlayer(state, nextPlayerId);
    if (!player || !player.alive) {
      state.drawQueue = state.drawQueue.filter((id) => id !== nextPlayerId);
      continue;
    }

    const available = ensureDrawPileAvailable(state);
    if (!available) {
      // No cards left anywhere — skip this draw cleanly without crashing
      continue;
    }

    const drawn = state.drawPile.shift()!;
    if (drawn.type === 'BOMB') {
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
      return; // Pause queue until Bomb resolves!
    }

    player.hand.push(drawn);
    addLog(state, `${player.name} DREW A CARD`, 'info');
  }

  if (state.phase === 'GAME_OVER') return;

  if (state.pendingEndTurn) {
    advanceTurn(state);
  } else {
    state.phase = 'ACTION_PHASE';
  }
}

function afterStackResolved(state: ServerGameState): void {
  if (state.phase === 'GAME_OVER') return;
  if (state.drawQueue.length > 0) {
    processDrawQueue(state);
    return;
  }
  if (state.pendingEndTurn) {
    advanceTurn(state);
    return;
  }
  state.phase = 'ACTION_PHASE';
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
      state.phase = 'ACTION_PHASE';
      addLog(state, `--- ${candidate.name}'S TURN ---`, 'system');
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

  const players: PlayerPublicView[] = state.players.map((p) => {
    const view: PlayerPublicView = {
      id: p.id,
      name: p.name,
      isBot: p.isBot,
      isHost: p.isHost,
      alive: p.alive,
      connected: p.connected,
      handCount: p.hand.length,
      skipDraw: p.skipDraw,
      blocked: p.blocked,
    };
    if (p.id !== playerId && myRevealedTargets.has(p.id)) {
      view.revealedHand = p.hand.map((c) => ({ ...c }));
    }
    return view;
  });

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
    }
  }

  return {
    roomCode: state.roomCode,
    phase: state.phase,
    players,
    turnOrder: [...state.turnOrder],
    currentTurnIndex: state.currentTurnIndex,
    activePlayerId: getActivePlayerId(state),
    turnDirection: state.turnDirection,
    deckConfig: { ...state.deckConfig },
    deckCount: state.drawPile.length,
    discardCount: state.discardPile.length,
    discardTop:
      state.discardPile.length > 0
        ? { ...state.discardPile[state.discardPile.length - 1] }
        : null,
    myHand: me ? me.hand.map((c) => ({ ...c })) : [],
    myId: playerId,
    actionStack: state.actionStack.map((e) => ({
      ...e,
      card: { ...e.card },
    })),
    reactionDeadline: state.reactionDeadline,
    reactionEligiblePlayerIds: [...state.reactionEligiblePlayerIds],
    reactionAcceptedIds: [...state.reactionAcceptedIds],
    pendingChoice: sanitizedChoice,
    drawQueueCount: state.drawQueue.length,
    winnerId: state.winnerId,
    logs: state.logs.map((l) => ({ ...l })),
  };
}
