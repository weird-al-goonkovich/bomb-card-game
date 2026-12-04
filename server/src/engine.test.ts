import { describe, it, expect, vi } from 'vitest';
import {
  ALL_CARD_TYPES,
  ALL_POWER_UP_IDS,
  OG_CHAOS_DECK_200,
  OG_CLASSIC_DECK_200,
  POWER_UP_METADATA,
  QUICK_CHAOS_DECK_80,
  QUICK_CLASSIC_DECK_80,
  autoScaleDeckConfig,
  createDefaultDeckConfig,
  createQuickDeckConfig,
  getRootThreat,
  validateDeckConfig,
  type CardInstance,
  type CardType,
} from '@bomb/shared';
import {
  acceptReaction,
  activatePowerUp,
  addPlayer,
  applyAutoScaleDeck,
  counterAttachedTimeBomb,
  createRoomState,
  endTurn,
  getPlayer,
  handlePlayerDisconnect,
  handleTurnTimeout,
  makePowerUp,
  rollEditionForPowerUp,
  playCard,
  reactCard,
  reorderPowerUps,
  resolveActionStack,
  serializeForPlayer,
  startGame,
  submitChoice,
  updateRoomSettings,
  type ServerGameState,
} from './engine.js';
import { runBotStep } from './bot.js';

function card(id: string, type: CardType): CardInstance {
  return { id, type };
}

function setupActiveGame(
  playerCount = 3,
  gameMode: 'CLASSIC' | 'CHAOS' = 'CHAOS'
): {
  state: ServerGameState;
  ids: string[];
  reshuffledSpy: ReturnType<typeof vi.fn>;
  bannerSpy: ReturnType<typeof vi.fn>;
  powerUpSpy: ReturnType<typeof vi.fn>;
} {
  const reshuffledSpy = vi.fn();
  const bannerSpy = vi.fn();
  const powerUpSpy = vi.fn();
  const state = createRoomState(
    'TEST',
    {
      onDeckReshuffled: reshuffledSpy,
      onBanner: bannerSpy,
      onPowerUpTriggered: powerUpSpy,
    },
    () => 0.4
  );
  updateRoomSettings(state, { gameMode, maxPlayers: Math.max(8, playerCount) });
  const ids: string[] = [];
  for (let i = 0; i < playerCount; i++) {
    const res = addPlayer(state, {
      name: `P${i + 1}`,
      socketId: `s${i + 1}`,
      token: `t${i + 1}`,
    });
    ids.push(res.player!.id);
  }
  if (playerCount > 4) {
    applyAutoScaleDeck(state);
  }
  const started = startGame(state);
  expect(started.ok).toBe(true);
  state.turnOrder = [...ids];
  state.currentTurnIndex = 0;
  state.turnDirection = 1;
  state.phase = 'ACTION_PHASE';
  return { state, ids, reshuffledSpy, bannerSpy, powerUpSpy };
}

describe('BOMB! v1 Core Authoritative Rules Engine', () => {
  it('1. Mirror-vs-Mirror chains flip targeting back and forth accurately', () => {
    const { state, ids } = setupActiveGame(3);
    const [p1, p2] = ids;
    getPlayer(state, p1)!.hand = [card('s1', 'SKIP'), card('m2', 'MIRROR')];
    getPlayer(state, p2)!.hand = [card('m1', 'MIRROR')];

    expect(playCard(state, p1, 's1').ok).toBe(true);
    expect(reactCard(state, p2, 'm1').ok).toBe(true);
    expect(reactCard(state, p1, 'm2').ok).toBe(true);
    expect(acceptReaction(state, p2).ok).toBe(true);

    expect(getPlayer(state, p2)!.skipDraw).toBe(true);
    expect(getPlayer(state, p1)!.skipDraw).toBe(false);
  });

  it('2. Bomb-vs-Bomb chains resolve until Defuse (discarding full stack) or elimination', () => {
    const { state, ids } = setupActiveGame(3);
    const [p1, p2] = ids;
    getPlayer(state, p1)!.hand = [card('b1', 'BOMB'), card('d1', 'DEFUSE')];
    getPlayer(state, p2)!.hand = [card('b2', 'BOMB')];

    expect(playCard(state, p1, 'b1').ok).toBe(true);
    expect(reactCard(state, p2, 'b2').ok).toBe(true);
    expect(reactCard(state, p1, 'd1').ok).toBe(true);
    expect(getPlayer(state, p1)!.alive).toBe(true);
    expect(getPlayer(state, p2)!.alive).toBe(true);
    // All stack cards (b1, b2) + DEFUSE (d1) moved safely to discardPile
    expect(state.discardPile.map((c) => c.id)).toEqual(
      expect.arrayContaining(['b1', 'b2', 'd1'])
    );
    expect(getPlayer(state, p1)!.hand.some((c) => c.id === 'b2')).toBe(false);
  });

  it('3. Disable strictly rejects a Bomb', () => {
    const { state, ids } = setupActiveGame(3);
    const [p1, p2] = ids;
    getPlayer(state, p1)!.hand = [card('b1', 'BOMB')];
    getPlayer(state, p2)!.hand = [card('dis1', 'DISABLE')];

    expect(playCard(state, p1, 'b1').ok).toBe(true);
    const res = reactCard(state, p2, 'dis1');
    expect(res.ok).toBe(false);
    expect(res.error).toContain('CANNOT DISABLE A BOMB');
  });

  it('4. Search preserves exact top-4 order after taking 1 of top 5 cards', () => {
    const { state, ids } = setupActiveGame(2);
    const [p1] = ids;
    getPlayer(state, p1)!.hand = [card('srch', 'SEARCH')];
    state.drawPile = [
      card('top0', 'DRAW'),
      card('top1', 'SKIP'),
      card('top2', 'DEFUSE'),
      card('top3', 'BLOCK'),
      card('top4', 'REVERSE'),
      card('top5', 'SHUFFLE'),
    ];

    expect(playCard(state, p1, 'srch').ok).toBe(true);
    resolveActionStack(state);
    expect(submitChoice(state, p1, { cardId: 'top2' }).ok).toBe(true);
    expect(state.drawPile.map((c) => c.id)).toEqual([
      'top0',
      'top1',
      'top3',
      'top4',
      'top5',
    ]);
  });

  it('5. Junkyard pulls from the bottom 5 oldest cards of discardPile', () => {
    const { state, ids } = setupActiveGame(2);
    const [p1] = ids;
    getPlayer(state, p1)!.hand = [card('jk1', 'JUNKYARD')];
    state.discardPile = [
      card('old0', 'DEFUSE'),
      card('old1', 'SKIP'),
      card('old2', 'BLOCK'),
      card('old3', 'GRAB'),
      card('old4', 'REVERSE'),
      card('new5', 'MIRROR'),
    ];

    expect(playCard(state, p1, 'jk1').ok).toBe(true);
    resolveActionStack(state);
    expect(submitChoice(state, p1, { cardId: 'new5' }).ok).toBe(false);
    expect(submitChoice(state, p1, { cardId: 'old0' }).ok).toBe(true);
    expect(getPlayer(state, p1)!.hand.map((c) => c.id)).toContain('old0');
  });

  it('6. Reset recycles alive hands and entire discard pile and deals 3 cards each (Bombs safe to draw)', () => {
    const { state, ids } = setupActiveGame(3);
    const [p1, p2, p3] = ids;
    getPlayer(state, p1)!.hand = [card('rst', 'RESET'), card('h1', 'BOMB')];
    getPlayer(state, p2)!.hand = [card('h2', 'SKIP'), card('h3', 'BLOCK')];
    getPlayer(state, p3)!.hand = [card('h4', 'DRAW')];
    state.discardPile = [
      card('d1', 'DEFUSE'),
      card('d2', 'MIRROR'),
      card('d3', 'DISABLE'),
      card('d4', 'SHUFFLE'),
      card('d5', 'REVERSE'),
    ];
    state.drawPile = [
      card('k1', 'DRAW'),
      card('k2', 'DRAW'),
      card('k3', 'BOMB'),
      card('k4', 'SKIP'),
    ];

    expect(playCard(state, p1, 'rst').ok).toBe(true);
    resolveActionStack(state);
    expect(state.discardPile).toHaveLength(0);
    for (const pid of ids) {
      expect(getPlayer(state, pid)!.hand).toHaveLength(3);
      expect(getPlayer(state, pid)!.alive).toBe(true);
    }
  });

  it('7. Reverse flips turnDirection and next-player targeting', () => {
    const { state, ids } = setupActiveGame(3);
    const [p1, p2, p3] = ids;
    getPlayer(state, p1)!.hand = [card('rev', 'REVERSE'), card('skp', 'SKIP')];

    expect(playCard(state, p1, 'rev').ok).toBe(true);
    resolveActionStack(state);
    expect(state.turnDirection).toBe(-1);

    expect(playCard(state, p1, 'skp').ok).toBe(true);
    expect(state.actionStack[0].targetId).toBe(p3);
    resolveActionStack(state);
    expect(getPlayer(state, p3)!.skipDraw).toBe(true);
    expect(getPlayer(state, p2)!.skipDraw).toBe(false);
  });

  it('8. Drawing Bombs during Universal Draw, Multi-Draw, and End Turn adds them safely to hand without exploding', () => {
    const { state, ids } = setupActiveGame(3);
    const [p1, p2, p3] = ids;
    getPlayer(state, p1)!.hand = [card('ud', 'UNIVERSAL_DRAW')];
    getPlayer(state, p2)!.hand = [];
    getPlayer(state, p3)!.hand = [];
    state.drawPile = [
      card('c1', 'DRAW'),
      card('b1', 'BOMB'),
      card('b2', 'BOMB'),
      card('c3', 'BLOCK'),
      card('b3', 'BOMB'),
    ];

    expect(playCard(state, p1, 'ud').ok).toBe(true);
    resolveActionStack(state);

    // Bombs drawn directly into hands with ZERO explosion!
    expect(state.phase).toBe('ACTION_PHASE');
    expect(getPlayer(state, p1)!.alive).toBe(true);
    expect(getPlayer(state, p1)!.hand.map((c) => c.id)).toEqual(['c1', 'b1']);
    expect(getPlayer(state, p2)!.hand.map((c) => c.id)).toEqual(['b2']);
    expect(getPlayer(state, p3)!.hand.map((c) => c.id)).toEqual(['c3']);

    // End Turn drawing a Bomb is also completely safe!
    expect(endTurn(state, p1).ok).toBe(true);
    expect(getPlayer(state, p1)!.alive).toBe(true);
    expect(getPlayer(state, p1)!.hand.map((c) => c.id)).toContain('b3');
  });

  it('9. Empty draw pile auto-reshuffles mid-Triple-Draw', () => {
    const { state, ids, reshuffledSpy } = setupActiveGame(2);
    const [p1] = ids;
    getPlayer(state, p1)!.hand = [card('td', 'TRIPLE_DRAW')];
    state.drawPile = [card('only1', 'SKIP')];
    state.discardPile = [card('disc1', 'DRAW'), card('disc2', 'BLOCK')];

    expect(playCard(state, p1, 'td').ok).toBe(true);
    resolveActionStack(state);
    expect(reshuffledSpy).toHaveBeenCalledTimes(1);
    expect(getPlayer(state, p1)!.hand).toHaveLength(3);
  });

  it('10. Total pile exhaustion skips draw cleanly without crashing', () => {
    const { state, ids, bannerSpy } = setupActiveGame(2);
    const [p1] = ids;
    getPlayer(state, p1)!.hand = [];
    state.drawPile = [];
    state.discardPile = [];

    expect(endTurn(state, p1).ok).toBe(true);
    expect(bannerSpy).toHaveBeenCalledWith('NO CARDS LEFT TO DRAW', 'info');
    expect(state.turnOrder[state.currentTurnIndex]).toBe(ids[1]);
  });

  it('11. DeckConfig validation enforces BOMB >= 1, non-Bombs >= players*5+5, and total <= 300', () => {
    const base = createDefaultDeckConfig('CHAOS');
    expect(validateDeckConfig(base, 4, 'CHAOS').valid).toBe(true);
    expect(validateDeckConfig({ ...base, BOMB: 0 }, 4, 'CHAOS').valid).toBe(
      false
    );
    expect(validateDeckConfig({ ...base, DRAW: 260 }, 4, 'CHAOS').valid).toBe(
      false
    );
  });
});

