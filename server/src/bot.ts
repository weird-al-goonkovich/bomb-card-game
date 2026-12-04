import {
  POWER_UP_METADATA,
  getRootThreat,
  isBoosterCardType,
} from '@bomb/shared';
import {
  acceptReaction,
  counterAttachedTimeBomb,
  endTurn,
  getActivePlayerId,
  getMaxPowerUpSlots,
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
    const rootThreat = getRootThreat(state.actionStack);
    for (const pid of state.reactionEligiblePlayerIds) {
      if (state.reactionAcceptedIds.includes(pid)) continue;
      const bot = getPlayer(state, pid);
      if (!bot || !bot.isBot || !bot.alive) continue;

      // Incoming BOMB (including a Mirrored Bomb!)
      if (rootThreat && rootThreat.card.type === 'BOMB' && top.targetId === bot.id) {
        const defuse = bot.hand.find((c) => c.type === 'DEFUSE');
        const mirror = bot.hand.find((c) => c.type === 'MIRROR');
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

      // Incoming TIME_BOMB (can be countered with DEFUSE, MIRROR, BOMB, or TIME_BOMB; never DISABLE)
      if (
        rootThreat &&
        rootThreat.card.type === 'TIME_BOMB' &&
        top.targetId === bot.id
      ) {
        const mirror = bot.hand.find((c) => c.type === 'MIRROR');
        const counterTB = bot.hand.find((c) => c.type === 'TIME_BOMB');
        const counterBomb = bot.hand.find((c) => c.type === 'BOMB');
        const defuse = bot.hand.find((c) => c.type === 'DEFUSE');

        if (mirror && Math.random() < 0.55) {
          if (reactCard(state, bot.id, mirror.id).ok) return true;
        }
        if (counterTB && Math.random() < 0.6) {
          if (reactCard(state, bot.id, counterTB.id).ok) return true;
        }
        if (counterBomb && Math.random() < 0.5) {
          if (reactCard(state, bot.id, counterBomb.id).ok) return true;
        }
        if (defuse && Math.random() < 0.45) {
          if (reactCard(state, bot.id, defuse.id).ok) return true;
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
      case 'TIME_THIEF_PICK': {
        const src = choice.afflictedPlayerIds[0];
        const dst = choice.validTargetIds[0];
        if (src && dst) {
          submitChoice(state, bot.id, { sourcePlayerId: src, targetId: dst });
          return true;
        }
        return false;
      }
      case 'GRAB_CARD': {
        const target = getPlayer(state, choice.targetId);
        const count = target?.hand.length ?? 0;
        let idx = count > 0 ? Math.floor(Math.random() * count) : 0;
        if (
          hasPowerUp(state, bot, 'MAGNETIC_GLOVES') &&
          target &&
          target.hand.length > 0
        ) {
          const bombIdx = target.hand.findIndex(
            (c) => c.type === 'BOMB' || c.type === 'TIME_BOMB'
          );
          if (bombIdx >= 0) idx = bombIdx;
        }
        submitChoice(state, bot.id, { cardIndex: idx });
        return true;
      }
      case 'WIRE_CUTTER_DISCARD': {
        if (bot.hand.length >= 2) {
          submitChoice(state, bot.id, { cardIds: [bot.hand[0].id, bot.hand[1].id] });
          return true;
        }
        return false;
      }
      case 'DONATION_GIVE_CARD':
      case 'SLEIGHT_SWAP_PICK': {
        const preferred =
          bot.hand.find(
            (c) =>
              c.type !== 'DEFUSE' &&
              c.type !== 'MIRROR' &&
              c.type !== 'BOMB' &&
              c.type !== 'TIME_BOMB'
          ) ?? bot.hand[0];
        if (preferred) {
          submitChoice(state, bot.id, { cardId: preferred.id });
          return true;
        }
        return false;
      }
      case 'SEARCH_PICK':
      case 'JUNKYARD_PICK':
      case 'SALVAGE_PICK': {
        const priority = [
          'BOMB',
          'TIME_BOMB',
          'DEFUSE',
          'MIRROR',
          'DISABLE',
          'MEGA_PACK',
          'POWER_UP',
          'BURN',
          'SKIP',
          'BLOCK',
        ];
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
        const sorted = [...choice.options].sort((a, b) => {
          const rank = { RARE: 3, UNCOMMON: 2, COMMON: 1 };
          const edBonus = (ed: string) => (ed === 'NEGATIVE' ? 4 : ed !== 'BASE' ? 2 : 0);
          return (
            rank[POWER_UP_METADATA[b.id].rarity] +
            edBonus(b.edition) -
            (rank[POWER_UP_METADATA[a.id].rarity] + edBonus(a.edition))
          );
        });
        const best = sorted[0];
        if (!best) {
          submitChoice(state, bot.id, { skipPack: true });
          return true;
        }
        const maxSlots = getMaxPowerUpSlots(state, bot);
        if (bot.powerUps.length >= maxSlots && best.edition !== 'NEGATIVE') {
          const commonSlot = bot.powerUps.find(
            (u) => POWER_UP_METADATA[u.id].rarity === 'COMMON' && u.edition === 'BASE'
          );
          if (POWER_UP_METADATA[best.id].rarity === 'RARE' && commonSlot) {
            submitChoice(state, bot.id, {
              powerUpId: best.id,
              replacePowerUpId: commonSlot.id,
            });
          } else {
            submitChoice(state, bot.id, { skipPack: true });
          }
        } else {
          submitChoice(state, bot.id, { powerUpId: best.id });
        }
        return true;
      }
      case 'POWER_SIPHON_PICK': {
        const target = choice.targets[0];
        if (target && target.powerUps.length > 0) {
          submitChoice(state, bot.id, {
            targetId: target.playerId,
            powerUpId: target.powerUps[0].id,
          });
          return true;
        }
        return false;
      }
      case 'POWER_SIPHON_REPLACE': {
        submitChoice(state, bot.id, { replacePowerUpId: bot.powerUps[0]?.id });
        return true;
      }
      case 'EXILE_EXCESS_POWERUP': {
        const nonNeg = [...bot.powerUps]
          .reverse()
          .find((u) => u.edition !== 'NEGATIVE');
        const pick = nonNeg ?? bot.powerUps[bot.powerUps.length - 1];
        submitChoice(state, bot.id, { replacePowerUpId: pick?.id });
        return true;
      }
    }
  }

  // 3. Action phase
  if (state.phase === 'ACTION_PHASE') {
    const activeId = getActivePlayerId(state);
    const bot = getPlayer(state, activeId);
    if (!bot || !bot.isBot || !bot.alive) return false;

    // Prioritize clearing an attached TIME_BOMB (works even while BLOCKED!)
    if (bot.attachedTimeBomb && bot.attachedTimeBomb.ticksRemaining <= 2) {
      const counterCard =
        bot.hand.find((c) => c.type === 'DEFUSE') ??
        bot.hand.find((c) => c.type === 'TIME_BOMB') ??
        bot.hand.find((c) => c.type === 'BOMB');
      if (counterCard && counterAttachedTimeBomb(state, bot.id, counterCard.id).ok) {
        return true;
      }
    }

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
      if (
        (c.type === 'JUNKYARD' || c.type === 'SALVAGE') &&
        state.discardPile.length === 0
      ) {
        return false;
      }
      if (!isChaosMode(state) && isBoosterCardType(c.type)) return false;
      if (
        c.type === 'POWER_SIPHON' &&
        !state.players.some(
          (p) =>
            p.alive &&
            p.id !== bot.id &&
            p.powerUps.length > 0 &&
            !hasPowerUp(state, p, 'FORTIFY')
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
        playable.find((c) => c.type === 'TIME_BOMB') ??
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
