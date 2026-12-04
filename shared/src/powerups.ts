export type PowerUpEdition =
  | 'BASE'
  | 'HOLOFOIL'
  | 'NEGATIVE'
  | 'POLYCHROME'
  | 'MONOCHROME';

export const ALL_POWER_UP_EDITIONS: readonly PowerUpEdition[] = [
  'BASE',
  'HOLOFOIL',
  'NEGATIVE',
  'POLYCHROME',
  'MONOCHROME',
] as const;

export interface PowerUpEditionMetadata {
  edition: PowerUpEdition;
  name: string;
  badge: string;
  color: string;
  description: string;
}

export const POWER_UP_EDITION_METADATA: Record<
  PowerUpEdition,
  PowerUpEditionMetadata
> = {
  BASE: {
    edition: 'BASE',
    name: 'BASE EDITION',
    badge: 'BASE',
    color: '#94A3B8',
    description: 'Standard Power-Up edition with no extra modifier.',
  },
  HOLOFOIL: {
    edition: 'HOLOFOIL',
    name: 'HOLOFOIL',
    badge: 'HOLOFOIL',
    color: '#00F0FF',
    description:
      'At the start of your turn (before ACTION PHASE), draw +1 extra card from the draw pile.',
  },
  NEGATIVE: {
    edition: 'NEGATIVE',
    name: 'NEGATIVE',
    badge: 'NEGATIVE +1 SLOT',
    color: '#A855F7',
    description:
      'Expands your Power-Up tray by +1 slot while equipped. Can be equipped onto a full tray without replacing an existing Power-Up.',
  },
  POLYCHROME: {
    edition: 'POLYCHROME',
    name: 'POLYCHROME',
    badge: 'POLYCHROME',
    color: '#FF2A55',
    description:
      'Whenever an opponent targets you with an aggressive card (including via MIRROR), force that attacker to discard 1 random card from their hand.',
  },
  MONOCHROME: {
    edition: 'MONOCHROME',
    name: 'MONOCHROME',
    badge: 'MONOCHROME',
    color: '#F8FAFC',
    description:
      'Whenever this Power-Up triggers its own ability (including 1-use triggers right before exile), immediately draw +2 cards.',
  },
};

export interface PowerUpInstance {
  id: PowerUpId;
  edition: PowerUpEdition;
}

export const ALL_POWER_UP_IDS = [
  // Existing 24 (updated for v4.0 compatibility)
  'BLAST_VEST',
  'BOMB_RADAR',
  'KEVLAR_POCKET',
  'AUTO_DEFLECTOR',
  'CARD_SHARK',
  'SCAVENGER',
  'RESET_ANCHOR',
  'QUICK_DRAW',
  'CHAIN_REACTION',
  'UNBREAKABLE_PRISM',
  'SHORT_FUSE',
  'REVERSE_ENGINE',
  'OVERCLOCK',
  'MIMIC',
  'GLASS_CANNON',
  'BOMB_MAGNET',
  'POCKET_SAND',
  'SECOND_WIND',
  'TAX_COLLECTOR',
  'SILENCER',
  'PHANTOM_SHROUD',
  'VAMPIRE_DECK',
  'BYPASS_CHIP',
  'CHAOS_CORE',
  // New 25 (#25-#49)
  'CHRONO_LOCK',
  'SHORT_WICK',
  'STASIS_FIELD',
  'TIME_THIEF',
  'ADRENALINE',
  'PARADOX',
  'BOMB_FACTORY',
  'DEMOLITIONIST',
  'BLAST_SHIELD',
  'DOUBLE_BARREL',
  'VOLATILE_CORE',
  'WIRE_CUTTER',
  'INSURANCE',
  'BOUNTY_HUNTER',
  'MAGNETIC_GLOVES',
  'SABOTEUR',
  'SMOKE_SCREEN',
  'HASTE_BOOTS',
  'LUCKY_SEVEN',
  'MINIMALIST',
  'CARD_COUNTER',
  'SLEIGHT_OF_HAND',
  'ECHO_CHAMBER',
  'RECYCLER',
  'FORTIFY',
] as const;

export type PowerUpId = (typeof ALL_POWER_UP_IDS)[number];

export type PowerUpRarity = 'COMMON' | 'UNCOMMON' | 'RARE';

