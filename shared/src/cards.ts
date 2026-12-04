import {
  ALL_CARD_TYPES,
  BOOSTER_CARD_TYPES,
  type ActionStackEntry,
  type CardGroup,
  type CardMetadata,
  type CardType,
  type DeckConfig,
  type DeckValidationResult,
  type GameMode,
  type RoomSettings,
} from './types.js';

export const GROUP_COLORS: Record<CardGroup, string> = {
  HAZARD: '#FF2A55',
  DEFENSE: '#00F0FF',
  AGGRESSIVE: '#FF9900',
  DRAW_RISK: '#39FF14',
  CONTROL: '#D946EF',
  CHAOS: '#F8FAFC',
  BOOSTER: '#FFD700',
};

export const GROUP_LABELS: Record<CardGroup, string> = {
  HAZARD: 'WEAPON',
  DEFENSE: 'DEFENSE & REACTION',
  AGGRESSIVE: 'AGGRESSIVE',
  DRAW_RISK: 'DRAW SUPPLY',
  CONTROL: 'CONTROL & INTEL',
  CHAOS: 'GLOBAL CHAOS',
  BOOSTER: 'CHAOS BOOSTERS',
};

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  gameMode: 'CHAOS',
  maxPlayers: 8,
  reactionTimerSec: 8,
  turnTimerSec: 30,
  editionRate: 'STANDARD',
};

export function isBoosterCardType(type: CardType): boolean {
  return (BOOSTER_CARD_TYPES as readonly string[]).includes(type);
}

/**
 * Walks down the actionStack past all MIRROR and DISABLE entries
 * to find the true underlying threat/attack card.
 */