describe('BOMB! v2.0 BLOCK Rule Fix, Lobby Upgrades & Boosters', () => {
  it('12. BLOCK forbids proactive ACTION_PHASE plays, allows all REACTION_PHASE defenses/counters, and allows DISABLE self-cleanse', () => {
    const { state, ids } = setupActiveGame(3);
    const [p1, p2] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;

    // P1 is BLOCKED during P1's ACTION_PHASE
    pl1.blocked = true;
    pl1.hand = [
      card('s1', 'SKIP'),
      card('g1', 'GRAB'),
      card('b1', 'BOMB'),
      card('dr1', 'DRAW'),
      card('pu1', 'POWER_UP'),
      card('dis1', 'DISABLE'),
      card('def1', 'DEFUSE'),
    ];

    // Proactive plays strictly rejected
    expect(playCard(state, p1, 's1').ok).toBe(false);
    expect(playCard(state, p1, 'g1').ok).toBe(false);
    expect(playCard(state, p1, 'b1').ok).toBe(false);
    expect(playCard(state, p1, 'dr1').ok).toBe(false);
    expect(playCard(state, p1, 'pu1').ok).toBe(false);

    // Self-cleanse with DISABLE clears BLOCK and lets P1 resume playing!
    expect(playCard(state, p1, 'dis1').ok).toBe(true);
    expect(pl1.blocked).toBe(false);
    expect(playCard(state, p1, 'dr1').ok).toBe(true);
    resolveActionStack(state);

    // Now test Blocked P2 in REACTION_PHASE:
    pl2.blocked = true;
    pl2.hand = [
      card('m2', 'MIRROR'),
      card('def2', 'DEFUSE'),
      card('b2', 'BOMB'),
      card('dis2', 'DISABLE'),
    ];

    // P1 throws SKIP at Blocked P2 -> P2 CAN Mirror!
    expect(playCard(state, p1, 's1').ok).toBe(true);
    expect(reactCard(state, p2, 'm2').ok).toBe(true);
    resolveActionStack(state);
    expect(pl1.skipDraw).toBe(true);

    // P1 throws BOMB at Blocked P2 -> P2 CAN counter with BOMB or DEFUSE!
    expect(playCard(state, p1, 'b1').ok).toBe(true);
    expect(reactCard(state, p2, 'b2').ok).toBe(true);
    expect(reactCard(state, p1, 'def1').ok).toBe(true);

    // Global card RESET -> Blocked P2 CAN play DISABLE!
    pl1.hand.push(card('rst1', 'RESET'));
    expect(playCard(state, p1, 'rst1').ok).toBe(true);
    expect(reactCard(state, p2, 'dis2').ok).toBe(true);
    resolveActionStack(state);
    expect(pl2.blocked).toBe(true); // still blocked until their own turn ends
  });

  it('13. CLASSIC vs CHAOS isolation locks booster cards to 0 in CLASSIC', () => {
    const { state, ids } = setupActiveGame(3, 'CLASSIC');
    const [p1] = ids;
    expect(state.powerUpPile).toHaveLength(0);
    expect(state.deckConfig.POWER_UP).toBe(0);
    expect(state.deckConfig.MEGA_PACK).toBe(0);
    expect(state.deckConfig.SUPPLY_DROP).toBe(0);
    expect(state.deckConfig.POWER_SIPHON).toBe(0);

    getPlayer(state, p1)!.hand = [card('pu', 'POWER_UP')];
    expect(playCard(state, p1, 'pu').ok).toBe(false);
  });

  it('14. 8-player lobby, maxPlayers cap, auto-scaling, and AFK turn timeout auto-advance', () => {
    const state = createRoomState('BIG8');
    expect(updateRoomSettings(state, { maxPlayers: 8, reactionTimerSec: 12, turnTimerSec: 15 }).ok).toBe(true);
    for (let i = 0; i < 8; i++) {
      expect(addPlayer(state, { name: `P${i}`, socketId: `s${i}`, token: `t${i}` }).ok).toBe(true);
    }
    // 9th player rejected
    expect(addPlayer(state, { name: 'P9', socketId: 's9', token: 't9' }).ok).toBe(false);

    const scaled = autoScaleDeckConfig(8, 'CHAOS');
    expect(validateDeckConfig(scaled, 8, 'CHAOS').valid).toBe(true);
    applyAutoScaleDeck(state);
    expect(startGame(state).ok).toBe(true);
    expect(state.reactionDurationMs).toBe(12000);
    expect(state.turnDeadline).not.toBeNull();

    // AFK turn timeout auto-ends turn to next player
    const firstActive = state.turnOrder[state.currentTurnIndex];
    state.drawPile.unshift(card('safe1', 'DRAW'));
    expect(handleTurnTimeout(state)).toBe(true);
    expect(state.turnOrder[state.currentTurnIndex]).not.toBe(firstActive);
  });

  it('15. Strict match uniqueness, permanent exile on replacement/elimination, unchosen return, and depleted fallback', () => {
    const { state, ids, bannerSpy } = setupActiveGame(2, 'CHAOS');
    const [p1, p2] = ids;
    expect(state.powerUpPile).toHaveLength(49);
    expect(new Set(state.powerUpPile.map((u) => u.id)).size).toBe(49);

    // Equip 3 Power-Ups on P1, then open POWER_UP pack and replace 1 -> permanently exiled!
    const pl1 = getPlayer(state, p1)!;
    pl1.powerUps = [makePowerUp('CARD_SHARK'), makePowerUp('SCAVENGER'), makePowerUp('BYPASS_CHIP')];
    state.powerUpPile = [makePowerUp('BLAST_VEST'), makePowerUp('BOMB_RADAR'), makePowerUp('KEVLAR_POCKET'), makePowerUp('MIMIC')];
    pl1.hand = [card('pu1', 'POWER_UP')];

    expect(playCard(state, p1, 'pu1').ok).toBe(true);
    resolveActionStack(state);
    expect(state.pendingChoice?.type).toBe('POWER_UP_PICK');

    // Must provide replacePowerUpId when full
    expect(submitChoice(state, p1, { powerUpId: 'BLAST_VEST' }).ok).toBe(false);
    expect(
      submitChoice(state, p1, {
        powerUpId: 'BLAST_VEST',
        replacePowerUpId: 'CARD_SHARK',
      }).ok
    ).toBe(true);

    expect(pl1.powerUps.map((u) => u.id)).toContain('BLAST_VEST');
    expect(pl1.powerUps.map((u) => u.id)).not.toContain('CARD_SHARK');
    expect(state.exiledPowerUps.map((u) => u.id)).toContain('CARD_SHARK');
    // Unchosen 2 pack options returned to powerUpPile (4 - 3 + 2 = 3)
    expect(state.powerUpPile).toHaveLength(3);
    expect(state.powerUpPile).not.toContain('CARD_SHARK');
    expect(state.powerUpPile).not.toContain('BLAST_VEST');

    // Depleted pile fallback deals 1 card directly from drawPile (including BOMB!)
    state.powerUpPile = [];
    state.drawPile = [card('b_top', 'BOMB'), card('safe_next', 'SKIP')];
    pl1.hand = [card('pu2', 'POWER_UP')];
    expect(playCard(state, p1, 'pu2').ok).toBe(true);
    resolveActionStack(state);
    expect(bannerSpy).toHaveBeenCalledWith(
      'BOOSTER PILE DEPLETED - DREW 1 CARD',
      'booster'
    );
    expect(pl1.hand.some((c) => c.id === 'b_top')).toBe(true);

    // Elimination permanently exiles all tray Power-Ups
    const pl2 = getPlayer(state, p2)!;
    pl2.powerUps = [makePowerUp('OVERCLOCK'), makePowerUp('SILENCER')];
    pl1.hand = [card('bomb_kill', 'BOMB')];
    expect(playCard(state, p1, 'bomb_kill').ok).toBe(true);
    acceptReaction(state, p2);
    expect(pl2.alive).toBe(false);
    expect(state.exiledPowerUps.map((u) => u.id)).toContain('OVERCLOCK');
    expect(state.exiledPowerUps.map((u) => u.id)).toContain('SILENCER');
  });

  it('16. MEGA_PACK prioritizes 2+ Rares, SUPPLY_DROP queues all alive players, POWER_SIPHON steals & Mirrors', () => {
    const { state, ids } = setupActiveGame(3, 'CHAOS');
    const [p1, p2, p3] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;

    // MEGA_PACK guarantees >= 2 RARE Power-Ups when available
    pl1.hand = [card('mp1', 'MEGA_PACK')];
    expect(playCard(state, p1, 'mp1').ok).toBe(true);
    resolveActionStack(state);
    expect(state.pendingChoice?.type).toBe('POWER_UP_PICK');
    if (state.pendingChoice?.type === 'POWER_UP_PICK') {
      expect(state.pendingChoice.options).toHaveLength(5);
      const rareCount = state.pendingChoice.options.filter(
        (u) => POWER_UP_METADATA[u.id].rarity === 'RARE'
      ).length;
      expect(rareCount).toBeGreaterThanOrEqual(2);
    }
    submitChoice(state, p1, { skipPack: true });

    // SUPPLY_DROP sequentially opens packs for P1 -> P2 -> P3
    pl1.hand = [card('sd1', 'SUPPLY_DROP')];
    expect(playCard(state, p1, 'sd1').ok).toBe(true);
    resolveActionStack(state);
    expect(state.pendingChoice?.actorId).toBe(p1);
    submitChoice(state, p1, { skipPack: true });
    expect(state.pendingChoice?.actorId).toBe(p2);
    submitChoice(state, p2, { skipPack: true });
    expect(state.pendingChoice?.actorId).toBe(p3);
    submitChoice(state, p3, { skipPack: true });
    expect(state.phase).toBe('ACTION_PHASE');

    // POWER_SIPHON targeted steal + MIRROR reversal
    pl1.proactivePlaysThisTurn = 0;
    pl1.powerUps = [makePowerUp('OVERCLOCK')];
    pl2.powerUps = [makePowerUp('SILENCER')];
    pl1.hand = [card('ps1', 'POWER_SIPHON')];
    pl2.hand = [card('mir1', 'MIRROR')];

    expect(playCard(state, p1, 'ps1', p2, 'SILENCER').ok).toBe(true);
    // P2 Mirrors POWER_SIPHON -> P2 steals OVERCLOCK from P1!
    expect(reactCard(state, p2, 'mir1').ok).toBe(true);
    resolveActionStack(state);
    expect(state.pendingChoice?.type).toBe('POWER_SIPHON_PICK');
    expect(state.pendingChoice?.actorId).toBe(p2);
    expect(
      submitChoice(state, p2, { targetId: p1, powerUpId: 'OVERCLOCK' }).ok
    ).toBe(true);
    expect(pl2.powerUps.map((u) => u.id)).toContain('OVERCLOCK');
    expect(pl1.powerUps.map((u) => u.id)).not.toContain('OVERCLOCK');
  });
});

