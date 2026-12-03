export const ALL_POWER_UP_IDS = [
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
      '1-USE: If you fail to stop a played BOMB, survive instead, shuffle that BOMB into the draw pile, and permanently exile BLAST VEST.',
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
      'Privately pulses gold-crimson on your turn whenever the top card of the draw pile is a BOMB ready to draw into your hand.',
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
      'Immune to REVEAL (auto-blocks it), and GRAB against you cannot steal any DEFUSE or BOMB card.',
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
      '1-USE: Automatically reflects the next incoming SKIP or BLOCK back to the sender like a free MIRROR, then permanently exiles itself.',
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
      'Increases your SEARCH depth from 5 to 7 cards and JUNKYARD depth from 5 to 7 cards.',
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
      'Whenever you play DEFUSE, automatically salvage 1 random card (including BOMB) from the discard pile into your hand.',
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
      'Whenever anyone resolves RESET, you keep 1 card from your previous hand (DEFUSE > BOMB > MIRROR > random) plus 3 new cards.',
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
      'Your SKIP and BLOCK cards hit the next 2 alive players in turn direction (when 3+ players are alive) instead of 1.',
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
      'Whenever you play a BOMB from your hand at another player, their reaction timer is halved (min 2s).',
    callout: 'HALF TIME!',
  },
  REVERSE_ENGINE: {
    id: 'REVERSE_ENGINE',
    name: 'REVERSE ENGINE',
    shortName: 'REV-ENG',
    rarity: 'COMMON',
    color: '#D946EF',
    oneUse: false,
    description:
      'Playing REVERSE immediately draws 1 card into your hand.',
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
      'At End Turn, draw 2 cards instead of 1 (unless Skipped), BUT you may only initiate up to 2 proactive plays during your ACTION PHASE (reactions unlimited).',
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
      'Copies the passive ability of the Power-Up immediately to its LEFT in your tray. Inactive in slot 0. Exiles first if copying a 1-Use Power-Up.',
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
      '1-USE: Your next GRAB steals 2 hidden cards, OR your next DONATION forces 2 cards (capped by hand size); then permanently exiles itself.',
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
      'Whenever you resolve SHUFFLE, move 1 BOMB (if any in draw pile) to index 0 (very TOP) so you draw it into your hand next.',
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
      'Whenever an opponent resolves GRAB or DONATION against you, automatically BLOCK that attacker for their next turn.',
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
      'Whenever you survive an active BOMB (via DEFUSE, MIRROR, or BOMB-counter), immediately draw 2 cards from the draw pile.',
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
      'Your DISABLE cards cannot be canceled by an opponent DISABLE, and every time your DISABLE resolves, draw 1 card from the draw pile.',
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
      'Whenever any other player is eliminated by a BOMB, immediately salvage 1 random card (including BOMB) from their hand or discard pile.',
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
      'Every 3rd turn you start while equipped, automatically opens a free 3-card Booster Pack without spending a card.',
    callout: 'FREE PACK!',
  },
};
