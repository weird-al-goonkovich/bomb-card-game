import { describe, it, expect, vi } from 'vitest';
import {
  createDefaultDeckConfig,
  validateDeckConfig,
  type CardInstance,
  type CardType,
} from '@bomb/shared';
import {
  acceptReaction,
  addPlayer,
  createRoomState,
  endTurn,
  getPlayer,
  playCard,
  reactCard,
  resolveActionStack,
  serializeForPlayer,
  startGame,
  submitChoice,
  type ServerGameState,
} from './engine.js';

function card(id: string, type: CardType): CardInstance {
  return { id, type };
}

function setupActiveGame(playerCount = 3): {
  state: ServerGameState;
  ids: string[];
  reshuffledSpy: ReturnType<typeof vi.fn>;
  bannerSpy: ReturnType<typeof vi.fn>;
} {
  const reshuffledSpy = vi.fn();
  const bannerSpy = vi.fn();
  const state = createRoomState(
    'TEST',
    {
      onDeckReshuffled: reshuffledSpy,
      onBanner: bannerSpy,
    },
    () => 0.5
  );
  const ids: string[] = [];
  for (let i = 0; i < playerCount; i++) {
    const res = addPlayer(state, {
      name: `P${i + 1}`,
      socketId: `s${i + 1}`,
      token: `t${i + 1}`,
    });
    ids.push(res.player!.id);
  }
  const started = startGame(state);
  expect(started.ok).toBe(true);
  // Deterministic turn order P1 -> P2 -> P3
  state.turnOrder = [...ids];
  state.currentTurnIndex = 0;
  state.turnDirection = 1;
  state.phase = 'ACTION_PHASE';
  return { state, ids, reshuffledSpy, bannerSpy };
}