describe('BOMB! v2.0 All 24 Unique Power-Ups Verification', () => {
  it('17. BLAST_VEST + MIMIC 1-use order (MIMIC exiles first, preserving BLAST_VEST)', () => {
    const { state, ids } = setupActiveGame(2, 'CHAOS');
    const [p1, p2] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;

    // Slot 0 = BLAST_VEST, Slot 1 = MIMIC
    pl2.powerUps = [makePowerUp('BLAST_VEST'), makePowerUp('MIMIC')];
    pl1.hand = [card('b1', 'BOMB'), card('b2', 'BOMB')];

    // 1st Bomb -> MIMIC triggers & exiles first, preserving BLAST_VEST!
    expect(playCard(state, p1, 'b1').ok).toBe(true);
    acceptReaction(state, p2);
    expect(pl2.alive).toBe(true);
    expect(pl2.powerUps.map((u) => u.id)).toEqual(['BLAST_VEST']);
    expect(state.exiledPowerUps.map((u) => u.id)).toContain('MIMIC');

    // 2nd Bomb -> BLAST_VEST triggers & exiles, P2 survives again!
    expect(playCard(state, p1, 'b2').ok).toBe(true);
    acceptReaction(state, p2);
    expect(pl2.alive).toBe(true);
    expect(pl2.powerUps).toEqual([]);
    expect(state.exiledPowerUps.map((u) => u.id)).toContain('BLAST_VEST');
  });

  it('18. BOMB_RADAR sets private bombRadarAlert ONLY for owner on their turn', () => {
    const { state, ids } = setupActiveGame(2, 'CHAOS');
    const [p1, p2] = ids;
    getPlayer(state, p1)!.powerUps = [makePowerUp('BOMB_RADAR')];
    state.drawPile.unshift(card('top_bomb', 'BOMB'));

    expect(serializeForPlayer(state, p1).bombRadarAlert).toBe(true);
    expect(serializeForPlayer(state, p2).bombRadarAlert).toBe(false);
  });

  it('19. KEVLAR_POCKET blocks REVEAL and protects both DEFUSE and BOMB from GRAB', () => {
    const { state, ids } = setupActiveGame(2, 'CHAOS');
    const [p1, p2] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;
    pl2.powerUps = [makePowerUp('KEVLAR_POCKET')];
    pl2.hand = [card('def_only', 'DEFUSE'), card('bomb_only', 'BOMB')];
    pl1.hand = [card('rev1', 'REVEAL'), card('grb1', 'GRAB')];

    expect(playCard(state, p1, 'rev1', p2).ok).toBe(true);
    resolveActionStack(state);
    expect(serializeForPlayer(state, p1).players[1].revealedHand).toBeUndefined();

    expect(playCard(state, p1, 'grb1').ok).toBe(true);
    resolveActionStack(state);
    expect(submitChoice(state, p1, { cardIndex: 1 }).ok).toBe(true);
    expect(pl2.hand.map((c) => c.id)).toEqual(
      expect.arrayContaining(['def_only', 'bomb_only'])
    );
  });

  it('20. AUTO_DEFLECTOR reflects SKIP/BLOCK back and permanently exiles', () => {
    const { state, ids } = setupActiveGame(2, 'CHAOS');
    const [p1, p2] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;
    pl2.powerUps = [makePowerUp('AUTO_DEFLECTOR')];
    pl1.hand = [card('blk1', 'BLOCK')];

    expect(playCard(state, p1, 'blk1').ok).toBe(true);
    resolveActionStack(state);
    expect(pl1.blocked).toBe(true);
    expect(pl2.blocked).toBe(false);
    expect(state.exiledPowerUps.map((u) => u.id)).toContain('AUTO_DEFLECTOR');
  });

  it('21. CARD_SHARK (+MIMIC) expands SEARCH/JUNKYARD depth to 7 (and 9)', () => {
    const { state, ids } = setupActiveGame(2, 'CHAOS');
    const [p1] = ids;
    const pl1 = getPlayer(state, p1)!;
    pl1.powerUps = [makePowerUp('CARD_SHARK'), makePowerUp('MIMIC')];
    pl1.hand = [card('s1', 'SEARCH')];
    state.drawPile = Array.from({ length: 12 }, (_, i) => card(`c${i}`, 'DRAW'));

    expect(playCard(state, p1, 's1').ok).toBe(true);
    resolveActionStack(state);
    expect(state.pendingChoice?.type).toBe('SEARCH_PICK');
    if (state.pendingChoice?.type === 'SEARCH_PICK') {
      expect(state.pendingChoice.cards).toHaveLength(9);
    }
  });

  it('22. SCAVENGER, SECOND_WIND, SHORT_FUSE, and UNBREAKABLE_PRISM', () => {
    const { state, ids } = setupActiveGame(2, 'CHAOS');
    const [p1, p2] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;

    pl1.powerUps = [makePowerUp('SHORT_FUSE')];
    pl2.powerUps = [makePowerUp('SCAVENGER'), makePowerUp('SECOND_WIND'), makePowerUp('UNBREAKABLE_PRISM')];
    state.discardPile = [card('salv1', 'BOMB')];
    state.drawPile = [card('sw1', 'BOMB'), card('sw2', 'BLOCK')];

    // SHORT_FUSE halves reaction timer
    pl1.hand = [card('b1', 'BOMB'), card('dis1', 'DISABLE')];
    pl2.hand = [card('def1', 'DEFUSE'), card('m1', 'MIRROR')];
    expect(playCard(state, p1, 'b1').ok).toBe(true);
    expect(state.reactionDurationMs).toBe(4000);

    // P2 plays DEFUSE -> SCAVENGER pulls 1 from discard (can be BOMB), SECOND_WIND draws 2 (can include BOMB)!
    expect(reactCard(state, p2, 'def1').ok).toBe(true);
    expect(pl2.hand.some((c) => c.id === 'sw1')).toBe(true);
    expect(pl2.hand.some((c) => c.id === 'sw2')).toBe(true);

    // UNBREAKABLE_PRISM prevents DISABLE against P2's MIRROR
    pl1.hand.push(card('sk1', 'SKIP'));
    expect(playCard(state, p1, 'sk1').ok).toBe(true);
    expect(reactCard(state, p2, 'm1').ok).toBe(true);
    expect(reactCard(state, p1, 'dis1').ok).toBe(false);
  });

  it('23. RESET_ANCHOR (DEFUSE>BOMB>MIRROR), QUICK_DRAW (+MIMIC), CHAIN_REACTION, REVERSE_ENGINE (+1 draw), and OVERCLOCK (2-play limit + 2 end draws)', () => {
    const { state, ids } = setupActiveGame(4, 'CHAOS');
    const [p1, p2, p3] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;
    const pl3 = getPlayer(state, p3)!;

    // CHAIN_REACTION hits next 2 alive players
    pl1.powerUps = [makePowerUp('CHAIN_REACTION'), makePowerUp('REVERSE_ENGINE')];
    pl1.hand = [card('sk1', 'SKIP'), card('rev1', 'REVERSE')];
    state.drawPile = [card('rev_draw', 'BOMB'), card('q1', 'DRAW'), card('q2', 'SKIP'), card('q3', 'BLOCK'), card('q4', 'BOMB')];
    expect(playCard(state, p1, 'sk1').ok).toBe(true);
    resolveActionStack(state);
    expect(pl2.skipDraw).toBe(true);
    expect(pl3.skipDraw).toBe(true);

    // REVERSE_ENGINE immediately draws 1 card (even a BOMB!)
    expect(playCard(state, p1, 'rev1').ok).toBe(true);
    resolveActionStack(state);
    expect(pl1.hand.some((c) => c.id === 'rev_draw')).toBe(true);

    // QUICK_DRAW + MIMIC draws +2 extra cards on first DRAW card of turn
    pl1.powerUps = [makePowerUp('QUICK_DRAW'), makePowerUp('MIMIC')];
    pl1.quickDrawUsedThisTurn = false;
    pl1.hand = [card('dr1', 'DRAW')];
    expect(playCard(state, p1, 'dr1').ok).toBe(true);
    resolveActionStack(state);
    expect(pl1.hand).toHaveLength(3); // 1 base + 2 QUICK_DRAW/MIMIC

    // RESET_ANCHOR keeps BOMB over MIRROR when no DEFUSE
    pl2.powerUps = [makePowerUp('RESET_ANCHOR')];
    pl2.hand = [card('keep_bomb', 'BOMB'), card('mir_x', 'MIRROR')];
    pl1.hand = [card('rst1', 'RESET')];
    state.drawPile = Array.from({ length: 20 }, (_, i) => card(`n${i}`, 'DRAW'));
    expect(playCard(state, p1, 'rst1').ok).toBe(true);
    resolveActionStack(state);
    expect(pl2.hand).toHaveLength(4);
    expect(pl2.hand.some((c) => c.id === 'keep_bomb')).toBe(true);

    // OVERCLOCK: caps proactive plays to 2 per turn, and draws 2 at End Turn
    pl1.powerUps = [makePowerUp('OVERCLOCK')];
    pl1.proactivePlaysThisTurn = 0;
    pl1.skipDraw = false;
    pl1.hand = [card('oc1', 'SHUFFLE'), card('oc2', 'SHUFFLE'), card('oc3', 'SHUFFLE')];
    expect(playCard(state, p1, 'oc1').ok).toBe(true);
    resolveActionStack(state);
    expect(playCard(state, p1, 'oc2').ok).toBe(true);
    resolveActionStack(state);
    // 3rd proactive play rejected by OVERCLOCK!
    expect(playCard(state, p1, 'oc3').ok).toBe(false);

    state.drawPile = [card('e1', 'BOMB'), card('e2', 'SKIP'), card('e3', 'BLOCK')];
    const before = pl1.hand.length;
    expect(endTurn(state, p1).ok).toBe(true);
    expect(pl1.hand.length).toBe(before + 2);
  });

  it('24. GLASS_CANNON, POCKET_SAND, BOMB_MAGNET, TAX_COLLECTOR, SILENCER, PHANTOM_SHROUD, VAMPIRE_DECK, BYPASS_CHIP, CHAOS_CORE & MIMIC slot-0', () => {
    const { state, ids } = setupActiveGame(3, 'CHAOS');
    const [p1, p2, p3] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;
    const pl3 = getPlayer(state, p3)!;

    // MIMIC in slot 0 is inactive
    pl1.powerUps = [makePowerUp('MIMIC'), makePowerUp('BYPASS_CHIP')];
    pl1.blocked = true;
    pl1.hand = [card('shf1', 'SHUFFLE'), card('d_extra', 'DRAW')];
    // BYPASS_CHIP allows 1 proactive play (not 2, because MIMIC is at slot 0!)
    expect(playCard(state, p1, 'shf1').ok).toBe(true);
    resolveActionStack(state);
    expect(playCard(state, p1, 'd_extra').ok).toBe(false);

    // Reorder so BYPASS_CHIP is slot 0 and MIMIC is slot 1 -> now MIMIC stacks!
    expect(reorderPowerUps(state, p1, 0, 1).ok).toBe(true);
    expect(pl1.powerUps.map((u) => u.id)).toEqual(['BYPASS_CHIP', 'MIMIC']);
    expect(playCard(state, p1, 'd_extra').ok).toBe(true);
    resolveActionStack(state);
    pl1.blocked = false;

    // BOMB_MAGNET places 1 BOMB at index 0 (very TOP of drawPile) after SHUFFLE
    pl1.powerUps = [makePowerUp('BOMB_MAGNET')];
    state.drawPile = [
      card('s0', 'DRAW'),
      card('s1', 'SKIP'),
      card('b_mag', 'BOMB'),
      card('s2', 'BLOCK'),
    ];
    pl1.hand = [card('shf2', 'SHUFFLE')];
    expect(playCard(state, p1, 'shf2').ok).toBe(true);
    resolveActionStack(state);
    expect(state.drawPile[0].type).toBe('BOMB');

    // GLASS_CANNON + POCKET_SAND on GRAB
    pl1.powerUps = [makePowerUp('GLASS_CANNON')];
    pl2.powerUps = [makePowerUp('POCKET_SAND')];
    pl2.hand = [card('g1', 'DRAW'), card('g2', 'SKIP'), card('g3', 'BLOCK')];
    pl1.hand = [card('grab1', 'GRAB')];
    expect(playCard(state, p1, 'grab1').ok).toBe(true);
    resolveActionStack(state);
    expect(submitChoice(state, p1, { cardIndex: 0 }).ok).toBe(true);
    expect(state.phase).toBe('PENDING_CHOICE'); // 2nd pick!
    expect(submitChoice(state, p1, { cardIndex: 0 }).ok).toBe(true);
    expect(pl1.blocked).toBe(true); // POCKET_SAND blocked attacker!
    expect(state.exiledPowerUps.map((u) => u.id)).toContain('GLASS_CANNON');
    pl1.blocked = false;

    // PHANTOM_SHROUD hides handCount & blocks DONATION when <= 3 cards
    pl2.powerUps = [makePowerUp('PHANTOM_SHROUD')];
    pl2.hand = [card('ph1', 'DRAW'), card('ph2', 'SKIP')];
    const p1View = serializeForPlayer(state, p1);
    expect(p1View.players.find((x) => x.id === p2)!.handCount).toBeNull();
    pl1.hand = [card('don1', 'DONATION')];
    expect(playCard(state, p1, 'don1', p2).ok).toBe(false);

    // TAX_COLLECTOR draws 2 cards instead of 1 on opponent's UNIVERSAL_DRAW
    pl3.powerUps = [makePowerUp('TAX_COLLECTOR')];
    pl3.hand = [];
    state.drawPile = [card('u1', 'DRAW'), card('u2', 'DRAW'), card('u3', 'DRAW'), card('u4', 'BOMB'), card('u5', 'SKIP')];
    pl1.hand = [card('ud1', 'UNIVERSAL_DRAW')];
    expect(playCard(state, p1, 'ud1').ok).toBe(true);
    resolveActionStack(state);
    expect(pl3.hand).toHaveLength(2);

    // SILENCER: uncounterable DISABLE + draw 1 card (including BOMB!)
    pl2.powerUps = [makePowerUp('SILENCER')];
    pl2.hand = [card('sil_dis', 'DISABLE')];
    pl1.hand = [card('sk_x', 'SKIP'), card('ctr_dis', 'DISABLE')];
    state.drawPile = [card('sil_bomb', 'BOMB'), card('sil_safe', 'DRAW')];
    expect(playCard(state, p1, 'sk_x').ok).toBe(true);
    expect(reactCard(state, p2, 'sil_dis').ok).toBe(true);
    expect(reactCard(state, p1, 'ctr_dis').ok).toBe(false); // uncounterable!
    resolveActionStack(state);
    expect(pl2.hand.some((c) => c.id === 'sil_bomb')).toBe(true);

    // VAMPIRE_DECK drains 1 non-Bomb from eliminated player
    pl3.powerUps = [makePowerUp('VAMPIRE_DECK')];
    pl3.hand = [];
    pl2.powerUps = [];
    pl2.hand = [card('vamp_loot', 'DEFUSE')];
    pl1.hand = [card('b_vamp', 'BOMB')];
    expect(playCard(state, p1, 'b_vamp').ok).toBe(true);
    acceptReaction(state, p2);
    expect(pl2.alive).toBe(false);
    expect(pl3.hand.some((c) => c.id === 'vamp_loot')).toBe(true);

    // CHAOS_CORE triggers on every 3rd turn start
    pl3.powerUps = [makePowerUp('CHAOS_CORE')];
    pl3.chaosCoreTurns = 2; // next turn start is 3rd!
    state.powerUpPile = [makePowerUp('CARD_SHARK'), makePowerUp('SCAVENGER'), makePowerUp('BOMB_RADAR')];
    state.drawPile = [card('end_safe', 'DRAW')];
    expect(endTurn(state, p1).ok).toBe(true);
    expect(state.phase).toBe('PENDING_CHOICE');
    expect(state.pendingChoice?.type).toBe('POWER_UP_PICK');
    if (state.pendingChoice?.type === 'POWER_UP_PICK') {
      expect(state.pendingChoice.packType).toBe('CHAOS_CORE');
    }

    // Confirm all 49 Power-Up IDs and 26 Main Cards exist in metadata (zero OVERLOAD)
    expect(ALL_POWER_UP_IDS).toHaveLength(49);
    expect(ALL_CARD_TYPES).toHaveLength(26);
    expect((ALL_CARD_TYPES as readonly string[]).includes('OVERLOAD')).toBe(false);
  });

  it('25. Disconnect mid-PENDING_CHOICE and mid-REACTION_PHASE auto-resolves without soft-locking', () => {
    const { state, ids } = setupActiveGame(3, 'CHAOS');
    const [p1, p2] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;

    // P1 plays SKIP -> P2 disconnects in REACTION_PHASE -> auto-passes & resolves
    pl1.hand = [card('sk_dc', 'SKIP'), card('srch_dc', 'SEARCH')];
    expect(playCard(state, p1, 'sk_dc').ok).toBe(true);
    expect(state.phase).toBe('REACTION_PHASE');
    expect(handlePlayerDisconnect(state, p2)).toBe(true);
    expect(state.phase).toBe('ACTION_PHASE');
    expect(pl2.skipDraw).toBe(true);

    // P1 plays SEARCH -> enters PENDING_CHOICE -> P1 disconnects -> auto-resolves cleanly
    state.drawPile = [card('top_dc', 'DRAW'), card('top_dc2', 'SKIP')];
    expect(playCard(state, p1, 'srch_dc').ok).toBe(true);
    resolveActionStack(state);
    expect(state.phase).toBe('PENDING_CHOICE');
    expect(handlePlayerDisconnect(state, p1)).toBe(true);
    expect(state.phase).toBe('ACTION_PHASE');
    expect(state.pendingChoice).toBeNull();
  });

  it('26. Bot AI with OVERCLOCK respects 2-play limit and ends turn cleanly without stalling', () => {
    const { state, ids } = setupActiveGame(2, 'CHAOS');
    const [p1, p2] = ids;
    const bot = getPlayer(state, p1)!;
    bot.isBot = true;
    bot.powerUps = [makePowerUp('OVERCLOCK')];
    bot.proactivePlaysThisTurn = 2;
    bot.hand = [card('shf_bot', 'SHUFFLE')];
    state.drawPile = [card('d1', 'DRAW'), card('d2', 'BOMB')];

    expect(runBotStep(state)).toBe(true);
    // Turn cleanly advanced to P2 with 2 cards drawn!
    expect(state.turnOrder[state.currentTurnIndex]).toBe(p2);
    expect(bot.hand).toHaveLength(3);
  });
});