export function getRootThreat(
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

export const CARD_METADATA: Record<CardType, CardMetadata> = {
  BOMB: {
    type: 'BOMB',
    label: 'BOMB',
    shortLabel: 'BOMB',
    group: 'HAZARD',
    color: GROUP_COLORS.HAZARD,
    defaultCount: 6,
    description:
      'Safe to draw into your hand as a weapon! Play in ACTION PHASE to threaten the next alive player, counter an incoming or Mirrored BOMB, or destroy an attached TIME BOMB.',
    counterRules:
      'Counterable by DEFUSE, MIRROR, or another BOMB. Cannot be DISABLED.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: true,
    isGlobal: false,
    isTargetedAggressive: true,
  },
  TIME_BOMB: {
    type: 'TIME_BOMB',
    label: 'TIME BOMB',
    shortLabel: 'T-BOMB',
    group: 'HAZARD',
    color: '#FF5500',
    defaultCount: 7,
    description:
      'Safe to draw! Attaches a 3-turn ticking Time Bomb to the next alive player (detonates at 0). Second attach ticks -1 immediately. Counterable in REACTION PHASE (including MIRROR) or in ACTION PHASE once attached (even while BLOCKED).',
    counterRules:
      'Incoming: counterable by DEFUSE, MIRROR, BOMB, or TIME BOMB. Attached: clearable in ACTION PHASE by DEFUSE, BOMB, or TIME BOMB. Cannot be DISABLED.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: true,
    isGlobal: false,
    isTargetedAggressive: true,
  },
  DEFUSE: {
    type: 'DEFUSE',
    label: 'DEFUSE',
    shortLabel: 'DEFUSE',
    group: 'DEFENSE',
    color: GROUP_COLORS.DEFENSE,
    defaultCount: 18,
    description:
      'Neutralizes an incoming or Mirrored BOMB chain (discarding all stack cards), OR destroys an incoming or attached TIME BOMB on yourself (even while BLOCKED).',
    counterRules:
      'Playable in reaction to BOMB/TIME BOMB, or in ACTION PHASE to clear an attached TIME BOMB.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: true,
    isGlobal: false,
    isTargetedAggressive: false,
  },
  MIRROR: {
    type: 'MIRROR',
    label: 'MIRROR',
    shortLabel: 'MIRROR',
    group: 'DEFENSE',
    color: GROUP_COLORS.DEFENSE,
    defaultCount: 16,
    description:
      'Deflects an incoming targeted attack (BOMB, TIME BOMB, SKIP, BLOCK, GRAB, DONATION, BURN, REVEAL, POWER SIPHON, or MIRROR) back to the sender.',
    counterRules:
      'Counterable by MIRROR or DISABLE (or DEFUSE/BOMB/TIME BOMB when root threat is BOMB or TIME BOMB). Cannot remove an already-attached TIME BOMB or mirror global cards. Allowed while BLOCKED.',
    canPlayInActionPhase: false,
    canPlayInReactionPhase: true,
    isGlobal: false,
    isTargetedAggressive: false,
  },
  DISABLE: {
    type: 'DISABLE',
    label: 'DISABLE',
    shortLabel: 'DISABLE',
    group: 'DEFENSE',
    color: GROUP_COLORS.DEFENSE,
    defaultCount: 5,
    description:
      'Cancels the top non-BOMB, non-TIME BOMB card on the reaction stack (including BURN, SALVAGE, and globals), OR cleanses active SKIP/BLOCK on yourself.',
    counterRules:
      'Cannot disable BOMB or TIME BOMB. Counterable by DISABLE. Allowed while BLOCKED.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: true,
    isGlobal: false,
    isTargetedAggressive: false,
  },
  SKIP: {
    type: 'SKIP',
    label: 'SKIP',
    shortLabel: 'SKIP',
    group: 'AGGRESSIVE',
    color: GROUP_COLORS.AGGRESSIVE,
    defaultCount: 4,
    description:
      'Sets SKIP DRAW on the next alive player in turn direction, skipping their End-Turn draw (attached TIME BOMBs still tick down at turn end).',
    counterRules: 'Counterable by MIRROR or DISABLE.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: false,
    isTargetedAggressive: true,
  },
  BLOCK: {
    type: 'BLOCK',
    label: 'BLOCK',
    shortLabel: 'BLOCK',
    group: 'AGGRESSIVE',
    color: GROUP_COLORS.AGGRESSIVE,
    defaultCount: 4,
    description:
      'Prevents the next alive player from initiating proactive plays in ACTION PHASE. Never restricts reactions, DISABLE self-cleanse, or clearing an attached TIME BOMB.',
    counterRules: 'Counterable by MIRROR or DISABLE. Cleared by DISABLE on self.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: false,
    isTargetedAggressive: true,
  },
  GRAB: {
    type: 'GRAB',
    label: 'GRAB',
    shortLabel: 'GRAB',
    group: 'AGGRESSIVE',
    color: GROUP_COLORS.AGGRESSIVE,
    defaultCount: 4,
    description:
      'Blindly steal 1 hidden card from the next alive player in turn direction.',
    counterRules: 'Counterable by MIRROR or DISABLE.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: false,
    isTargetedAggressive: true,
  },
  DONATION: {
    type: 'DONATION',
    label: 'DONATION',
    shortLabel: 'DONATE',
    group: 'AGGRESSIVE',
    color: GROUP_COLORS.AGGRESSIVE,
    defaultCount: 4,
    description:
      'Pick any alive opponent; they must choose 1 card from their own hand to hand over to you.',
    counterRules: 'Counterable by MIRROR or DISABLE.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: false,
    isTargetedAggressive: true,
  },
  BURN: {
    type: 'BURN',
    label: 'BURN',
    shortLabel: 'BURN',
    group: 'AGGRESSIVE',
    color: GROUP_COLORS.AGGRESSIVE,
    defaultCount: 3,
    description:
      'Forces the next alive player in turn direction to discard 1 random card from their hand directly into the discard pile (respects KEVLAR POCKET).',
    counterRules: 'Counterable by MIRROR or DISABLE.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: false,
    isTargetedAggressive: true,
  },
  REVEAL: {
    type: 'REVEAL',
    label: 'REVEAL',
    shortLabel: 'REVEAL',
    group: 'CONTROL',
    color: GROUP_COLORS.CONTROL,
    defaultCount: 3,
    description:
      'Pick any alive opponent to privately inspect their entire hand until the end of your turn.',
    counterRules: 'Counterable by MIRROR or DISABLE.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: false,
    isTargetedAggressive: true,
  },
  SHUFFLE: {
    type: 'SHUFFLE',
    label: 'SHUFFLE',
    shortLabel: 'SHUFFLE',
    group: 'CONTROL',
    color: GROUP_COLORS.CONTROL,
    defaultCount: 4,
    description: 'Randomizes the entire draw pile using Fisher-Yates shuffle.',
    counterRules: 'Counterable by DISABLE.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: false,
    isTargetedAggressive: false,
  },
  REVERSE: {
    type: 'REVERSE',
    label: 'REVERSE',
    shortLabel: 'REVERSE',
    group: 'CONTROL',
    color: GROUP_COLORS.CONTROL,
    defaultCount: 4,
    description:
      'Immediately flips turn direction (clockwise <-> counter-clockwise), changing turn order and next-player targeting.',
    counterRules: 'Counterable by DISABLE.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: false,
    isTargetedAggressive: false,
  },
  SEARCH: {
    type: 'SEARCH',
    label: 'SEARCH',
    shortLabel: 'SEARCH',
    group: 'CONTROL',
    color: GROUP_COLORS.CONTROL,
    defaultCount: 3,
    description:
      'Privately inspect the top 5 cards of the draw pile and take 1 into your hand. Remaining cards stay on top in exact order.',
    counterRules: 'Counterable by DISABLE.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: false,
    isTargetedAggressive: false,
  },
  JUNKYARD: {
    type: 'JUNKYARD',
    label: 'JUNKYARD',
    shortLabel: 'JUNKYARD',
    group: 'CONTROL',
    color: GROUP_COLORS.CONTROL,
    defaultCount: 3,
    description:
      'Inspect the bottom 5 oldest cards of the discard pile and salvage 1 into your hand. Unplayable if discard pile is empty.',
    counterRules: 'Counterable by DISABLE.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: false,
    isTargetedAggressive: false,
  },
  SALVAGE: {
    type: 'SALVAGE',
    label: 'SALVAGE',
    shortLabel: 'SALVAGE',
    group: 'CONTROL',
    color: GROUP_COLORS.CONTROL,
    defaultCount: 3,
    description:
      'Privately inspect the top 3 most recently played cards in the discard pile and take 1 into your hand. Unplayable if discard pile is empty.',
    counterRules: 'Counterable by DISABLE.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: false,
    isTargetedAggressive: false,
  },
  DRAW: {
    type: 'DRAW',
    label: 'DRAW',
    shortLabel: 'DRAW +1',
    group: 'DRAW_RISK',
    color: GROUP_COLORS.DRAW_RISK,
    defaultCount: 5,
    description: 'Immediately draw 1 card directly into your hand.',
    counterRules: 'Counterable by DISABLE.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: false,
    isTargetedAggressive: false,
  },
  DOUBLE_DRAW: {
    type: 'DOUBLE_DRAW',
    label: 'DOUBLE DRAW',
    shortLabel: 'DRAW +2',
    group: 'DRAW_RISK',
    color: GROUP_COLORS.DRAW_RISK,
    defaultCount: 4,
    description:
      'Draw 2 cards directly into your hand (Bombs & Time Bombs drawn are safe weapons!).',
    counterRules: 'Counterable by DISABLE.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: false,
    isTargetedAggressive: false,
  },
  TRIPLE_DRAW: {
    type: 'TRIPLE_DRAW',
    label: 'TRIPLE DRAW',
    shortLabel: 'DRAW +3',
    group: 'DRAW_RISK',
    color: GROUP_COLORS.DRAW_RISK,
    defaultCount: 3,
    description:
      'Draw 3 cards directly into your hand (Bombs & Time Bombs drawn are safe weapons!).',
    counterRules: 'Counterable by DISABLE.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: false,
    isTargetedAggressive: false,
  },
  ULTRA_DRAW: {
    type: 'ULTRA_DRAW',
    label: 'ULTRA DRAW',
    shortLabel: 'DRAW +4',
    group: 'DRAW_RISK',
    color: GROUP_COLORS.DRAW_RISK,
    defaultCount: 2,
    description:
      'Draw 4 cards directly into your hand (Bombs & Time Bombs drawn are safe weapons!).',
    counterRules: 'Counterable by DISABLE.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: false,
    isTargetedAggressive: false,
  },
  UNIVERSAL_DRAW: {
    type: 'UNIVERSAL_DRAW',
    label: 'UNIVERSAL DRAW',
    shortLabel: 'ALL DRAW',
    group: 'DRAW_RISK',
    color: GROUP_COLORS.DRAW_RISK,
    defaultCount: 2,
    description:
      'Global supply wave: caster draws 2 cards, then every other alive player draws 1 card in turn order.',
    counterRules: 'Global: any alive player may DISABLE. Cannot be MIRRORED.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: true,
    isTargetedAggressive: false,
  },
  RESET: {
    type: 'RESET',
    label: 'RESET',
    shortLabel: 'RESET',
    group: 'CHAOS',
    color: GROUP_COLORS.CHAOS,
    defaultCount: 2,
    description:
      'Global wipe: returns all alive hands and the entire discard pile to the draw pile, shuffles, and deals 3 cards to each alive player (attached TIME BOMBs stay intact).',
    counterRules: 'Global: any alive player may DISABLE. Cannot be MIRRORED.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: true,
    isTargetedAggressive: false,
  },
  POWER_UP: {
    type: 'POWER_UP',
    label: 'POWER-UP PACK',
    shortLabel: 'BOOSTER',
    group: 'BOOSTER',
    color: GROUP_COLORS.BOOSTER,
    defaultCount: 10,
    description:
      'CHAOS: Opens a 3-card unique Power-Up Booster Pack. Equip 1 Power-Up (or skip). Unchosen options return to the Booster Pile.',
    counterRules: 'Counterable by DISABLE. Cannot be MIRRORED.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: false,
    isTargetedAggressive: false,
    isBoosterOnly: true,
  },
  MEGA_PACK: {
    type: 'MEGA_PACK',
    label: 'MEGA PACK',
    shortLabel: 'MEGA PK',
    group: 'BOOSTER',
    color: GROUP_COLORS.BOOSTER,
    defaultCount: 4,
    description:
      'CHAOS: Opens a 5-card Mega Booster Pack prioritizing at least 2 RARE Power-Ups. Equip 1 (or skip). Unchosen options shuffle back.',
    counterRules: 'Counterable by DISABLE. Cannot be MIRRORED.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: false,
    isTargetedAggressive: false,
    isBoosterOnly: true,
  },
  SUPPLY_DROP: {
    type: 'SUPPLY_DROP',
    label: 'SUPPLY DROP',
    shortLabel: 'SUPPLY',
    group: 'BOOSTER',
    color: GROUP_COLORS.BOOSTER,
    defaultCount: 3,
    description:
      'CHAOS GLOBAL: Sequentially deals a 3-card Power-Up Pack to every alive player starting with the caster in turn direction.',
    counterRules: 'Global: any alive player may DISABLE. Cannot be MIRRORED.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: true,
    isTargetedAggressive: false,
    isBoosterOnly: true,
  },
  POWER_SIPHON: {
    type: 'POWER_SIPHON',
    label: 'POWER SIPHON',
    shortLabel: 'SIPHON',
    group: 'BOOSTER',
    color: GROUP_COLORS.BOOSTER,
    defaultCount: 3,
    description:
      'CHAOS ATTACK: Choose an opponent holding a Power-Up and steal a specific Power-Up from their tray. Unplayable if no opponent has one.',
    counterRules: 'Counterable by MIRROR (steals from caster instead) or DISABLE.',
    canPlayInActionPhase: true,
    canPlayInReactionPhase: false,
    isGlobal: false,
    isTargetedAggressive: true,
    isBoosterOnly: true,
  },
};

export const OG_CLASSIC_DECK_200: DeckConfig = {
  BOMB: 20,
  TIME_BOMB: 8,
  DEFUSE: 20,
  MIRROR: 18,
  DISABLE: 14,
  SKIP: 10,
  BLOCK: 10,
  GRAB: 10,
  DONATION: 8,
  REVEAL: 6,
  BURN: 8,
  SHUFFLE: 8,
  REVERSE: 10,
  SEARCH: 8,
  JUNKYARD: 6,
  SALVAGE: 6,
  DRAW: 10,
  DOUBLE_DRAW: 7,
  TRIPLE_DRAW: 5,
  ULTRA_DRAW: 2,
  UNIVERSAL_DRAW: 3,
  RESET: 3,
  POWER_UP: 0,
  MEGA_PACK: 0,
  SUPPLY_DROP: 0,
  POWER_SIPHON: 0,
};

export const OG_CHAOS_DECK_200: DeckConfig = {
  BOMB: 18,
  TIME_BOMB: 7,
  DEFUSE: 18,
  MIRROR: 16,
  DISABLE: 12,
  SKIP: 8,
  BLOCK: 8,
  GRAB: 8,
  DONATION: 7,
  REVEAL: 5,
  BURN: 7,
  SHUFFLE: 7,
  REVERSE: 8,
  SEARCH: 7,
  JUNKYARD: 5,
  SALVAGE: 5,
  DRAW: 9,
  DOUBLE_DRAW: 6,
  TRIPLE_DRAW: 4,
  ULTRA_DRAW: 2,
  UNIVERSAL_DRAW: 3,
  RESET: 4,
  POWER_UP: 12,
  MEGA_PACK: 5,
  SUPPLY_DROP: 4,
  POWER_SIPHON: 5,
};

export const QUICK_CLASSIC_DECK_80: DeckConfig = {
  BOMB: 8,
  TIME_BOMB: 3,
  DEFUSE: 8,
  MIRROR: 7,
  DISABLE: 6,
  SKIP: 4,
  BLOCK: 4,
  GRAB: 4,
  DONATION: 3,
  REVEAL: 2,
  BURN: 3,
  SHUFFLE: 3,
  REVERSE: 4,
  SEARCH: 3,
  JUNKYARD: 2,
  SALVAGE: 2,
  DRAW: 4,
  DOUBLE_DRAW: 3,
  TRIPLE_DRAW: 2,
  ULTRA_DRAW: 1,
  UNIVERSAL_DRAW: 2,
  RESET: 2,
  POWER_UP: 0,
  MEGA_PACK: 0,
  SUPPLY_DROP: 0,
  POWER_SIPHON: 0,
}; // Exact total: 80

export const QUICK_CHAOS_DECK_80: DeckConfig = {
  BOMB: 7,
  TIME_BOMB: 3,
  DEFUSE: 7,
  MIRROR: 6,
  DISABLE: 5,
  SKIP: 3,
  BLOCK: 3,
  GRAB: 3,
  DONATION: 2,
  REVEAL: 2,
  BURN: 3,
  SHUFFLE: 2,
  REVERSE: 3,
  SEARCH: 3,
  JUNKYARD: 2,
  SALVAGE: 2,
  DRAW: 3,
  DOUBLE_DRAW: 3,
  TRIPLE_DRAW: 2,
  ULTRA_DRAW: 1,
  UNIVERSAL_DRAW: 1,
  RESET: 2,
  POWER_UP: 6,
  MEGA_PACK: 2,
  SUPPLY_DROP: 2,
  POWER_SIPHON: 2,
}; // Exact total: 80

export function createQuickDeckConfig(mode: GameMode = 'CHAOS'): DeckConfig {
  return mode === 'CLASSIC'
    ? { ...QUICK_CLASSIC_DECK_80 }
    : { ...QUICK_CHAOS_DECK_80 };
}

export function createDefaultDeckConfig(mode: GameMode = 'CHAOS'): DeckConfig {
  return mode === 'CLASSIC'
    ? { ...OG_CLASSIC_DECK_200 }
    : { ...OG_CHAOS_DECK_200 };
}

export function createChaosDeckConfig(mode: GameMode = 'CHAOS'): DeckConfig {
  return mode === 'CLASSIC'
    ? { ...OG_CLASSIC_DECK_200 }
    : { ...OG_CHAOS_DECK_200 };
}

export function autoScaleDeckConfig(
  playerCount: number,
  mode: GameMode
): DeckConfig {
  const p = Math.max(2, Math.min(8, playerCount));
  // OG 200-card deck comfortably handles 2-6 players; 7-8 players scales gently to ~240 (well under 300 cap)
  const scale = p <= 6 ? 1 : 1.2;
  const base = createDefaultDeckConfig(mode);
  const scaled = {} as DeckConfig;

  for (const type of ALL_CARD_TYPES) {
    if (mode === 'CLASSIC' && isBoosterCardType(type)) {
      scaled[type] = 0;
    } else {
      scaled[type] = Math.max(1, Math.round(base[type] * scale));
    }
  }
  scaled.BOMB = Math.max(scaled.BOMB, p + 2);
  scaled.DEFUSE = Math.max(scaled.DEFUSE, p + 2);
  return scaled;
}

export function validateDeckConfig(
  config: DeckConfig,
  playerCount: number,
  gameMode: GameMode = 'CHAOS'
): DeckValidationResult {
  const errors: string[] = [];
  let totalCards = 0;
  let nonBombCards = 0;

  for (const type of ALL_CARD_TYPES) {
    const val = config[type];
    if (typeof val !== 'number' || !Number.isInteger(val) || val < 0) {
      errors.push(`${type} count must be a non-negative integer`);
      continue;
    }
    if (gameMode === 'CLASSIC' && isBoosterCardType(type) && val > 0) {
      errors.push(`${type} must be 0 in CLASSIC mode`);
    }
    totalCards += val;
    if (type !== 'BOMB' && type !== 'TIME_BOMB') {
      nonBombCards += val;
    }
  }

  const effectivePlayers = Math.max(2, playerCount);
  const requiredTotalCards = effectivePlayers * 5 + 5;

  if ((config.BOMB ?? 0) < 1) {
    errors.push('Deck must contain at least 1 BOMB');
  }
  if (totalCards < requiredTotalCards) {
    errors.push(
      `Need at least ${requiredTotalCards} total cards for ${effectivePlayers} players (currently ${totalCards})`
    );
  }
  if (totalCards > 400) {
    errors.push(
      `Total deck size cannot exceed 400 cards (currently ${totalCards})`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    totalCards,
    nonBombCards,
    requiredNonBombCards: requiredTotalCards,
  };
}
