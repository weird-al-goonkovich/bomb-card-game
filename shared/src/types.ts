import type { PowerUpEdition, PowerUpId, PowerUpInstance } from './powerups.js';

export type { PowerUpEdition, PowerUpInstance };

export const CORE_CARD_TYPES = [
  'BOMB',
  'TIME_BOMB',
  'DEFUSE',
  'MIRROR',
  'DISABLE',
  'SKIP',
  'BLOCK',
  'GRAB',
  'DONATION',
  'BURN',
  'REVEAL',
  'SHUFFLE',
  'REVERSE',
  'SEARCH',
  'JUNKYARD',
  'SALVAGE',
  'DRAW',
  'DOUBLE_DRAW',
  'TRIPLE_DRAW',
  'ULTRA_DRAW',
  'UNIVERSAL_DRAW',
  'RESET',
] as const;

export const BOOSTER_CARD_TYPES = [
  'POWER_UP',
  'MEGA_PACK',
  'SUPPLY_DROP',
  'POWER_SIPHON',
] as const;

export const ALL_CARD_TYPES = [
  ...CORE_CARD_TYPES,
  ...BOOSTER_CARD_TYPES,
] as const;

export type CardType = (typeof ALL_CARD_TYPES)[number];
export type BoosterCardType = (typeof BOOSTER_CARD_TYPES)[number];

export type CardGroup =
  | 'HAZARD'
  | 'DEFENSE'
  | 'AGGRESSIVE'
  | 'DRAW_RISK'
  | 'CONTROL'
  | 'CHAOS'
  | 'BOOSTER';

export type GameMode = 'CLASSIC' | 'CHAOS';
export type EditionRate = 'OFF' | 'STANDARD' | 'HIGH' | 'ALL';

export interface RoomSettings {
  gameMode: GameMode;
  maxPlayers: number; // 2..8, default 8
  reactionTimerSec: number; // 3..30, default 8
  turnTimerSec: number; // 0 (off) or 15..60, default 30
  editionRate: EditionRate; // Chaos mode edition roll rate, default 'STANDARD'
}

export interface AttachedTimeBomb {
  ticksRemaining: number;
  sourcePlayerId: string;
  card: CardInstance;
  chronoSkipCount?: number;
}

export interface CardCounterInfo {
  bombs: number;
  timeBombs: number;
  defuses: number;
}

export interface CardMetadata {
  type: CardType;
  label: string;
  shortLabel: string;
  group: CardGroup;
  color: string;
  defaultCount: number;
  description: string;
  counterRules: string;
  canPlayInActionPhase: boolean;
  canPlayInReactionPhase: boolean;
  isGlobal: boolean;
  isTargetedAggressive: boolean;
  isBoosterOnly?: boolean;
}

export interface CardInstance {
  id: string;
  type: CardType;
}

export type DeckConfig = Record<CardType, number>;

export type GamePhase =
  | 'LOBBY'
  | 'ACTION_PHASE'
  | 'REACTION_PHASE'
  | 'PENDING_CHOICE'
  | 'DRAW_PHASE'
  | 'GAME_OVER';

export interface ActionStackEntry {
  id: string;
  card: CardInstance;
  actorId: string;
  targetId: string | null;
  source: 'PLAY' | 'DRAW_BOMB';
  isGlobal: boolean;
  cancelled?: boolean;
  siphonPowerUpId?: PowerUpId;
}

export type SanitizedPendingChoice =
  | {
      type: 'GRAB_CARD';
      actorId: string;
      targetId: string;
      targetHandCount: number;
      remainingPicks: number;
      bombIndices?: number[]; // Private to actorId when holding MAGNETIC_GLOVES
    }
  | {
      type: 'DONATION_PICK_TARGET';
      actorId: string;
      validTargetIds: string[];
    }
  | {
      type: 'DONATION_GIVE_CARD';
      actorId: string;
      donorId: string;
      receiverId: string;
      remainingPicks: number;
    }
  | {
      type: 'REVEAL_PICK_TARGET';
      actorId: string;
      validTargetIds: string[];
    }
  | {
      type: 'SEARCH_PICK';
      actorId: string;
      cards?: CardInstance[];
      cardCount: number;
    }
  | {
      type: 'JUNKYARD_PICK';
      actorId: string;
      cards?: CardInstance[];
      cardCount: number;
    }
  | {
      type: 'SALVAGE_PICK';
      actorId: string;
      cards?: CardInstance[];
      cardCount: number;
    }
  | {
      type: 'POWER_UP_PICK';
      actorId: string;
      packType: 'POWER_UP' | 'MEGA_PACK' | 'SUPPLY_DROP' | 'CHAOS_CORE';
      options?: PowerUpInstance[];
      optionCount: number;
      needsReplace: boolean;
      maxSlots: number;
    }
  | {
      type: 'POWER_SIPHON_PICK';
      actorId: string;
      targets: Array<{ playerId: string; powerUps: PowerUpInstance[] }>;
      isMirroredResolution?: boolean;
    }
  | {
      type: 'POWER_SIPHON_REPLACE';
      actorId: string;
      stolenPowerUp: PowerUpInstance;
      fromPlayerId: string;
    }
  | {
      type: 'EXILE_EXCESS_POWERUP';
      actorId: string;
      maxSlots: number;
      excessCount: number;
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
      requiredCount: number;
    }
  | {
      type: 'SLEIGHT_SWAP_PICK';
      actorId: string;
      discardTop: CardInstance;
    };

