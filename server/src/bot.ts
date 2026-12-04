import {
  POWER_UP_METADATA,
  isBoosterCardType,
} from '@bomb/shared';
import {
  acceptReaction,
  endTurn,
  getActivePlayerId,
  getPlayer,
  hasPowerUp,
  isChaosMode,
  playCard,
  reactCard,
  submitChoice,
  type ServerGameState,
} from './engine.js';

export function runBotStep(state: ServerGameState): boolean {
  if (state.phase === 'LOBBY' || state.phase === 'GAME_OVER') {
    return false;
  }

  // 1. Reaction phase (Bots can react freely even when BLOCKED!)
  if (state.phase === 'REACTION_PHASE' && state.actionStack.length > 0) {
    const top = state.actionStack[state.actionStack.length - 1];
    for (const pid of state.reactionEligiblePlayerIds) {
      if (state.reactionAcceptedIds.includes(pid)) continue;
      const bot = getPlayer(state, pid);
      if (!bot || !bot.isBot || !bot.alive) continue;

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

  // 2. Pending choice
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
        const preferred =
          bot.hand.find(
            (c) =>
              c.type !== 'DEFUSE' && c.type !== 'MIRROR' && c.type !== 'BOMB'
          ) ?? bot.hand[0];
        if (preferred) {
          submitChoice(state, bot.id, { cardId: preferred.id });
          return true;
        }
        return false;
      }
      case 'SEARCH_PICK':
      case 'JUNKYARD_PICK': {
        const priority = ['BOMB', 'DEFUSE', 'MIRROR', 'DISABLE', 'MEGA_PACK', 'POWER_UP', 'SKIP', 'BLOCK'];
        let chosen = choice.cards[0];
        for (const pType of priority) {
          const found = choice.cards.find((c) => c.type === pType);
          if (found) {
            chosen = found;
            break;
          }
        }
        if (chosen) {
          submitChoice(state, bot.id, { cardId: chosen.id });
          return true;
        }
        return false;
      }
      case 'POWER_UP_PICK': {
        // Prefer RARE > UNCOMMON > COMMON
        const sorted = [...choice.options].sort((a, b) => {
          const rank = { RARE: 3, UNCOMMON: 2, COMMON: 1 };
          return (
            rank[POWER_UP_METADATA[b].rarity] - rank[POWER_UP_METADATA[a].rarity]
          );
        });
        const best = sorted[0];
        if (!best) {
          submitChoice(state, bot.id, { skipPack: true });
          return true;
        }
        if (bot.powerUps.length >= 3) {
          // Only replace if best is RARE and bot holds a COMMON
          const commonSlot = bot.powerUps.find(
            (id) => POWER_UP_METADATA[id].rarity === 'COMMON'
          );
          if (POWER_UP_METADATA[best].rarity === 'RARE' && commonSlot) {
            submitChoice(state, bot.id, {
              powerUpId: best,
              replacePowerUpId: commonSlot,
            });
          } else {
            submitChoice(state, bot.id, { skipPack: true });
          }
        } else {
          submitChoice(state, bot.id, { powerUpId: best });
        }
        return true;
      }
      case 'POWER_SIPHON_PICK': {
        const target = choice.targets[0];
        if (target && target.powerUps.length > 0) {
          submitChoice(state, bot.id, {
            targetId: target.playerId,
            powerUpId: target.powerUps[0],
          });
          return true;
        }
        return false;
      }
      case 'POWER_SIPHON_REPLACE': {
        submitChoice(state, bot.id, { replacePowerUpId: bot.powerUps[0] });
        return true;
      }
    }
  }

  // 3. Action phase
  if (state.phase === 'ACTION_PHASE') {
    const activeId = getActivePlayerId(state);
    const bot = getPlayer(state, activeId);
    if (!bot || !bot.isBot || !bot.alive) return false;

    // Respect OVERCLOCK 2-proactive-play limit cleanly without stalling
    if (hasPowerUp(state, bot, 'OVERCLOCK') && bot.proactivePlaysThisTurn >= 2) {
      endTurn(state, bot.id);
      return true;
    }

    if (bot.blocked) {
      const disable = bot.hand.find((c) => c.type === 'DISABLE');
      if (disable && playCard(state, bot.id, disable.id).ok) {
        return true;
      }
      endTurn(state, bot.id);
      return true;
    }

    const playable = bot.hand.filter((c) => {
      if (c.type === 'DEFUSE' || c.type === 'MIRROR') return false;
      if (c.type === 'DISABLE' && !bot.blocked && !bot.skipDraw) return false;
      if (c.type === 'JUNKYARD' && state.discardPile.length === 0) return false;
      if (!isChaosMode(state) && isBoosterCardType(c.type)) return false;
      if (
        c.type === 'POWER_SIPHON' &&
        !state.players.some(
          (p) => p.alive && p.id !== bot.id && p.powerUps.length > 0
        )
      ) {
        return false;
      }
      if (
        c.type === 'DONATION' &&
        !state.players.some(
          (p) =>
            p.alive &&
            p.id !== bot.id &&
            !(hasPowerUp(state, p, 'PHANTOM_SHROUD') && p.hand.length <= 3)
        )
      ) {
        return false;
      }
      return true;
    });

    if (playable.length > 0 && Math.random() < 0.7) {
      const preferred =
        playable.find((c) => c.type === 'BOMB') ??
        playable.find((c) => c.type === 'MEGA_PACK' || c.type === 'POWER_UP') ??
        playable[Math.floor(Math.random() * playable.length)];
      if (playCard(state, bot.id, preferred.id).ok) {
        return true;
      }
    }

    endTurn(state, bot.id);
    return true;
  }

  return false;
}