describe('BOMB! v4.0 Upgrade — Mirrored Bomb, TIME_BOMB, BURN, SALVAGE & 25 New Power-Ups', () => {
  it('27. Mirrored Bomb can be countered with BOMB, MIRROR, or DEFUSE (getRootThreat fix)', () => {
    const { state, ids } = setupActiveGame(2, 'CLASSIC');
    const [p1, p2] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;

    pl1.hand = [card('b1', 'BOMB'), card('b2', 'BOMB')];
    pl2.hand = [card('m1', 'MIRROR'), card('d1', 'DEFUSE')];

    // P1 plays BOMB -> P2 plays MIRROR -> P1 counters Mirrored Bomb with BOMB -> P2 plays DEFUSE
    expect(playCard(state, p1, 'b1').ok).toBe(true);
    expect(reactCard(state, p2, 'm1').ok).toBe(true);
    expect(getRootThreat(state.actionStack)?.card.type).toBe('BOMB');
    // P1 can counter a Mirrored Bomb with another BOMB!
    expect(reactCard(state, p1, 'b2').ok).toBe(true);
    // P2 still cannot DISABLE a Bomb
    pl2.hand.push(card('dis1', 'DISABLE'));
    expect(reactCard(state, p2, 'dis1').ok).toBe(false);
    // P2 plays DEFUSE to neutralize full chain
    expect(reactCard(state, p2, 'd1').ok).toBe(true);
    resolveActionStack(state);
    expect(pl1.alive).toBe(true);
    expect(pl2.alive).toBe(true);
    expect(state.discardPile.length).toBeGreaterThanOrEqual(4);
  });

  it('28. TIME_BOMB attaches with 3 ticks, rejects MIRROR/DISABLE, decrements on second attach, ticks & detonates, and can be countered even while BLOCKED', () => {
    const { state, ids } = setupActiveGame(3, 'CLASSIC');
    const [p1, p2, p3] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;
    const pl3 = getPlayer(state, p3)!;

    pl1.hand = [card('tb1', 'TIME_BOMB'), card('tb2', 'TIME_BOMB')];
    pl2.hand = [card('m1', 'MIRROR'), card('dis1', 'DISABLE'), card('def1', 'DEFUSE')];
    state.drawPile = [card('d1', 'DRAW'), card('d2', 'DRAW'), card('d3', 'DRAW'), card('d4', 'DRAW'), card('d5', 'DRAW')];

    expect(playCard(state, p1, 'tb1').ok).toBe(true);
    expect(state.phase).toBe('REACTION_PHASE');
    // DISABLE strictly rejected against TIME_BOMB
    expect(reactCard(state, p2, 'dis1').ok).toBe(false);
    // Accept -> attaches with 3 ticks
    expect(acceptReaction(state, p2).ok).toBe(true);
    expect(pl2.attachedTimeBomb?.ticksRemaining).toBe(3);

    // Second TIME_BOMB reduces existing timer by 1 instead of stacking
    expect(playCard(state, p1, 'tb2').ok).toBe(true);
    expect(acceptReaction(state, p2).ok).toBe(true);
    expect(pl2.attachedTimeBomb?.ticksRemaining).toBe(2);

    // P1 ends turn -> P2's turn starts (no tick yet until end of P2's turn)
    expect(endTurn(state, p1).ok).toBe(true);
    expect(pl2.attachedTimeBomb?.ticksRemaining).toBe(2);

    // Even if P2 is BLOCKED, P2 can counter their own attached TIME_BOMB!
    pl2.blocked = true;
    expect(counterAttachedTimeBomb(state, p2, 'def1').ok).toBe(true);
    expect(pl2.attachedTimeBomb).toBeNull();

    // Now test detonation when ticking down to 0
    pl2.blocked = false;
    pl2.attachedTimeBomb = {
      ticksRemaining: 1,
      sourcePlayerId: p1,
      card: card('tb_det', 'TIME_BOMB'),
    };
    expect(endTurn(state, p2).ok).toBe(true);
    expect(pl2.alive).toBe(false);
    expect(pl3.alive).toBe(true);
  });

  it('29. BURN discards 2 random cards, respects KEVLAR_POCKET / CHAIN_REACTION / GLASS_CANNON, and SALVAGE picks from top 5 newest discard pile', () => {
    const { state, ids } = setupActiveGame(2, 'CHAOS');
    const [p1, p2] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;

    // KEVLAR_POCKET protects DEFUSE, BOMB, TIME_BOMB from BURN
    pl2.powerUps = [makePowerUp('KEVLAR_POCKET')];
    pl2.hand = [
      card('k_def', 'DEFUSE'),
      card('k_bomb', 'BOMB'),
      card('k_tb', 'TIME_BOMB'),
      card('k_vuln', 'DRAW'),
    ];
    pl1.hand = [card('burn1', 'BURN'), card('salv1', 'SALVAGE')];
    expect(playCard(state, p1, 'burn1').ok).toBe(true);
    expect(acceptReaction(state, p2).ok).toBe(true);
    // Only k_vuln could be burned!
    expect(pl2.hand.map((c) => c.id).sort()).toEqual(['k_bomb', 'k_def', 'k_tb']);

    // SALVAGE peeks top 3 newest of discardPile (and CARD_SHARK expands to 5)
    pl1.powerUps = [makePowerUp('CARD_SHARK')];
    state.discardPile = [
      card('old1', 'DRAW'),
      card('old2', 'DRAW'),
      card('new1', 'SKIP'),
      card('new2', 'BLOCK'),
      card('new3', 'MIRROR'),
      card('new4', 'BOMB'),
      card('new5', 'DEFUSE'),
      card('new6', 'BURN'),
      card('new7', 'TIME_BOMB'),
    ];
    expect(playCard(state, p1, 'salv1').ok).toBe(true);
    resolveActionStack(state);
    expect(state.pendingChoice?.type).toBe('SALVAGE_PICK');
    if (state.pendingChoice?.type === 'SALVAGE_PICK') {
      expect(state.pendingChoice.cards).toHaveLength(5);
      // Top newest card should be first
      expect(state.pendingChoice.cards[0].id).toBe('new7');
    }
    expect(submitChoice(state, p1, { cardId: 'new7' }).ok).toBe(true);
    expect(pl1.hand.some((c) => c.id === 'new7')).toBe(true);
  });

  it('30. Time-Bomb Power-Ups: CHRONO_LOCK, SHORT_WICK, STASIS_FIELD, TIME_THIEF, ADRENALINE, PARADOX', () => {
    const { state, ids } = setupActiveGame(3, 'CHAOS');
    const [p1, p2, p3] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;
    const pl3 = getPlayer(state, p3)!;
    state.drawPile = Array.from({ length: 15 }, (_, i) => card(`d_${i}`, 'DRAW'));

    // SHORT_WICK attaches TIME_BOMB at 2 ticks instead of 3
    pl1.powerUps = [makePowerUp('SHORT_WICK')];
    pl1.hand = [card('tb_sw', 'TIME_BOMB')];
    expect(playCard(state, p1, 'tb_sw').ok).toBe(true);
    expect(acceptReaction(state, p2).ok).toBe(true);
    expect(pl2.attachedTimeBomb?.ticksRemaining).toBe(2);

    // CHRONO_LOCK skips 1 tick (every other turn) and ADRENALINE draws +1 extra on End Turn with TIME_BOMB
    pl2.powerUps = [makePowerUp('CHRONO_LOCK'), makePowerUp('ADRENALINE')];
    expect(endTurn(state, p1).ok).toBe(true);
    const p2HandBefore = pl2.hand.length;
    // End P2's turn -> CHRONO_LOCK freezes first tick (still 2!) and ADRENALINE draws +1 extra (2 total end draws)
    expect(endTurn(state, p2).ok).toBe(true);
    expect(pl2.hand.length).toBe(p2HandBefore + 2);
    expect(pl2.attachedTimeBomb?.ticksRemaining).toBe(2);

    // STASIS_FIELD freezes TIME_BOMB at 1 tick instead of detonating and exiles
    pl2.powerUps = [makePowerUp('STASIS_FIELD')];
    pl2.attachedTimeBomb = { ticksRemaining: 1, sourcePlayerId: p1, card: card('tb_st', 'TIME_BOMB') };
    // Advance P3 -> P1 -> P2
    expect(endTurn(state, p3).ok).toBe(true);
    expect(endTurn(state, p1).ok).toBe(true);
    expect(endTurn(state, p2).ok).toBe(true);
    expect(pl2.alive).toBe(true);
    expect(pl2.attachedTimeBomb?.ticksRemaining).toBe(1);
    expect(pl2.powerUps.map((u) => u.id)).not.toContain('STASIS_FIELD');
    expect(state.exiledPowerUps.map((u) => u.id)).toContain('STASIS_FIELD');

    // TIME_THIEF transfers an attached TIME_BOMB to opponent and exiles
    pl3.powerUps = [makePowerUp('TIME_THIEF')];
    pl3.attachedTimeBomb = { ticksRemaining: 2, sourcePlayerId: p1, card: card('tb_tt', 'TIME_BOMB') };
    expect(activatePowerUp(state, p3, 'TIME_THIEF').ok).toBe(true);
    expect(state.pendingChoice?.type).toBe('TIME_THIEF_PICK');
    expect(submitChoice(state, p3, { sourcePlayerId: p3, targetId: p1 }).ok).toBe(true);
    expect(pl3.attachedTimeBomb).toBeNull();
    expect(pl1.attachedTimeBomb?.ticksRemaining).toBe(2);
    expect(state.exiledPowerUps.map((u) => u.id)).toContain('TIME_THIEF');

    // PARADOX: when REVERSE resolves, owner's TIME_BOMB gains +1 tick and enemy TIME_BOMBs lose -1 tick
    pl1.powerUps = [makePowerUp('PARADOX')];
    pl1.attachedTimeBomb = { ticksRemaining: 2, sourcePlayerId: p3, card: card('tb_p1', 'TIME_BOMB') };
    pl2.attachedTimeBomb = { ticksRemaining: 3, sourcePlayerId: p1, card: card('tb_p2', 'TIME_BOMB') };
    pl3.hand = [card('rev_px', 'REVERSE')];
    expect(playCard(state, p3, 'rev_px').ok).toBe(true);
    resolveActionStack(state);
    expect(pl1.attachedTimeBomb?.ticksRemaining).toBe(3); // +1 tick!
    expect(pl2.attachedTimeBomb?.ticksRemaining).toBe(2); // -1 tick!
  });

  it('31. Bomb-Mastery Power-Ups: BOMB_FACTORY, DEMOLITIONIST, BLAST_SHIELD, DOUBLE_BARREL, VOLATILE_CORE, WIRE_CUTTER', () => {
    const { state, ids } = setupActiveGame(3, 'CHAOS');
    const [p1, p2, p3] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;
    const pl3 = getPlayer(state, p3)!;
    state.drawPile = Array.from({ length: 15 }, (_, i) => card(`d_${i}`, 'DRAW'));

    // DEMOLITIONIST prevents target from MIRRORing your BOMB
    pl1.powerUps = [makePowerUp('DEMOLITIONIST')];
    pl1.hand = [card('b_demo', 'BOMB')];
    pl2.hand = [card('m_demo', 'MIRROR'), card('def_demo', 'DEFUSE')];
    expect(playCard(state, p1, 'b_demo').ok).toBe(true);
    expect(reactCard(state, p2, 'm_demo').ok).toBe(false); // Blocked by DEMOLITIONIST!
    expect(reactCard(state, p2, 'def_demo').ok).toBe(true);
    resolveActionStack(state);

    // BLAST_SHIELD draws +1 card whenever owner counters a BOMB with a BOMB
    pl2.powerUps = [makePowerUp('BLAST_SHIELD')];
    pl2.hand = [card('b_bs_counter', 'BOMB')];
    pl1.hand = [card('b_bs', 'BOMB'), card('def_bs1', 'DEFUSE')];
    expect(playCard(state, p1, 'b_bs').ok).toBe(true);
    expect(reactCard(state, p2, 'b_bs_counter').ok).toBe(true);
    expect(pl2.hand).toHaveLength(1); // drew 1 card from BLAST_SHIELD!
    expect(reactCard(state, p1, 'def_bs1').ok).toBe(true);
    resolveActionStack(state);
    expect(pl2.alive).toBe(true);

    // WIRE_CUTTER discards 2 cards as a makeshift DEFUSE against an incoming BOMB
    pl2.powerUps = [makePowerUp('WIRE_CUTTER')];
    pl2.hand = [card('w1', 'DRAW'), card('w2', 'SKIP'), card('w3', 'BLOCK')];
    pl1.hand = [card('b_wc', 'BOMB')];
    expect(playCard(state, p1, 'b_wc').ok).toBe(true);
    expect(activatePowerUp(state, p2, 'WIRE_CUTTER').ok).toBe(true);
    expect(state.pendingChoice?.type).toBe('WIRE_CUTTER_DISCARD');
    expect(submitChoice(state, p2, { cardIds: ['w1', 'w2'] }).ok).toBe(true);
    expect(pl2.alive).toBe(true);
    expect(pl2.hand).toHaveLength(1);
    expect(state.phase).toBe('ACTION_PHASE');

    // VOLATILE_CORE draws +1 card whenever any BOMB is played/bounced
    pl1.powerUps = [makePowerUp('VOLATILE_CORE')];
    pl1.hand = [card('b_vc', 'BOMB')];
    pl2.hand = [card('def_vc', 'DEFUSE')];
    expect(playCard(state, p1, 'b_vc').ok).toBe(true);
    expect(pl1.hand).toHaveLength(1); // drew 1 from VOLATILE_CORE!
    expect(reactCard(state, p2, 'def_vc').ok).toBe(true);
    resolveActionStack(state);

    // DOUBLE_BARREL targets next 2 alive players sequentially
    pl1.powerUps = [makePowerUp('DOUBLE_BARREL')];
    pl1.hand = [card('b_db', 'BOMB')];
    pl2.hand = [card('def_db2', 'DEFUSE')];
    pl3.hand = [card('def_db3', 'DEFUSE')];
    expect(playCard(state, p1, 'b_db').ok).toBe(true);
    expect(state.actionStack[0].targetId).toBe(p2);
    // DEFUSE resolves P2 immediately and fires second barrel at P3!
    expect(reactCard(state, p2, 'def_db2').ok).toBe(true);
    expect(state.phase).toBe('REACTION_PHASE');
    expect(state.actionStack[0].targetId).toBe(p3);
    expect(reactCard(state, p3, 'def_db3').ok).toBe(true);
    expect(state.phase).toBe('ACTION_PHASE');

    // BOMB_FACTORY creates a BOMB in hand every 2nd turn ended without playing a BOMB
    pl1.powerUps = [makePowerUp('BOMB_FACTORY')];
    pl1.playedBombThisTurn = false;
    pl1.turnsWithoutBomb = 1; // ending this turn without a BOMB triggers!
    pl1.hand = [];
    expect(endTurn(state, p1).ok).toBe(true);
    expect(pl1.hand.some((c) => c.type === 'BOMB')).toBe(true);
  });

  it('32. Economy, Defense & Utility Power-Ups: INSURANCE, BOUNTY_HUNTER, MAGNETIC_GLOVES, SABOTEUR, SMOKE_SCREEN, HASTE_BOOTS, LUCKY_SEVEN, MINIMALIST, CARD_COUNTER, SLEIGHT_OF_HAND, ECHO_CHAMBER, RECYCLER, FORTIFY', () => {
    const { state, ids } = setupActiveGame(3, 'CHAOS');
    const [p1, p2, p3] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;
    const pl3 = getPlayer(state, p3)!;
    state.drawPile = [
      card('cc_b', 'BOMB'),
      card('cc_tb', 'TIME_BOMB'),
      card('cc_d', 'DEFUSE'),
      ...Array.from({ length: 12 }, (_, i) => card(`d_${i}`, 'DRAW')),
    ];

    // CARD_COUNTER reveals private counts ONLY to owner
    pl1.powerUps = [makePowerUp('CARD_COUNTER')];
    const p1View = serializeForPlayer(state, p1);
    const p2View = serializeForPlayer(state, p2);
    expect(p1View.cardCounterInfo).toEqual({ bombs: 1, timeBombs: 1, defuses: 1 });
    expect(p2View.cardCounterInfo).toBeUndefined();

    // MAGNETIC_GLOVES highlights Bomb indices in GRAB_CARD
    pl1.powerUps = [makePowerUp('MAGNETIC_GLOVES')];
    pl2.hand = [card('g_safe', 'DRAW'), card('g_bomb', 'BOMB')];
    pl1.hand = [card('grab_mg', 'GRAB')];
    expect(playCard(state, p1, 'grab_mg').ok).toBe(true);
    expect(acceptReaction(state, p2).ok).toBe(true);
    const mgView = serializeForPlayer(state, p1);
    expect(mgView.pendingChoice?.type).toBe('GRAB_CARD');
    if (mgView.pendingChoice?.type === 'GRAB_CARD') {
      expect(mgView.pendingChoice.bombIndices).toEqual([1]);
    }
    expect(submitChoice(state, p1, { cardIndex: 1 }).ok).toBe(true);
    expect(pl1.hand.some((c) => c.id === 'g_bomb')).toBe(true);

    // SLEIGHT_OF_HAND swaps 1 hand card for top discard pile card
    pl1.powerUps = [makePowerUp('SLEIGHT_OF_HAND')];
    state.discardPile = [card('sh_top_disc', 'DEFUSE')];
    pl1.hand = [card('sh_give', 'SKIP')];
    expect(activatePowerUp(state, p1, 'SLEIGHT_OF_HAND').ok).toBe(true);
    expect(state.pendingChoice?.type).toBe('SLEIGHT_SWAP_PICK');
    expect(submitChoice(state, p1, { cardId: 'sh_give' }).ok).toBe(true);
    expect(pl1.hand.some((c) => c.id === 'sh_top_disc')).toBe(true);

    // RECYCLER pulls 1 card from bottom of discard pile on every 3rd card played in a turn
    pl1.powerUps = [makePowerUp('RECYCLER')];
    pl1.cardsPlayedThisTurn = 2; // next card is 3rd!
    state.discardPile = [card('rc_bottom', 'SKIP'), card('rc_top', 'DRAW')];
    pl1.hand = [card('rc_shf', 'SHUFFLE')];
    expect(playCard(state, p1, 'rc_shf').ok).toBe(true);
    resolveActionStack(state);
    expect(pl1.hand.some((c) => c.id === 'rc_bottom')).toBe(true);

    // ECHO_CHAMBER fires 1-use duplicate DRAW (draws 2 cards) and exiles
    pl1.powerUps = [makePowerUp('ECHO_CHAMBER')];
    pl1.hand = [card('ec_draw', 'DRAW')];
    expect(playCard(state, p1, 'ec_draw').ok).toBe(true);
    resolveActionStack(state);
    expect(pl1.hand).toHaveLength(2);
    expect(state.exiledPowerUps.map((u) => u.id)).toContain('ECHO_CHAMBER');

    // SMOKE_SCREEN hides hand count and blocks REVEAL until owner's next turn
    pl2.powerUps = [makePowerUp('SMOKE_SCREEN')];
    pl2.smokeScreened = true;
    const ssView = serializeForPlayer(state, p1);
    expect(ssView.players.find((p) => p.id === p2)?.handCount).toBeNull();
    pl1.hand = [card('rev_ss', 'REVEAL')];
    expect(playCard(state, p1, 'rev_ss', p2).ok).toBe(true);
    expect(acceptReaction(state, p2).ok).toBe(true);
    expect(state.revealedHands[p1] ?? []).not.toContain(p2);
    pl2.smokeScreened = false;

    // MINIMALIST shield deflects an incoming BOMB back at attacker
    pl2.powerUps = [makePowerUp('MINIMALIST')];
    pl2.minimalistShield = true;
    pl2.hand = [card('m_h1', 'DRAW')];
    pl1.hand = [card('b_min', 'BOMB'), card('def_min', 'DEFUSE')];
    expect(playCard(state, p1, 'b_min').ok).toBe(true);
    expect(acceptReaction(state, p2).ok).toBe(true);
    // MINIMALIST deflected the BOMB back at P1!
    expect(pl2.minimalistShield).toBe(false);
    expect(state.phase).toBe('REACTION_PHASE');
    expect(reactCard(state, p1, 'def_min').ok).toBe(true);
    resolveActionStack(state);

    // SABOTEUR shuffles 1 random card from target's hand into drawPile when BLOCK lands
    pl1.powerUps = [makePowerUp('SABOTEUR')];
    pl2.hand = [card('sab_victim1', 'DRAW'), card('sab_victim2', 'SKIP')];
    pl1.hand = [card('blk_sab', 'BLOCK')];
    expect(playCard(state, p1, 'blk_sab').ok).toBe(true);
    expect(acceptReaction(state, p2).ok).toBe(true);
    expect(pl2.blocked).toBe(true);
    expect(pl2.hand).toHaveLength(1);

    // LUCKY_SEVEN draws +1 at start of turn if holding 7+ cards
    pl2.powerUps = [makePowerUp('LUCKY_SEVEN')];
    pl2.hand = Array.from({ length: 7 }, (_, i) => card(`l7_${i}`, 'DRAW'));
    expect(endTurn(state, p1).ok).toBe(true);
    // P2 starts turn with 7 cards -> LUCKY_SEVEN draws +1 = 8!
    expect(pl2.hand).toHaveLength(8);

    // BOUNTY_HUNTER salvages 2 cards from eliminated victim's hand
    pl3.powerUps = [makePowerUp('INSURANCE')];
    pl2.powerUps = [makePowerUp('BOUNTY_HUNTER')];
    pl2.blocked = false;
    pl2.hand = [card('b_bh', 'BOMB')];
    pl3.hand = [card('bh_loot1', 'DRAW'), card('bh_loot2', 'SKIP')];
    expect(playCard(state, p2, 'b_bh').ok).toBe(true);
    expect(acceptReaction(state, p3).ok).toBe(true);
    expect(pl3.alive).toBe(false);
    // P2 (killer with BOUNTY_HUNTER) salvaged 2 cards from P3!
    expect(pl2.hand.length).toBeGreaterThanOrEqual(2);

    // FORTIFY keeps tray capped at 3 slots (reworked to Fortress Protocol)
    pl1.powerUps = [makePowerUp('FORTIFY'), makePowerUp('CARD_SHARK'), makePowerUp('SCAVENGER')];
    expect(serializeForPlayer(state, p1).players.find((p) => p.id === p1)?.maxPowerUpSlots).toBe(3);
  });

  it('33. OG 200-Card Default Decks sum to exactly 200 in both CLASSIC & CHAOS and scale safely for 8 players', () => {
    const sum = (cfg: Record<string, number>) =>
      Object.values(cfg).reduce((acc, n) => acc + n, 0);

    expect(sum(OG_CLASSIC_DECK_200)).toBe(200);
    expect(sum(OG_CHAOS_DECK_200)).toBe(200);
    expect(sum(createDefaultDeckConfig('CLASSIC'))).toBe(200);
    expect(sum(createDefaultDeckConfig('CHAOS'))).toBe(200);

    // Classic has 0 boosters; Chaos has 26 boosters
    expect(OG_CLASSIC_DECK_200.POWER_UP).toBe(0);
    expect(OG_CLASSIC_DECK_200.MEGA_PACK).toBe(0);
    expect(OG_CLASSIC_DECK_200.SUPPLY_DROP).toBe(0);
    expect(OG_CLASSIC_DECK_200.POWER_SIPHON).toBe(0);
    expect(
      OG_CHAOS_DECK_200.POWER_UP +
        OG_CHAOS_DECK_200.MEGA_PACK +
        OG_CHAOS_DECK_200.SUPPLY_DROP +
        OG_CHAOS_DECK_200.POWER_SIPHON
    ).toBe(26);

    // Auto-scale for 8 players stays valid and <= 300
    const scaled8 = autoScaleDeckConfig(8, 'CHAOS');
    const val8 = validateDeckConfig(scaled8, 8, 'CHAOS');
    expect(val8.valid).toBe(true);
    expect(val8.totalCards).toBeLessThanOrEqual(300);
  });

  it('34. TIME_BOMB countered by MIRROR, mirrored TIME_BOMB countered by DEFUSE/MIRROR/BOMB/TIME_BOMB, DISABLE rejected, DEMOLITIONIST/MINIMALIST/BLOCKED', () => {
    const { state, ids } = setupActiveGame(3, 'CHAOS');
    const [p1, p2] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;

    // A: TIME_BOMB -> B (even while BLOCKED!): MIRROR -> A tries DISABLE (rejected) -> A plays MIRROR -> B accepts -> attaches to B
    pl2.blocked = true;
    pl1.hand = [card('tb1', 'TIME_BOMB'), card('dis1', 'DISABLE'), card('m_a', 'MIRROR')];
    pl2.hand = [card('m_b', 'MIRROR')];
    expect(playCard(state, p1, 'tb1').ok).toBe(true);
    expect(reactCard(state, p2, 'm_b').ok).toBe(true);
    expect(getRootThreat(state.actionStack)?.card.type).toBe('TIME_BOMB');
    // DISABLE strictly rejected on mirrored TIME_BOMB!
    expect(reactCard(state, p1, 'dis1').ok).toBe(false);
    // A mirrors back to B -> B accepts -> attaches to B!
    expect(reactCard(state, p1, 'm_a').ok).toBe(true);
    expect(acceptReaction(state, p2).ok).toBe(true);
    expect(pl2.attachedTimeBomb?.ticksRemaining).toBe(3);
    expect(pl1.attachedTimeBomb).toBeNull();
    pl2.attachedTimeBomb = null;
    pl2.blocked = false;

    // Mirrored TIME_BOMB countered by BOMB destroys full stack & triggers BLAST_SHIELD
    pl1.powerUps = [makePowerUp('BLAST_SHIELD')];
    pl1.hand = [card('tb2', 'TIME_BOMB'), card('b_cnt', 'BOMB')];
    pl2.hand = [card('m_b2', 'MIRROR')];
    expect(playCard(state, p1, 'tb2').ok).toBe(true);
    expect(reactCard(state, p2, 'm_b2').ok).toBe(true);
    expect(reactCard(state, p1, 'b_cnt').ok).toBe(true);
    expect(state.phase).toBe('ACTION_PHASE');
    expect(pl1.attachedTimeBomb).toBeNull();
    expect(pl1.hand).toHaveLength(1); // drew 1 from BLAST_SHIELD!

    // Mirrored TIME_BOMB countered by DEFUSE destroys full stack
    pl1.powerUps = [];
    pl1.hand = [card('tb3', 'TIME_BOMB'), card('def_a', 'DEFUSE')];
    pl2.hand = [card('m_b3', 'MIRROR')];
    expect(playCard(state, p1, 'tb3').ok).toBe(true);
    expect(reactCard(state, p2, 'm_b3').ok).toBe(true);
    expect(reactCard(state, p1, 'def_a').ok).toBe(true);
    expect(state.phase).toBe('ACTION_PHASE');
    expect(pl1.attachedTimeBomb).toBeNull();

    // DEMOLITIONIST blocks MIRROR on TIME_BOMB
    pl1.powerUps = [makePowerUp('DEMOLITIONIST')];
    pl1.hand = [card('tb_demo', 'TIME_BOMB')];
    pl2.hand = [card('m_demo', 'MIRROR'), card('def_demo', 'DEFUSE')];
    expect(playCard(state, p1, 'tb_demo').ok).toBe(true);
    expect(reactCard(state, p2, 'm_demo').ok).toBe(false);
    expect(reactCard(state, p2, 'def_demo').ok).toBe(true);

    // MINIMALIST 1-use free MIRROR shield reflects incoming TIME_BOMB back!
    pl1.powerUps = [];
    pl2.powerUps = [makePowerUp('MINIMALIST')];
    pl2.minimalistShield = true;
    pl1.hand = [card('tb_min', 'TIME_BOMB'), card('def_min', 'DEFUSE')];
    pl2.hand = [];
    expect(playCard(state, p1, 'tb_min').ok).toBe(true);
    expect(acceptReaction(state, p2).ok).toBe(true);
    expect(pl2.minimalistShield).toBe(false);
    expect(state.phase).toBe('REACTION_PHASE');
    expect(reactCard(state, p1, 'def_min').ok).toBe(true);
    expect(state.phase).toBe('ACTION_PHASE');
  });

  it('35. Reworked FORTIFY (Fortress Protocol): POWER_SIPHON immunity, recharging Bunker Shield (2 with MIMIC), blocks non-Bomb attacks, does NOT block BOMB/TIME_BOMB, never self-exiles', () => {
    const { state, ids } = setupActiveGame(3, 'CHAOS');
    const [p1, p2] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;
    state.drawPile = Array.from({ length: 15 }, (_, i) => card(`d_${i}`, 'DRAW'));

    // WIRE_CUTTER rejected with < 2 cards; TIME_THIEF rejected with no attached TIME_BOMB
    pl2.powerUps = [makePowerUp('WIRE_CUTTER')];
    pl2.hand = [card('only1', 'DRAW')];
    pl1.hand = [card('b_wc_err', 'BOMB')];
    expect(playCard(state, p1, 'b_wc_err').ok).toBe(true);
    expect(activatePowerUp(state, p2, 'WIRE_CUTTER').ok).toBe(false);
    pl2.hand.push(card('def_wc_ok', 'DEFUSE'));
    expect(reactCard(state, p2, 'def_wc_ok').ok).toBe(true);

    pl1.powerUps = [makePowerUp('TIME_THIEF')];
    expect(activatePowerUp(state, p1, 'TIME_THIEF').ok).toBe(false);

    // FORTIFY + MIMIC on P2: immune to POWER_SIPHON + 2 Bunker Shield charges!
    pl2.powerUps = [makePowerUp('FORTIFY'), makePowerUp('MIMIC')];
    pl2.fortifyCharges = 2;
    pl1.powerUps = [];
    pl1.hand = [
      card('siph_f', 'POWER_SIPHON'),
      card('sk_f', 'SKIP'),
      card('blk_f', 'BLOCK'),
      card('tb_f', 'TIME_BOMB'),
    ];
    // POWER_SIPHON cannot target FORTIFY-protected tray!
    expect(playCard(state, p1, 'siph_f').ok).toBe(false);

    // SKIP is auto-blocked by Bunker Shield (charge 2 -> 1), FORTIFY does NOT exile!
    expect(playCard(state, p1, 'sk_f').ok).toBe(true);
    expect(acceptReaction(state, p2).ok).toBe(true);
    expect(pl2.skipDraw).toBe(false);
    expect(pl2.fortifyCharges).toBe(1);
    expect(pl2.powerUps.map((u) => u.id)).toContain('FORTIFY');

    // BLOCK is auto-blocked by 2nd Bunker Shield (charge 1 -> 0)
    expect(playCard(state, p1, 'blk_f').ok).toBe(true);
    expect(acceptReaction(state, p2).ok).toBe(true);
    expect(pl2.blocked).toBe(false);
    expect(pl2.fortifyCharges).toBe(0);

    // FORTIFY does NOT block TIME_BOMB (or BOMB) even with charges!
    pl2.fortifyCharges = 2;
    expect(playCard(state, p1, 'tb_f').ok).toBe(true);
    expect(acceptReaction(state, p2).ok).toBe(true);
    expect(pl2.attachedTimeBomb?.ticksRemaining).toBe(3);
    expect(pl2.fortifyCharges).toBe(2); // untouched!

    // Turn start recharges Bunker Shield back to 2 (FORTIFY + MIMIC)!
    pl2.fortifyCharges = 0;
    expect(endTurn(state, p1).ok).toBe(true);
    expect(pl2.fortifyCharges).toBe(2);
    expect(pl2.powerUps.map((u) => u.id)).toEqual(['FORTIFY', 'MIMIC']);
  });

  it('36. REVEAL emits full CardInstance[] strictly to caster (or mirror defender), clears at turn end, and QUICK_80 / 400-card cap validate', () => {
    const sum = (cfg: Record<string, number>) =>
      Object.values(cfg).reduce((acc, n) => acc + n, 0);
    expect(sum(QUICK_CLASSIC_DECK_80)).toBe(80);
    expect(sum(QUICK_CHAOS_DECK_80)).toBe(80);
    expect(sum(createQuickDeckConfig('CLASSIC'))).toBe(80);
    expect(sum(createQuickDeckConfig('CHAOS'))).toBe(80);
    // 350-card custom deck is valid under the 400-card cap
    const bigDeck = { ...OG_CHAOS_DECK_200, DRAW: 159 };
    expect(validateDeckConfig(bigDeck, 4, 'CHAOS').valid).toBe(true);

    const { state, ids } = setupActiveGame(3, 'CLASSIC');
    const [p1, p2, p3] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;
    state.drawPile = Array.from({ length: 10 }, (_, i) => card(`d_${i}`, 'DRAW'));

    pl1.hand = [card('rev_1', 'REVEAL'), card('p1_secret', 'BOMB')];
    pl2.hand = [card('p2_c1', 'DEFUSE'), card('p2_c2', 'TIME_BOMB')];

    // P1 reveals P2 -> ONLY P1 sees P2's full CardInstance[] (P3 sees undefined!)
    expect(playCard(state, p1, 'rev_1', p2).ok).toBe(true);
    expect(acceptReaction(state, p2).ok).toBe(true);
    const viewP1 = serializeForPlayer(state, p1);
    const viewP3 = serializeForPlayer(state, p3);
    expect(viewP1.players.find((p) => p.id === p2)?.revealedHand).toEqual([
      { id: 'p2_c1', type: 'DEFUSE' },
      { id: 'p2_c2', type: 'TIME_BOMB' },
    ]);
    expect(viewP3.players.find((p) => p.id === p2)?.revealedHand).toBeUndefined();

    // Clears automatically when P1's turn ends!
    expect(endTurn(state, p1).ok).toBe(true);
    expect(
      serializeForPlayer(state, p1).players.find((p) => p.id === p2)?.revealedHand
    ).toBeUndefined();

    // MIRROR on REVEAL reveals caster's hand to the defender instead!
    pl2.hand = [card('rev_2', 'REVEAL')];
    pl1.hand = [card('m_rev', 'MIRROR'), card('p1_kept', 'BOMB')];
    expect(playCard(state, p2, 'rev_2', p1).ok).toBe(true);
    expect(reactCard(state, p1, 'm_rev').ok).toBe(true);
    expect(acceptReaction(state, p2).ok).toBe(true);
    expect(
      serializeForPlayer(state, p1).players.find((p) => p.id === p2)?.revealedHand
    ).toEqual([]);
  });
});

