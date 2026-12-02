import {
  acceptReaction,
  endTurn,
  getActivePlayerId,
  getPlayer,
  playCard,
  reactCard,
  submitChoice,
  type ServerGameState,
} from './engine.js';

/**
 * Executes a single smart AI bot step if a bot is expected to act right now.
 * Returns true if any state change occurred.
 */
export function runBotStep(state: ServerGameState): boolean {
  if (state.phase === 'LOBBY' || state.phase === 'GAME_OVER') {
    return false;
  }

  // 1. Reaction phase: handle eligible bots
  if (state.phase === 'REACTION_PHASE' && state.actionStack.length > 0) {
    const top = state.actionStack[state.actionStack.length - 1];
    for (const pid of state.reactionEligiblePlayerIds) {
      if (state.reactionAcceptedIds.includes(pid)) continue;
      const bot = getPlayer(state, pid);
      if (!bot || !bot.isBot || !bot.alive) continue;

      // Facing a BOMB
      if (top.card.type === 'BOMB' && top.targetId === bot.id) {
        const defuse = bot.hand.find((c) => c.type === 'DEFUSE');
        const mirror =
          top.source === 'PLAY'
            ? bot.hand.find((c) => c.type === 'MIRROR')
            : undefined;
        const counterBomb = bot.hand.find((c) => c.type === 'BOMB');

        if (mirror && Math.random() < 0.45) {
          if (reactCard(state, bot.id, mirror.id).ok) return true;
        }
        if (counterBomb && Math.random() < 0.35) {
          if (reactCard(state, bot.id, counterBomb.id).ok) return true;
        }
        if (defuse) {
          if (reactCard(state, bot.id, defuse.id).ok) return true;
        }
        if (mirror) {
          if (reactCard(state, bot.id, mirror.id).ok) return true;
        }
        if (counterBomb) {
          if (reactCard(state, bot.id, counterBomb.id).ok) return true;
        }
        acceptReaction(state, bot.id);
        return true;
      }

      // Facing a targeted aggressive attack or MIRROR
      if (top.targetId === bot.id) {
        const mirror = bot.hand.find((c) => c.type === 'MIRROR');
        const disable = bot.hand.find((c) => c.type === 'DISABLE');
        if (mirror && Math.random() < 0.5) {
          if (reactCard(state, bot.id, mirror.id).ok) return true;
        }
        if (disable && Math.random() < 0.35) {
          if (reactCard(state, bot.id, disable.id).ok) return true;
        }
      }

      // Facing global card
      if (top.isGlobal) {
        const disable = bot.hand.find((c) => c.type === 'DISABLE');
        if (disable && Math.random() < 0.35) {
          if (reactCard(state, bot.id, disable.id).ok) return true;
        }
      }

      acceptReaction(state, bot.id);
      return true;
    }
    return false;
  }

  // 2. Pending choice: handle bot choices
  if (state.phase === 'PENDING_CHOICE' && state.pendingChoice) {
    const choice = state.pendingChoice;
    const bot = getPlayer(state, choice.actorId);
    if (!bot || !bot.isBot || !bot.alive) return false;

    switch (choice.type) {
      case 'DONATION_PICK_TARGET':
      case 'REVEAL_PICK_TARGET': {
        const tid =
          choice.validTargetIds[
            Math.floor(Math.random() * choice.validTargetIds.length)
          ];
        if (tid) {
          submitChoice(state, bot.id, { targetId: tid });
          return true;
        }
        return false;
      }
      case 'GRAB_CARD': {
        const target = getPlayer(state, choice.targetId);
        const count = target?.hand.length ?? 0;
        const idx = count > 0 ? Math.floor(Math.random() * count) : 0;
        submitChoice(state, bot.id, { cardIndex: idx });
        return true;
      }
      case 'DONATION_GIVE_CARD': {
        // Prefer not giving away DEFUSE or MIRROR
        const preferred =
          bot.hand.find(
            (c) => c.type !== 'DEFUSE' && c.type !== 'MIRROR' && c.type !== 'BOMB'
          ) ?? bot.hand[0];
        if (preferred) {
          submitChoice(state, bot.id, { cardId: preferred.id });
          return true;
        }
        return false;
      }
      case 'SEARCH_PICK':
      case 'JUNKYARD_PICK': {
        // Prefer DEFUSE > MIRROR > DISABLE > anything non-BOMB > first
        const priority = ['DEFUSE', 'MIRROR', 'DISABLE', 'SKIP', 'BLOCK'];
        let chosen = choice.cards[0];
        for (const pType of priority) {
          const found = choice.cards.find((c) => c.type === pType);
          if (found) {
            chosen = found;
            break;
          }
        }
        if (chosen.type === 'BOMB') {
          const nonBomb = choice.cards.find((c) => c.type !== 'BOMB');
          if (nonBomb) chosen = nonBomb;
        }
        if (chosen) {
          submitChoice(state, bot.id, { cardId: chosen.id });
          return true;
        }
        return false;
      }
    }
  }

  // 3. Action phase: if active player is a bot
  if (state.phase === 'ACTION_PHASE') {
    const activeId = getActivePlayerId(state);
    const bot = getPlayer(state, activeId);
    if (!bot || !bot.isBot || !bot.alive) return false;

    // If blocked, try to DISABLE self
    if (bot.blocked) {
      const disable = bot.hand.find((c) => c.type === 'DISABLE');
      if (disable && playCard(state, bot.id, disable.id).ok) {
        return true;
      }
      endTurn(state, bot.id);
      return true;
    }

    // Play a card with some probability so bots don't dump entire hand every turn
    const playable = bot.hand.filter((c) => {
      if (c.type === 'DEFUSE' || c.type === 'MIRROR') return false;
      if (c.type === 'DISABLE' && !bot.blocked && !bot.skipDraw) return false;
      if (c.type === 'JUNKYARD' && state.discardPile.length === 0) return false;
      return true;
    });

    if (playable.length > 0 && Math.random() < 0.65) {
      // Prefer throwing a BOMB if holding one!
      const bomb = playable.find((c) => c.type === 'BOMB');
      const pick =
        bomb ?? playable[Math.floor(Math.random() * playable.length)];
      if (playCard(state, bot.id, pick.id).ok) {
        return true;
      }
    }

    endTurn(state, bot.id);
    return true;
  }

  return false;
}
