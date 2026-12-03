import {
  ALL_CARD_TYPES,
  BOOSTER_CARD_TYPES,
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
  HAZARD: 'HAZARD',
  DEFENSE: 'DEFENSE & REACTION',
  AGGRESSIVE: 'AGGRESSIVE',
  DRAW_RISK: 'DRAW RISK',
  CONTROL: 'CONTROL & INTEL',
  CHAOS: 'GLOBAL CHAOS',
  BOOSTER: 'CHAOS BOOSTERS',
};

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  gameMode: 'CHAOS',
  maxPlayers: 8,
  reactionTimerSec: 8,
  turnTimerSec: 30,
};

export function isBoosterCardType(type: CardType): boolean {
  return (BOOSTER_CARD_TYPES as readonly string[]).includes(type);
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
      'Eliminates the target unless countered. Can be thrown at the next player or used to counter an incoming Bomb.',
    counterRules:
      'Counterable by DEFUSE, MIRROR (when incoming attack), or another BOMB. Cannot be DISABLED.',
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
    defaultCount: 6,
    description:
      'Neutralizes an active or incoming Bomb and stores that Bomb safely in your hand for future deployment.',
    counterRules: 'Playable only in reaction to a Bomb (allowed even while BLOCKED).',
    canPlayInActionPhase: false,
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
    defaultCount: 6,
    description:
      'Deflects an incoming targeted aggressive card (SKIP, BLOCK, GRAB, DONATION, REVEAL, POWER SIPHON, BOMB, or MIRROR) back to the sender.',
    counterRules:
      'Counterable by MIRROR or DISABLE. Cannot Mirror global cards. Allowed even while BLOCKED.',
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
      'Cancels the top non-Bomb card on the reaction stack, OR clears active SKIP / BLOCK status effects on yourself during your turn.',
    counterRules:
      'Cannot disable a BOMB. Counterable by DISABLE. Allowed even while BLOCKED.',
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
      'Sets SKIP DRAW on the next alive player in turn direction, preventing their mandatory end-of-turn draw.',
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
      'Prevents the next alive player from initiating proactive plays during their ACTION PHASE. Reactions & defenses remain fully allowed.',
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
  DRAW: {
    type: 'DRAW',
    label: 'DRAW',
    shortLabel: 'DRAW +1',
    group: 'DRAW_RISK',
    color: GROUP_COLORS.DRAW_RISK,
    defaultCount: 5,
    description: 'Immediately draw 1 card from the draw pile.',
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
      'Sequentially draw 2 cards. If a Bomb is drawn mid-sequence, resolve it before continuing.',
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
      'Sequentially draw 3 cards. If a Bomb is drawn mid-sequence, resolve it before continuing.',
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
      'Sequentially draw 4 cards. If a Bomb is drawn mid-sequence, resolve it before continuing.',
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
      'Global risk wave: caster draws 2 cards sequentially, then every other alive player draws 1 card in turn order.',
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
      'Global wipe: returns all alive hands and the entire discard pile to the draw pile, deals 3 safe cards to each alive player, then shuffles Bombs back in.',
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

export function createDefaultDeckConfig(mode: GameMode = 'CHAOS'): DeckConfig {
  const config = {} as DeckConfig;
  for (const type of ALL_CARD_TYPES) {
    if (mode === 'CLASSIC' && isBoosterCardType(type)) {
      config[type] = 0;
    } else {
      config[type] = CARD_METADATA[type].defaultCount;
    }
  }
  return config;
}

export function createChaosDeckConfig(mode: GameMode = 'CHAOS'): DeckConfig {
  const base: DeckConfig = {
    BOMB: 12,
    DEFUSE: 10,
    MIRROR: 10,
    DISABLE: 8,
    SKIP: 5,
    BLOCK: 6,
    GRAB: 6,
    DONATION: 6,
    REVEAL: 5,
    SHUFFLE: 5,
    REVERSE: 6,
    SEARCH: 4,
    JUNKYARD: 4,
    DRAW: 4,
    DOUBLE_DRAW: 5,
    TRIPLE_DRAW: 5,
    ULTRA_DRAW: 4,
    UNIVERSAL_DRAW: 4,
    RESET: 4,
    POWER_UP: mode === 'CLASSIC' ? 0 : 12,
    MEGA_PACK: mode === 'CLASSIC' ? 0 : 6,
    SUPPLY_DROP: mode === 'CLASSIC' ? 0 : 4,
    POWER_SIPHON: mode === 'CLASSIC' ? 0 : 5,
  };
  return base;
}

export function autoScaleDeckConfig(
  playerCount: number,
  mode: GameMode
): DeckConfig {
  const p = Math.max(2, Math.min(8, playerCount));
  const scale = p <= 4 ? 1 : p <= 6 ? 1.4 : 1.75;
  const base = createDefaultDeckConfig(mode);
  const scaled = {} as DeckConfig;

  for (const type of ALL_CARD_TYPES) {
    if (mode === 'CLASSIC' && isBoosterCardType(type)) {
      scaled[type] = 0;
    } else {
      scaled[type] = Math.max(1, Math.round(base[type] * scale));
    }
  }
  // Ensure at least playerCount + 2 Bombs for exciting 6-8p matches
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
    if (type !== 'BOMB') {
      nonBombCards += val;
    }
  }

  const effectivePlayers = Math.max(2, playerCount);
  const requiredNonBombCards = effectivePlayers * 5 + 5;

  if ((config.BOMB ?? 0) < 1) {
    errors.push('Deck must contain at least 1 BOMB');
  }
  if (nonBombCards < requiredNonBombCards) {
    errors.push(
      `Need at least ${requiredNonBombCards} non-Bomb cards for ${effectivePlayers} players (currently ${nonBombCards})`
    );
  }
  if (totalCards > 300) {
    errors.push(
      `Total deck size cannot exceed 300 cards (currently ${totalCards})`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    totalCards,
    nonBombCards,
    requiredNonBombCards,
  };
}