export interface PowerUpMetadata {
  id: PowerUpId;
  name: string;
  shortName: string;
  rarity: PowerUpRarity;
  color: string;
  oneUse: boolean;
  isActive?: boolean;
  description: string;
  callout: string;
}

export const RARITY_COLORS: Record<PowerUpRarity, string> = {
  COMMON: '#38BDF8',
  UNCOMMON: '#D946EF',
  RARE: '#FFD700',
};

export const POWER_UP_METADATA: Record<PowerUpId, PowerUpMetadata> = {
  BLAST_VEST: {
    id: 'BLAST_VEST',
    name: 'BLAST VEST',
    shortName: 'VEST',
    rarity: 'RARE',
    color: '#FF2A55',
    oneUse: true,
    description:
      '1-USE: Saves you from either a BOMB or a detonating TIME BOMB, shuffling that card into the draw pile before permanent exile.',
    callout: 'SAVED!',
  },
  BOMB_RADAR: {
    id: 'BOMB_RADAR',
    name: 'BOMB RADAR',
    shortName: 'RADAR',
    rarity: 'RARE',
    color: '#FFD700',
    oneUse: false,
    description:
      'Privately pulses gold-crimson on your turn whenever the top card of the draw pile is a BOMB or TIME BOMB ready to draw.',
    callout: 'BOMB ON TOP!',
  },
  KEVLAR_POCKET: {
    id: 'KEVLAR_POCKET',
    name: 'KEVLAR POCKET',
    shortName: 'KEVLAR',
    rarity: 'COMMON',
    color: '#00F0FF',
    oneUse: false,
    description:
      'Immune to REVEAL (auto-blocks it), and protects DEFUSE, BOMB, and TIME BOMB from both GRAB and BURN.',
    callout: 'PROTECTED!',
  },
  AUTO_DEFLECTOR: {
    id: 'AUTO_DEFLECTOR',
    name: 'AUTO DEFLECTOR',
    shortName: 'DEFLECT',
    rarity: 'UNCOMMON',
    color: '#00F0FF',
    oneUse: true,
    description:
      '1-USE: Automatically reflects the next incoming SKIP, BLOCK, or BURN back to the sender, then permanently exiles itself.',
    callout: 'DEFLECTED!',
  },
  CARD_SHARK: {
    id: 'CARD_SHARK',
    name: 'CARD SHARK',
    shortName: 'SHARK',
    rarity: 'COMMON',
    color: '#D946EF',
    oneUse: false,
    description:
      'Boosts SEARCH (5->7), JUNKYARD (5->7), and SALVAGE (3->5) depth (+2 further to 9/9/7 with MIMIC).',
    callout: 'DEEP SCAN!',
  },
  SCAVENGER: {
    id: 'SCAVENGER',
    name: 'SCAVENGER',
    shortName: 'SCAV',
    rarity: 'COMMON',
    color: '#39FF14',
    oneUse: false,
    description:
      'Whenever you play DEFUSE, automatically salvage 1 random card from the discard pile into your hand.',
    callout: 'SALVAGED!',
  },
  RESET_ANCHOR: {
    id: 'RESET_ANCHOR',
    name: 'RESET ANCHOR',
    shortName: 'ANCHOR',
    rarity: 'UNCOMMON',
    color: '#F8FAFC',
    oneUse: false,
    description:
      'Whenever anyone resolves RESET, keep 1 card from your previous hand (DEFUSE > BOMB > TIME BOMB > MIRROR > random) plus 3 new cards.',
    callout: 'ANCHORED!',
  },
  QUICK_DRAW: {
    id: 'QUICK_DRAW',
    name: 'QUICK DRAW',
    shortName: 'Q-DRAW',
    rarity: 'UNCOMMON',
    color: '#39FF14',
    oneUse: false,
    description:
      'ONCE/TURN: The first time each turn you play DRAW, DOUBLE DRAW, TRIPLE DRAW, or ULTRA DRAW, draw +1 extra card (+2 with MIMIC).',
    callout: '+1 DRAW!',
  },
  CHAIN_REACTION: {
    id: 'CHAIN_REACTION',
    name: 'CHAIN REACTION',
    shortName: 'CHAIN',
    rarity: 'RARE',
    color: '#FF9900',
    oneUse: false,
    description:
      'Your SKIP, BLOCK, and BURN cards hit the next 2 alive players in turn direction (when 3+ alive; 3 with MIMIC).',
    callout: 'CHAINED!',
  },
  UNBREAKABLE_PRISM: {
    id: 'UNBREAKABLE_PRISM',
    name: 'UNBREAKABLE PRISM',
    shortName: 'PRISM',
    rarity: 'UNCOMMON',
    color: '#00F0FF',
    oneUse: false,
    description: 'Your MIRROR cards cannot be canceled by DISABLE.',
    callout: 'UNBREAKABLE!',
  },
  SHORT_FUSE: {
    id: 'SHORT_FUSE',
    name: 'SHORT FUSE',
    shortName: 'S-FUSE',
    rarity: 'UNCOMMON',
    color: '#FF9900',
    oneUse: false,
    description:
      'Whenever you play a BOMB or TIME BOMB at another player, their reaction timer is halved (min 2s).',
    callout: 'HALF TIME!',
  },
  REVERSE_ENGINE: {
    id: 'REVERSE_ENGINE',
    name: 'REVERSE ENGINE',
    shortName: 'REV-ENG',
    rarity: 'COMMON',
    color: '#D946EF',
    oneUse: false,
    description: 'Playing REVERSE immediately draws 1 card into your hand.',
    callout: '+1 CARD!',
  },
  OVERCLOCK: {
    id: 'OVERCLOCK',
    name: 'OVERCLOCK',
    shortName: 'OCLOCK',
    rarity: 'RARE',
    color: '#FFD700',
    oneUse: false,
    description:
      'At End Turn, draw 2 cards instead of 1 (unless Skipped), BUT you may only initiate up to 2 proactive plays during ACTION PHASE (reactions unlimited).',
    callout: 'OVERCLOCK!',
  },
  MIMIC: {
    id: 'MIMIC',
    name: 'MIMIC',
    shortName: 'MIMIC',
    rarity: 'RARE',
    color: '#FFD700',
    oneUse: false,
    description:
      'Copies the passive ability of the Power-Up immediately to its LEFT in your tray. Inactive in slot 0. Exiles first if copying a 1-Use Power-Up. Cannot copy FORTIFY.',
    callout: 'COPIED!',
  },
  GLASS_CANNON: {
    id: 'GLASS_CANNON',
    name: 'GLASS CANNON',
    shortName: 'CANNON',
    rarity: 'RARE',
    color: '#FF9900',
    oneUse: true,
    description:
      '1-USE: Your next GRAB steals 2, next DONATION forces 2, or next BURN discards 2 cards; then permanently exiles itself.',
    callout: '2X STRIKE!',
  },
  BOMB_MAGNET: {
    id: 'BOMB_MAGNET',
    name: 'BOMB MAGNET',
    shortName: 'MAGNET',
    rarity: 'UNCOMMON',
    color: '#FF2A55',
    oneUse: false,
    description:
      'Whenever you resolve SHUFFLE, move 1 BOMB (or TIME BOMB if no BOMB in deck) to index 0 (very TOP of draw pile).',
    callout: 'TOP BOMB!',
  },
  POCKET_SAND: {
    id: 'POCKET_SAND',
    name: 'POCKET SAND',
    shortName: 'SAND',
    rarity: 'COMMON',
    color: '#FF9900',
    oneUse: false,
    description:
      'Whenever an opponent resolves GRAB, DONATION, or BURN against you, automatically BLOCK that attacker for their next turn.',
    callout: 'BLINDED!',
  },
  SECOND_WIND: {
    id: 'SECOND_WIND',
    name: 'SECOND WIND',
    shortName: '2ND WIND',
    rarity: 'RARE',
    color: '#39FF14',
    oneUse: false,
    description:
      'Whenever you survive a BOMB or TIME BOMB (via DEFUSE, MIRROR, BOMB, or TIME BOMB), immediately draw 2 cards.',
    callout: '+2 CARDS!',
  },
  TAX_COLLECTOR: {
    id: 'TAX_COLLECTOR',
    name: 'TAX COLLECTOR',
    shortName: 'TAX',
    rarity: 'UNCOMMON',
    color: '#FFD700',
    oneUse: false,
    description:
      'Whenever an opponent plays UNIVERSAL DRAW, you draw 2 cards instead of 1 (matching the caster).',
    callout: 'TAX +2!',
  },
  SILENCER: {
    id: 'SILENCER',
    name: 'SILENCER',
    shortName: 'SILENCE',
    rarity: 'RARE',
    color: '#00F0FF',
    oneUse: false,
    description:
      'Your DISABLE cards cannot be canceled by an opponent DISABLE, and every time your DISABLE resolves, draw 1 card.',
    callout: 'SILENCED!',
  },
  PHANTOM_SHROUD: {
    id: 'PHANTOM_SHROUD',
    name: 'PHANTOM SHROUD',
    shortName: 'SHROUD',
    rarity: 'COMMON',
    color: '#D946EF',
    oneUse: false,
    description:
      'Hides your hand count as "?" from opponents, and makes you untargetable by DONATION while holding 3 or fewer cards.',
    callout: 'SHROUDED!',
  },
  VAMPIRE_DECK: {
    id: 'VAMPIRE_DECK',
    name: 'VAMPIRE DECK',
    shortName: 'VAMPIRE',
    rarity: 'UNCOMMON',
    color: '#FF2A55',
    oneUse: false,
    description:
      'Whenever any other player is eliminated by a BOMB or TIME BOMB, immediately salvage 1 random card from their hand or discard pile.',
    callout: 'DRAINED!',
  },
  BYPASS_CHIP: {
    id: 'BYPASS_CHIP',
    name: 'BYPASS CHIP',
    shortName: 'BYPASS',
    rarity: 'COMMON',
    color: '#00F0FF',
    oneUse: false,
    description:
      'While BLOCKED, you may still initiate up to 1 proactive card play during your ACTION PHASE (in addition to unrestricted reactions).',
    callout: 'BYPASSED!',
  },
  CHAOS_CORE: {
    id: 'CHAOS_CORE',
    name: 'CHAOS CORE',
    shortName: 'CORE',
    rarity: 'RARE',
    color: '#FFD700',
    oneUse: false,
    description:
      'Every 3rd turn you start while equipped, automatically opens a free 3-card Booster Pack without spending a card (every 2nd with MIMIC).',
    callout: 'FREE PACK!',
  },
  // ==================== 25 NEW POWER-UPS (#25-#49) ====================
  CHRONO_LOCK: {
    id: 'CHRONO_LOCK',
    name: 'CHRONO LOCK',
    shortName: 'CHRONO',
    rarity: 'RARE',
    color: '#00F0FF',
    oneUse: false,
    description:
      'Attached TIME BOMBs on you tick down once every 2 of your turns instead of every turn (every 3 turns with MIMIC).',
    callout: 'SLOWED!',
  },
  SHORT_WICK: {
    id: 'SHORT_WICK',
    name: 'SHORT WICK',
    shortName: 'WICK',
    rarity: 'UNCOMMON',
    color: '#FF5500',
    oneUse: false,
    description:
      'TIME BOMB cards you play start at 2 turns instead of 3 (1 turn with MIMIC).',
    callout: 'SHORT WICK!',
  },
  STASIS_FIELD: {
    id: 'STASIS_FIELD',
    name: 'STASIS FIELD',
    shortName: 'STASIS',
    rarity: 'UNCOMMON',
    color: '#00F0FF',
    oneUse: true,
    description:
      '1-USE: When your attached TIME BOMB would detonate at 0, freeze it at 1 turn instead and permanently exile STASIS FIELD.',
    callout: 'FROZEN!',
  },
  TIME_THIEF: {
    id: 'TIME_THIEF',
    name: 'TIME THIEF',
    shortName: 'T-THIEF',
    rarity: 'RARE',
    color: '#FF5500',
    oneUse: true,
    isActive: true,
    description:
      '1-USE ACTIVE: Activate in ACTION PHASE to move an attached TIME BOMB from any player (including yourself) onto any opponent with its timer intact; then exile.',
    callout: 'STOLEN!',
  },
  ADRENALINE: {
    id: 'ADRENALINE',
    name: 'ADRENALINE',
    shortName: 'ADREN',
    rarity: 'RARE',
    color: '#FF2A55',
    oneUse: false,
    description:
      'While you have an attached TIME BOMB, draw +1 extra card at End Turn (+2 with MIMIC).',
    callout: 'RUSH +1!',
  },
  PARADOX: {
    id: 'PARADOX',
    name: 'PARADOX',
    shortName: 'PARADOX',
    rarity: 'RARE',
    color: '#D946EF',
    oneUse: false,
    description:
      'Whenever anyone resolves REVERSE, advance all enemy TIME BOMBs by 1 tick (detonating at 0) and add +1 tick to any TIME BOMB on you.',
    callout: 'PARADOX!',
  },
  BOMB_FACTORY: {
    id: 'BOMB_FACTORY',
    name: 'BOMB FACTORY',
    shortName: 'FACTORY',
    rarity: 'RARE',
    color: '#FF2A55',
    oneUse: false,
    description:
      'Every 2nd turn you end without playing a BOMB, generate 1 BOMB into your hand (every turn with MIMIC).',
    callout: '+1 BOMB!',
  },
  DEMOLITIONIST: {
    id: 'DEMOLITIONIST',
    name: 'DEMOLITIONIST',
    shortName: 'DEMO',
    rarity: 'RARE',
    color: '#FF2A55',
    oneUse: false,
    description:
      'Your BOMB and TIME BOMB attacks cannot be deflected by MIRROR (targets must use DEFUSE, BOMB, or TIME BOMB).',
    callout: 'PIERCED!',
  },
  BLAST_SHIELD: {
    id: 'BLAST_SHIELD',
    name: 'BLAST SHIELD',
    shortName: 'SHIELD',
    rarity: 'UNCOMMON',
    color: '#00F0FF',
    oneUse: false,
    description:
      'Whenever you counter an incoming BOMB or TIME BOMB with your own BOMB, draw 1 card (2 with MIMIC).',
    callout: 'SHIELD +1!',
  },
  DOUBLE_BARREL: {
    id: 'DOUBLE_BARREL',
    name: 'DOUBLE BARREL',
    shortName: '2X BARREL',
    rarity: 'RARE',
    color: '#FF2A55',
    oneUse: true,
    description:
      '1-USE: Your next BOMB attack hits BOTH the next alive player AND the alive player after them sequentially in turn direction (when 3+ alive); then exile.',
    callout: '2X BARREL!',
  },
  VOLATILE_CORE: {
    id: 'VOLATILE_CORE',
    name: 'VOLATILE CORE',
    shortName: 'VOLATILE',
    rarity: 'RARE',
    color: '#FF5500',
    oneUse: false,
    description:
      'Whenever any player plays BOMB or TIME BOMB, draw 1 card (2 with MIMIC).',
    callout: 'VOLATILE!',
  },
  WIRE_CUTTER: {
    id: 'WIRE_CUTTER',
    name: 'WIRE CUTTER',
    shortName: 'CUTTER',
    rarity: 'UNCOMMON',
    color: '#00F0FF',
    oneUse: false,
    isActive: true,
    description:
      'ONCE/TURN ACTIVE: In REACTION PHASE vs BOMB/TIME BOMB (or ACTION PHASE while afflicted by TIME BOMB, even if BLOCKED), discard any 2 cards as a makeshift DEFUSE.',
    callout: 'SNIPPED!',
  },
  INSURANCE: {
    id: 'INSURANCE',
    name: 'INSURANCE',
    shortName: 'INSURE',
    rarity: 'COMMON',
    color: '#00F0FF',
    oneUse: false,
    description:
      'Whenever you play DEFUSE, shuffle 1 fresh DEFUSE into the draw pile (2 with MIMIC).',
    callout: 'INSURED!',
  },
  BOUNTY_HUNTER: {
    id: 'BOUNTY_HUNTER',
    name: 'BOUNTY HUNTER',
    shortName: 'BOUNTY',
    rarity: 'UNCOMMON',
    color: '#FFD700',
    oneUse: false,
    description:
      'Whenever your BOMB or TIME BOMB eliminates an opponent, salvage up to 2 random cards from their hand before discarding (up to 3 with MIMIC).',
    callout: 'BOUNTY!',
  },
  MAGNETIC_GLOVES: {
    id: 'MAGNETIC_GLOVES',
    name: 'MAGNETIC GLOVES',
    shortName: 'GLOVES',
    rarity: 'COMMON',
    color: '#FF2A55',
    oneUse: false,
    description:
      'During your GRAB pick UI, privately highlights hidden opponent card slots in crimson if they are BOMB or TIME BOMB.',
    callout: 'SENSED!',
  },
  SABOTEUR: {
    id: 'SABOTEUR',
    name: 'SABOTEUR',
    shortName: 'SABO',
    rarity: 'UNCOMMON',
    color: '#FF9900',
    oneUse: false,
    description:
      'Whenever your BLOCK resolves on an opponent, also shuffle 1 random card from their hand back into the draw pile (2 with MIMIC).',
    callout: 'SABOTAGED!',
  },
  SMOKE_SCREEN: {
    id: 'SMOKE_SCREEN',
    name: 'SMOKE SCREEN',
    shortName: 'SMOKE',
    rarity: 'UNCOMMON',
    color: '#D946EF',
    oneUse: false,
    description:
      'Whenever you resolve SKIP, mask your hand count ("?") and become immune to REVEAL until your next turn.',
    callout: 'SMOKED!',
  },
  HASTE_BOOTS: {
    id: 'HASTE_BOOTS',
    name: 'HASTE BOOTS',
    shortName: 'HASTE',
    rarity: 'COMMON',
    color: '#39FF14',
    oneUse: false,
    description:
      'Whenever you resolve SKIP or REVERSE, immediately draw 1 card (2 with MIMIC).',
    callout: 'HASTE +1!',
  },
  LUCKY_SEVEN: {
    id: 'LUCKY_SEVEN',
    name: 'LUCKY SEVEN',
    shortName: 'LUCKY 7',
    rarity: 'UNCOMMON',
    color: '#FFD700',
    oneUse: false,
    description:
      'If you start your turn holding 7 or more cards, draw 1 extra card (2 with MIMIC).',
    callout: 'LUCKY 7!',
  },
  MINIMALIST: {
    id: 'MINIMALIST',
    name: 'MINIMALIST',
    shortName: 'MINIMAL',
    rarity: 'RARE',
    color: '#F8FAFC',
    oneUse: false,
    description:
      'If you end your turn holding 0 or 1 card, skip your End-Turn draw and gain a 1-use free MIRROR shield (reflects incoming BOMB or TIME BOMB) until your next turn.',
    callout: 'MINIMAL!',
  },
  CARD_COUNTER: {
    id: 'CARD_COUNTER',
    name: 'CARD COUNTER',
    shortName: 'COUNTER',
    rarity: 'COMMON',
    color: '#00F0FF',
    oneUse: false,
    description:
      'Privately displays exact counts of BOMB, TIME BOMB, and DEFUSE remaining in the draw pile on your HUD.',
    callout: 'COUNTED!',
  },
  SLEIGHT_OF_HAND: {
    id: 'SLEIGHT_OF_HAND',
    name: 'SLEIGHT OF HAND',
    shortName: 'SLEIGHT',
    rarity: 'UNCOMMON',
    color: '#D946EF',
    oneUse: false,
    isActive: true,
    description:
      'ONCE/TURN ACTIVE: During ACTION PHASE (if discard pile is non-empty), swap 1 card from your hand with the top card of the discard pile.',
    callout: 'SWAPPED!',
  },
  ECHO_CHAMBER: {
    id: 'ECHO_CHAMBER',
    name: 'ECHO CHAMBER',
    shortName: 'ECHO',
    rarity: 'RARE',
    color: '#39FF14',
    oneUse: true,
    description:
      '1-USE: The next DRAW, DOUBLE DRAW, TRIPLE DRAW, or ULTRA DRAW you play triggers twice; then permanently exiles itself.',
    callout: 'ECHO 2X!',
  },
  RECYCLER: {
    id: 'RECYCLER',
    name: 'RECYCLER',
    shortName: 'RECYCLE',
    rarity: 'COMMON',
    color: '#39FF14',
    oneUse: false,
    description:
      'Every 3rd card you play in a single turn draws 1 card from the bottom of the discard pile (every 2nd card with MIMIC).',
    callout: 'RECYCLED!',
  },
  FORTIFY: {
    id: 'FORTIFY',
    name: 'FORTIFY',
    shortName: 'FORTIFY',
    rarity: 'RARE',
    color: '#FFD700',
    oneUse: false,
    description:
      'FORTRESS PROTOCOL: Your tray is immune to POWER SIPHON. Grants 1 recharging Bunker Shield charge on equip & each turn start (2 with MIMIC) that auto-blocks SKIP, BLOCK, GRAB, DONATION, or BURN without exiling.',
    callout: 'FORTIFIED!',
  },
};