describe('BOMB! Authoritative Rules Engine', () => {
  it('1. Mirror-vs-Mirror chains flip targeting back and forth accurately', () => {
    const { state, ids } = setupActiveGame(3);
    const [p1, p2] = ids;
    getPlayer(state, p1)!.hand = [card('s1', 'SKIP'), card('m2', 'MIRROR')];
    getPlayer(state, p2)!.hand = [card('m1', 'MIRROR')];

    // P1 plays SKIP -> targets P2
    expect(playCard(state, p1, 's1').ok).toBe(true);
    expect(state.phase).toBe('REACTION_PHASE');

    // P2 plays MIRROR -> deflects to P1
    expect(reactCard(state, p2, 'm1').ok).toBe(true);
    expect(state.actionStack).toHaveLength(2);

    // P1 plays MIRROR -> deflects back to P2 (2 mirrors = even -> hits original target P2)
    expect(reactCard(state, p1, 'm2').ok).toBe(true);
    expect(state.actionStack).toHaveLength(3);

    // P2 accepts -> resolves SKIP on P2!
    expect(acceptReaction(state, p2).ok).toBe(true);
    expect(getPlayer(state, p2)!.skipDraw).toBe(true);
    expect(getPlayer(state, p1)!.skipDraw).toBe(false);
    expect(state.discardPile.map((c) => c.id)).toContain('m1');
    expect(state.discardPile.map((c) => c.id)).toContain('m2');
    expect(state.discardPile.map((c) => c.id)).toContain('s1');
  });

  it('2. Bomb-vs-Bomb chains resolve until Defuse or elimination', () => {
    const { state, ids } = setupActiveGame(3);
    const [p1, p2] = ids;
    getPlayer(state, p1)!.hand = [card('b1', 'BOMB'), card('d1', 'DEFUSE')];
    getPlayer(state, p2)!.hand = [card('b2', 'BOMB')];

    // P1 throws BOMB at P2
    expect(playCard(state, p1, 'b1').ok).toBe(true);
    // P2 counters with BOMB back at P1
    expect(reactCard(state, p2, 'b2').ok).toBe(true);
    expect(state.actionStack).toHaveLength(2);
    expect(state.actionStack[1].targetId).toBe(p1);

    // P1 defuses P2's Bomb -> stores b2 in hand, b1 & d1 go to discard
    expect(reactCard(state, p1, 'd1').ok).toBe(true);
    expect(getPlayer(state, p1)!.alive).toBe(true);
    expect(getPlayer(state, p2)!.alive).toBe(true);
    expect(getPlayer(state, p1)!.hand.some((c) => c.id === 'b2')).toBe(true);
    expect(state.phase).toBe('ACTION_PHASE');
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

    expect(state.phase).toBe('PENDING_CHOICE');
    expect(state.pendingChoice?.type).toBe('SEARCH_PICK');

    // Sanitization check: P1 sees cards, P2 does NOT
    const p1View = serializeForPlayer(state, p1);
    const p2View = serializeForPlayer(state, ids[1]);
    expect(
      p1View.pendingChoice?.type === 'SEARCH_PICK' &&
        p1View.pendingChoice.cards?.length
    ).toBe(5);
    expect(
      p2View.pendingChoice?.type === 'SEARCH_PICK' &&
        p2View.pendingChoice.cards
    ).toBeUndefined();

    // Pick top2 (DEFUSE)
    expect(submitChoice(state, p1, { cardId: 'top2' }).ok).toBe(true);
    expect(getPlayer(state, p1)!.hand.map((c) => c.id)).toContain('top2');
    // Remaining top 4 + top5 remain in EXACT original order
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
      card('new6', 'DRAW'),
    ];

    expect(playCard(state, p1, 'jk1').ok).toBe(true);
    resolveActionStack(state);

    expect(state.pendingChoice?.type).toBe('JUNKYARD_PICK');
    if (state.pendingChoice?.type === 'JUNKYARD_PICK') {
      expect(state.pendingChoice.cards.map((c) => c.id)).toEqual([
        'old0',
        'old1',
        'old2',
        'old3',
        'old4',
      ]);
    }

    // Reject trying to pick new5 (not in bottom 5)
    expect(submitChoice(state, p1, { cardId: 'new5' }).ok).toBe(false);
    // Pick old0
    expect(submitChoice(state, p1, { cardId: 'old0' }).ok).toBe(true);
    expect(getPlayer(state, p1)!.hand.map((c) => c.id)).toContain('old0');
    expect(state.discardPile.map((c) => c.id)).not.toContain('old0');
    expect(state.discardPile[state.discardPile.length - 1].id).toBe('jk1');
  });

  it('6. Reset recycles both alive hands and entire discard pile and deals 3 safe cards each', () => {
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

    // Cannot Mirror RESET (global card)
    expect(playCard(state, p1, 'rst').ok).toBe(true);
    getPlayer(state, p2)!.hand.push(card('m_bad', 'MIRROR'));
    expect(reactCard(state, p2, 'm_bad').ok).toBe(false);

    // Resolve RESET
    resolveActionStack(state);
    expect(state.discardPile).toHaveLength(0);
    for (const pid of ids) {
      const p = getPlayer(state, pid)!;
      expect(p.hand).toHaveLength(3);
      expect(p.hand.every((c) => c.type !== 'BOMB')).toBe(true);
    }
    // Both bombs are back in drawPile
    expect(state.drawPile.filter((c) => c.type === 'BOMB')).toHaveLength(2);
  });

  it('7. Reverse flips turnDirection and next-player targeting', () => {
    const { state, ids } = setupActiveGame(3);
    const [p1, p2, p3] = ids;
    getPlayer(state, p1)!.hand = [card('rev', 'REVERSE'), card('skp', 'SKIP')];

    expect(state.turnDirection).toBe(1);
    expect(playCard(state, p1, 'rev').ok).toBe(true);
    resolveActionStack(state);
    expect(state.turnDirection).toBe(-1);

    // Now SKIP from P1 must target P3 (not P2!)
    expect(playCard(state, p1, 'skp').ok).toBe(true);
    expect(state.actionStack[0].targetId).toBe(p3);
    resolveActionStack(state);
    expect(getPlayer(state, p3)!.skipDraw).toBe(true);
    expect(getPlayer(state, p2)!.skipDraw).toBe(false);
  });

  it('8. Universal Draw pauses mid-queue on Bomb and resumes for remaining players', () => {
    const { state, ids } = setupActiveGame(3);
    const [p1, p2, p3] = ids;
    getPlayer(state, p1)!.hand = [card('ud', 'UNIVERSAL_DRAW')];
    getPlayer(state, p2)!.hand = [];
    getPlayer(state, p3)!.hand = [];

    // Queue will be [p1, p1, p2, p3]
    // Top of deck: safe for p1, BOMB for p1 (no defuse -> p1 eliminated!), safe for p2, safe for p3
    state.drawPile = [
      card('c1', 'DRAW'),
      card('b1', 'BOMB'),
      card('c2', 'SKIP'),
      card('c3', 'BLOCK'),
    ];

    expect(playCard(state, p1, 'ud').ok).toBe(true);
    resolveActionStack(state);

    // Queue paused immediately on P1 drawing BOMB!
    expect(state.phase).toBe('REACTION_PHASE');
    expect(state.actionStack[0].card.id).toBe('b1');
    expect(state.drawQueue).toEqual([p2, p3]);

    // P1 accepts fate -> eliminated -> queue resumes for P2 and P3!
    expect(acceptReaction(state, p1).ok).toBe(true);
    expect(getPlayer(state, p1)!.alive).toBe(false);
    expect(getPlayer(state, p2)!.hand.map((c) => c.id)).toEqual(['c2']);
    expect(getPlayer(state, p3)!.hand.map((c) => c.id)).toEqual(['c3']);
    expect(state.drawQueue).toHaveLength(0);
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

  it('10. Total pile exhaustion (drawPile & discardPile empty) skips draw cleanly without crashing', () => {
    const { state, ids, bannerSpy } = setupActiveGame(2);
    const [p1] = ids;
    getPlayer(state, p1)!.hand = [];
    state.drawPile = [];
    state.discardPile = [];

    expect(endTurn(state, p1).ok).toBe(true);
    expect(bannerSpy).toHaveBeenCalledWith('NO CARDS LEFT TO DRAW', 'info');
    // Turn cleanly advanced to P2
    expect(state.turnOrder[state.currentTurnIndex]).toBe(ids[1]);
    expect(state.phase).toBe('ACTION_PHASE');
  });

  it('11. DeckConfig validation enforces BOMB >= 1, non-Bombs >= players*5 + 5, and total <= 200', () => {
    const base = createDefaultDeckConfig();
    expect(validateDeckConfig(base, 4).valid).toBe(true);

    // 0 Bombs -> invalid
    expect(validateDeckConfig({ ...base, BOMB: 0 }, 4).valid).toBe(false);

    // Too few non-Bombs for 6 players (needs 35 non-bombs)
    const tiny = createDefaultDeckConfig();
    for (const k of Object.keys(tiny) as CardType[]) tiny[k] = 0;
    tiny.BOMB = 2;
    tiny.DRAW = 20;
    expect(validateDeckConfig(tiny, 6).valid).toBe(false);

    // Over 200 total -> invalid
    expect(validateDeckConfig({ ...base, DRAW: 180 }, 4).valid).toBe(false);
  });
});