export interface PlayerPublicView {
  id: string;
  name: string;
  isBot: boolean;
  isHost: boolean;
  alive: boolean;
  connected: boolean;
  handCount: number | null;
  skipDraw: boolean;
  blocked: boolean;
  smokeScreened?: boolean;
  minimalistShield?: boolean;
  fortifyCharges?: number;
  attachedTimeBomb: { ticksRemaining: number; sourcePlayerId: string } | null;
  powerUps: PowerUpInstance[];
  maxPowerUpSlots: number;
  bypassRemaining?: number;
  overclockPlaysRemaining?: number;
  wireCutterAvailable?: boolean;
  sleightAvailable?: boolean;
  revealedHand?: CardInstance[];
}

export interface CombatLogEntry {
  id: string;
  timestamp: number;
  text: string;
  tone: 'info' | 'danger' | 'defense' | 'action' | 'system' | 'booster';
}

export interface SanitizedGameState {
  roomCode: string;
  phase: GamePhase;
  settings: RoomSettings;
  players: PlayerPublicView[];
  turnOrder: string[];
  currentTurnIndex: number;
  activePlayerId: string | null;
  turnDirection: 1 | -1;
  deckConfig: DeckConfig;
  deckCount: number;
  discardCount: number;
  discardTop: CardInstance | null;
  discardHistory: CardInstance[];
  powerUpPileCount: number;
  exiledPowerUps: PowerUpInstance[];
  bombRadarAlert: boolean;
  cardCounterInfo?: CardCounterInfo;
  myHand: CardInstance[];
  myId: string;
  actionStack: ActionStackEntry[];
  reactionDeadline: number | null;
  reactionDurationMs: number;
  turnDeadline: number | null;
  reactionEligiblePlayerIds: string[];
  reactionAcceptedIds: string[];
  pendingChoice: SanitizedPendingChoice | null;
  drawQueueCount: number;
  packQueueCount: number;
  winnerId: string | null;
  logs: CombatLogEntry[];
}

export interface DeckValidationResult {
  valid: boolean;
  errors: string[];
  totalCards: number;
  nonBombCards: number;
  requiredNonBombCards: number;
}

export interface RoomActionAck {
  ok: boolean;
  error?: string;
  roomCode?: string;
  playerId?: string;
  playerToken?: string;
}

export interface ChoiceSubmissionPayload {
  targetId?: string;
  sourcePlayerId?: string;
  cardId?: string;
  cardIds?: string[];
  cardIndex?: number;
  powerUpId?: PowerUpId;
  replacePowerUpId?: PowerUpId;
  skipPack?: boolean;
}

export interface ClientToServerEvents {
  'room:create': (
    payload: { playerName: string; playerToken?: string },
    ack: (res: RoomActionAck) => void
  ) => void;
  'room:join': (
    payload: { roomCode: string; playerName: string; playerToken?: string },
    ack: (res: RoomActionAck) => void
  ) => void;
  'room:rejoin': (
    payload: { roomCode: string; playerToken: string },
    ack: (res: RoomActionAck) => void
  ) => void;
  'room:leave': () => void;
  'room:addBot': (ack?: (res: RoomActionAck) => void) => void;
  'room:removeBot': (
    payload: { botId: string },
    ack?: (res: RoomActionAck) => void
  ) => void;
  'room:updateSettings': (
    payload: { settings: Partial<RoomSettings> },
    ack?: (res: RoomActionAck) => void
  ) => void;
  'room:updateDeck': (
    payload: { deckConfig: DeckConfig },
    ack?: (res: RoomActionAck) => void
  ) => void;
  'room:applyPreset': (
    payload: { preset: 'STANDARD' | 'CHAOS' | 'QUICK_80' | 'RESET' },
    ack?: (res: RoomActionAck) => void
  ) => void;
  'room:autoScaleDeck': (ack?: (res: RoomActionAck) => void) => void;
  'game:start': (ack?: (res: RoomActionAck) => void) => void;
  'game:playCard': (
    payload: { cardId: string; targetId?: string; siphonPowerUpId?: PowerUpId },
    ack?: (res: RoomActionAck) => void
  ) => void;
  'game:react': (
    payload: { cardId: string },
    ack?: (res: RoomActionAck) => void
  ) => void;
  'game:counterTimeBomb': (
    payload: { cardId: string },
    ack?: (res: RoomActionAck) => void
  ) => void;
  'powerup:activate': (
    payload: { powerUpId: PowerUpId },
    ack?: (res: RoomActionAck) => void
  ) => void;
  'game:acceptReaction': (ack?: (res: RoomActionAck) => void) => void;
  'game:submitChoice': (
    payload: ChoiceSubmissionPayload,
    ack?: (res: RoomActionAck) => void
  ) => void;
  'game:reorderPowerUps': (
    payload: { fromIndex: number; toIndex: number },
    ack?: (res: RoomActionAck) => void
  ) => void;
  'game:endTurn': (ack?: (res: RoomActionAck) => void) => void;
  'game:restart': (ack?: (res: RoomActionAck) => void) => void;
}

export interface ServerToClientEvents {
  'state:update': (state: SanitizedGameState) => void;
  'deck:reshuffled': (payload: { count: number; message: string }) => void;
  'powerup:triggered': (payload: {
    playerId: string;
    powerUpId: PowerUpId;
    label: string;
    exiled?: boolean;
    edition?: PowerUpEdition;
  }) => void;
  'banner:notify': (payload: {
    message: string;
    tone: 'info' | 'danger' | 'defense' | 'action' | 'system' | 'booster';
  }) => void;
  'error:toast': (payload: { message: string }) => void;
}
