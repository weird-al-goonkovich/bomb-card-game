export const ALL_CARD_TYPES = [
  'BOMB',
  'DEFUSE',
  'MIRROR',
  'DISABLE',
  'SKIP',
  'BLOCK',
  'GRAB',
  'DONATION',
  'REVEAL',
  'SHUFFLE',
  'REVERSE',
  'SEARCH',
  'JUNKYARD',
  'DRAW',
  'DOUBLE_DRAW',
  'TRIPLE_DRAW',
  'ULTRA_DRAW',
  'UNIVERSAL_DRAW',
  'RESET',
] as const;

export type CardType = (typeof ALL_CARD_TYPES)[number];

export type CardGroup =
  | 'HAZARD'
  | 'DEFENSE'
  | 'AGGRESSIVE'
  | 'DRAW_RISK'
  | 'CONTROL'
  | 'CHAOS';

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
}

export type SanitizedPendingChoice =
  | {
      type: 'GRAB_CARD';
      actorId: string;
      targetId: string;
      targetHandCount: number;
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
    };

export interface PlayerPublicView {
  id: string;
  name: string;
  isBot: boolean;
  isHost: boolean;
  alive: boolean;
  connected: boolean;
  handCount: number;
  skipDraw: boolean;
  blocked: boolean;
  revealedHand?: CardInstance[];
}

export interface CombatLogEntry {
  id: string;
  timestamp: number;
  text: string;
  tone: 'info' | 'danger' | 'defense' | 'action' | 'system';
}

export interface SanitizedGameState {
  roomCode: string;
  phase: GamePhase;
  players: PlayerPublicView[];
  turnOrder: string[];
  currentTurnIndex: number;
  activePlayerId: string | null;
  turnDirection: 1 | -1;
  deckConfig: DeckConfig;
  deckCount: number;
  discardCount: number;
  discardTop: CardInstance | null;
  myHand: CardInstance[];
  myId: string;
  actionStack: ActionStackEntry[];
  reactionDeadline: number | null;
  reactionEligiblePlayerIds: string[];
  reactionAcceptedIds: string[];
  pendingChoice: SanitizedPendingChoice | null;
  drawQueueCount: number;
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
  'room:removeBot': (payload: { botId: string }, ack?: (res: RoomActionAck) => void) => void;
  'room:updateDeck': (
    payload: { deckConfig: DeckConfig },
    ack?: (res: RoomActionAck) => void
  ) => void;
  'room:applyPreset': (
    payload: { preset: 'STANDARD' | 'CHAOS' | 'RESET' },
    ack?: (res: RoomActionAck) => void
  ) => void;
  'game:start': (ack?: (res: RoomActionAck) => void) => void;
  'game:playCard': (
    payload: { cardId: string; targetId?: string },
    ack?: (res: RoomActionAck) => void
  ) => void;
  'game:react': (
    payload: { cardId: string },
    ack?: (res: RoomActionAck) => void
  ) => void;
  'game:acceptReaction': (ack?: (res: RoomActionAck) => void) => void;
  'game:submitChoice': (
    payload: { targetId?: string; cardId?: string; cardIndex?: number },
    ack?: (res: RoomActionAck) => void
  ) => void;
  'game:endTurn': (ack?: (res: RoomActionAck) => void) => void;
  'game:restart': (ack?: (res: RoomActionAck) => void) => void;
}

export interface ServerToClientEvents {
  'state:update': (state: SanitizedGameState) => void;
  'deck:reshuffled': (payload: { count: number; message: string }) => void;
  'banner:notify': (payload: { message: string; tone: 'info' | 'danger' | 'defense' | 'action' | 'system' }) => void;
  'error:toast': (payload: { message: string }) => void;
}