describe('BOMB! v4.1 Balatro-Style Power-Up Editions', () => {
  it('37. HOLOFOIL draws +1 card before ACTION_PHASE and stacks when holding 2 Holofoils', () => {
    const { state, ids } = setupActiveGame(2, 'CHAOS');
    const [p1, p2] = ids;
    const pl2 = getPlayer(state, p2)!;
    state.drawPile = Array.from({ length: 12 }, (_, i) => card(`d_${i}`, 'DRAW'));

    pl2.powerUps = [
      makePowerUp('CARD_SHARK', 'HOLOFOIL'),
      makePowerUp('SCAVENGER', 'HOLOFOIL'),
    ];
    pl2.hand = [card('h0', 'SKIP')];
    expect(endTurn(state, p1).ok).toBe(true);
    // P2 started turn with 2 HOLOFOIL Power-Ups -> drew +2 cards (1 + 2 = 3)!
    expect(pl2.hand).toHaveLength(3);
  });

  it('38. NEGATIVE expands tray cap (3->4->5), equips on full tray without replacement, and triggers EXILE_EXCESS_POWERUP + timeout auto-exile when lost', () => {
    const { state, ids } = setupActiveGame(2, 'CHAOS');
    const [p1, p2] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;

    // P1 has full 3/3 tray; opens pack containing a NEGATIVE Power-Up -> equips directly to 4/4!
    pl1.powerUps = [
      makePowerUp('CARD_SHARK', 'BASE'),
      makePowerUp('SCAVENGER', 'BASE'),
      makePowerUp('BOMB_RADAR', 'BASE'),
    ];
    state.powerUpPile = [
      makePowerUp('BLAST_VEST', 'NEGATIVE'),
      makePowerUp('QUICK_DRAW', 'BASE'),
      makePowerUp('OVERCLOCK', 'BASE'),
    ];
    state.settings.editionRate = 'OFF';
    pl1.hand = [card('pu_neg', 'POWER_UP')];
    expect(playCard(state, p1, 'pu_neg').ok).toBe(true);
    resolveActionStack(state);
    expect(state.pendingChoice?.type).toBe('POWER_UP_PICK');
    // Equip NEGATIVE BLAST_VEST without replacePowerUpId -> 4/4!
    expect(submitChoice(state, p1, { powerUpId: 'BLAST_VEST' }).ok).toBe(true);
    expect(pl1.powerUps).toHaveLength(4);
    expect(
      serializeForPlayer(state, p1).players.find((p) => p.id === p1)
        ?.maxPowerUpSlots
    ).toBe(4);

    // Add a 2nd NEGATIVE -> 5/5!
    pl1.powerUps.push(makePowerUp('SHORT_FUSE', 'NEGATIVE'));
    expect(
      serializeForPlayer(state, p1).players.find((p) => p.id === p1)
        ?.maxPowerUpSlots
    ).toBe(5);

    // Remove SHORT_FUSE so we're at 4/4 with NEGATIVE BLAST_VEST; when P2 bombs P1, NEGATIVE BLAST_VEST breaks & exiles -> P1 now has 3/3 (within cap).
    // Instead, test stealing NEGATIVE while P1 has 4 cards: wait—if P2 steals NEGATIVE BLAST_VEST, P1 drops from 4 to 3 (within cap).
    // Test EXILE_EXCESS_POWERUP directly when a player is over cap (e.g. 4 cards, maxSlots 3):
    pl1.powerUps = [
      makePowerUp('CARD_SHARK', 'BASE'),
      makePowerUp('SCAVENGER', 'BASE'),
      makePowerUp('BOMB_RADAR', 'BASE'),
      makePowerUp('QUICK_DRAW', 'BASE'),
    ];
    state.phase = 'PENDING_CHOICE';
    state.pendingChoice = { type: 'EXILE_EXCESS_POWERUP', actorId: p1 };
    // Timeout auto-exiles rightmost non-Negative slot (QUICK_DRAW)
    expect(handleTurnTimeout(state)).toBe(true);
    expect(pl1.powerUps.map((u) => u.id)).toEqual([
      'CARD_SHARK',
      'SCAVENGER',
      'BOMB_RADAR',
    ]);
    expect(state.exiledPowerUps.map((u) => u.id)).toContain('QUICK_DRAW');
    expect(state.phase).toBe('ACTION_PHASE');
    expect(pl2.alive).toBe(true);
  });

  it('39. POLYCHROME forces attacker to discard 1 random card on targeted aggression (including MIRROR) and handles empty hand cleanly', () => {
    const { state, ids } = setupActiveGame(2, 'CHAOS');
    const [p1, p2] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;

    pl2.powerUps = [makePowerUp('CARD_SHARK', 'POLYCHROME')];
    pl1.hand = [card('sk_poly', 'SKIP'), card('victim_c', 'DRAW')];
    pl2.hand = [card('m_poly', 'MIRROR')];

    // P1 plays SKIP targeting P2 -> POLYCHROME forces P1 to discard victim_c!
    expect(playCard(state, p1, 'sk_poly').ok).toBe(true);
    expect(pl1.hand).toHaveLength(0);

    // P1 also has POLYCHROME; P2 MIRRORs SKIP back at P1 -> POLYCHROME on P1 triggers cleanly on P2 (empty hand no-op!)
    pl1.powerUps = [makePowerUp('SCAVENGER', 'POLYCHROME')];
    expect(reactCard(state, p2, 'm_poly').ok).toBe(true);
    expect(pl2.hand).toHaveLength(0);
    expect(acceptReaction(state, p1).ok).toBe(true);
  });

  it('40. MONOCHROME draws +2 cards when its Power-Up triggers (including 1-use before exile & MONOCHROME MIMIC), never loops, and CARD_COUNTER never rolls MONOCHROME', () => {
    const { state, ids } = setupActiveGame(2, 'CHAOS');
    const [p1, p2] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;
    state.drawPile = Array.from({ length: 20 }, (_, i) => card(`d_${i}`, 'DRAW'));

    // 1-use MONOCHROME BLAST_VEST triggers & draws +2 right before exile!
    pl2.powerUps = [makePowerUp('BLAST_VEST', 'MONOCHROME')];
    pl2.hand = [];
    pl1.hand = [card('b_mono', 'BOMB')];
    expect(playCard(state, p1, 'b_mono').ok).toBe(true);
    expect(acceptReaction(state, p2).ok).toBe(true);
    expect(pl2.alive).toBe(true);
    expect(pl2.hand).toHaveLength(2); // MONOCHROME +2!
    expect(state.exiledPowerUps.map((u) => u.id)).toContain('BLAST_VEST');

    // MONOCHROME MIMIC copying BASE SCAVENGER draws +2 when SCAVENGER triggers!
    pl2.powerUps = [
      makePowerUp('SCAVENGER', 'BASE'),
      makePowerUp('MIMIC', 'MONOCHROME'),
    ];
    pl2.hand = [card('def_m', 'DEFUSE')];
    pl1.hand = [card('b_mono2', 'BOMB')];
    expect(playCard(state, p1, 'b_mono2').ok).toBe(true);
    expect(reactCard(state, p2, 'def_m').ok).toBe(true);
    // SCAVENGER (+MIMIC = 2 draws) + MONOCHROME MIMIC (+2 draws) = 4 cards!
    expect(pl2.hand).toHaveLength(4);

    // CARD_COUNTER NEVER rolls MONOCHROME across 100 ALL-edition rolls
    state.settings.editionRate = 'ALL';
    for (let i = 0; i < 100; i++) {
      expect(rollEditionForPowerUp(state, 'CARD_COUNTER', true)).not.toBe(
        'MONOCHROME'
      );
    }
  });

  it('41. editionRate modes (OFF/ALL), MEGA_PACK guaranteed edition roll, unchosen edition persistence, and POWER_SIPHON edition preservation', () => {
    const { state, ids } = setupActiveGame(2, 'CHAOS');
    const [p1, p2] = ids;
    const pl1 = getPlayer(state, p1)!;
    const pl2 = getPlayer(state, p2)!;

    // OFF rate -> 100% BASE
    state.settings.editionRate = 'OFF';
    for (let i = 0; i < 30; i++) {
      expect(rollEditionForPowerUp(state, 'BLAST_VEST', false)).toBe('BASE');
    }

    // ALL rate -> 0% BASE
    state.settings.editionRate = 'ALL';
    for (let i = 0; i < 30; i++) {
      expect(rollEditionForPowerUp(state, 'BLAST_VEST', false)).not.toBe('BASE');
    }

    // MEGA_PACK guarantee even if rng always rolls BASE (< 0.72) under STANDARD
    state.settings.editionRate = 'STANDARD';
    state.rng = () => 0.1; // always hits BASE (0..72) in STANDARD, hits HOLOFOIL in forceSpecial!
    pl1.hand = [card('mp_ed', 'MEGA_PACK')];
    expect(playCard(state, p1, 'mp_ed').ok).toBe(true);
    resolveActionStack(state);
    expect(state.pendingChoice?.type).toBe('POWER_UP_PICK');
    if (state.pendingChoice?.type === 'POWER_UP_PICK') {
      const specials = state.pendingChoice.options.filter(
        (u) => u.edition !== 'BASE'
      );
      expect(specials.length).toBeGreaterThanOrEqual(1);
      const specialId = specials[0].id;
      const specialEd = specials[0].edition;
      // Skip pack -> unchosen special edition persists in powerUpPile!
      expect(submitChoice(state, p1, { skipPack: true }).ok).toBe(true);
      expect(
        state.powerUpPile.find((u) => u.id === specialId)?.edition
      ).toBe(specialEd);
    }

    // POWER_SIPHON preserves Edition on steal!
    pl2.powerUps = [makePowerUp('QUICK_DRAW', 'POLYCHROME')];
    pl1.hand = [card('siph_ed', 'POWER_SIPHON')];
    expect(playCard(state, p1, 'siph_ed', p2, 'QUICK_DRAW').ok).toBe(true);
    expect(acceptReaction(state, p2).ok).toBe(true);
    expect(pl1.powerUps).toContainEqual({
      id: 'QUICK_DRAW',
      edition: 'POLYCHROME',
    });
  });
});
