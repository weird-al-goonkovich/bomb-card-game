import express from 'express';
import http from 'http';
import cors from 'cors';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Server, type Socket } from 'socket.io';
import {
  createChaosDeckConfig,
  createDefaultDeckConfig,
  createQuickDeckConfig,
  type ClientToServerEvents,
  type ServerToClientEvents,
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
  playCard,
  reactCard,
  removePlayerInLobby,
  reorderPowerUps,
  resolveActionStack,
  serializeForPlayer,
  startGame,
  submitChoice,
  updateDeckConfig,
  updateRoomSettings,
  type ServerGameState,
} from './engine.js';
import { runBotStep } from './bot.js';

const PORT = Number(process.env.PORT || 3001);

const app = express();
app.use(
  cors({
    origin: '*',
    credentials: false,
  })
);
app.use(express.json());

app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    game: 'BOMB!',
    version: '4.1.0',
    rooms: rooms.size,
    timestamp: Date.now(),
  });
});

// Serve built Web Client (client/dist) if present so the same live URL hosts the Web Version!
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistDir = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(path.join(clientDistDir, 'index.html'))) {
  app.use(express.static(clientDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/socket.io') || req.path === '/health') {
      return next();
    }
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.status(200).json({
      name: 'BOMB! v4.0 Multiplayer Game Server',
      status: 'online',
      health: '/health',
    });
  });
}

const server = http.createServer(app);

const io = new Server<ClientToServerEvents, ServerToClientEvents>(server, {
  cors: {
    origin: (_origin, callback) => {
      callback(null, true);
    },
    methods: ['GET', 'POST'],
  },
  transports: ['websocket', 'polling'],
  pingInterval: 20000,
  pingTimeout: 30000,
});

interface RoomRecord {
  state: ServerGameState;
  stateVersion: number;
  reactionTimer: NodeJS.Timeout | null;
  turnTimer: NodeJS.Timeout | null;
  botTimer: NodeJS.Timeout | null;
  lastActivity: number;
}

function clearRoomTimers(record: RoomRecord): void {
  if (record.reactionTimer) {
    clearTimeout(record.reactionTimer);
    record.reactionTimer = null;
  }
  if (record.turnTimer) {
    clearTimeout(record.turnTimer);
    record.turnTimer = null;
  }
  if (record.botTimer) {
    clearTimeout(record.botTimer);
    record.botTimer = null;
  }
}

const rooms = new Map<string, RoomRecord>();
const socketMembership = new Map<
  string,
  { roomCode: string; playerId: string }
>();

const BOT_NAMES = [
  'CPU-BYTE',
  'CPU-VOLT',
  'CPU-FLUX',
  'CPU-NOVA',
  'CPU-ZERO',
  'CPU-CORE',
  'CPU-APEX',
  'CPU-ECHO',
];

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(2).toString('hex').toUpperCase();
}

function generateToken(): string {
  return crypto.randomBytes(16).toString('hex');
}

function createRoomRecord(roomCode: string): RoomRecord {
  const record: RoomRecord = {
    state: createRoomState(roomCode, {
      onDeckReshuffled: (count, message) => {
        io.to(roomCode).emit('deck:reshuffled', { count, message });
      },
      onPowerUpTriggered: (playerId, powerUpId, label, exiled, edition) => {
        io.to(roomCode).emit('powerup:triggered', {
          playerId,
          powerUpId,
          label,
          exiled,
          edition,
        });
      },
      onBanner: (message, tone) => {
        io.to(roomCode).emit('banner:notify', { message, tone });
      },
    }),
    stateVersion: 0,
    reactionTimer: null,
    turnTimer: null,
    botTimer: null,
    lastActivity: Date.now(),
  };
  rooms.set(roomCode, record);
  return record;
}

function syncRoom(record: RoomRecord): void {
  record.lastActivity = Date.now();
  record.stateVersion += 1;
  const expectedVersion = record.stateVersion;
  const { state } = record;

  // Always clear all previous timers before scheduling new ones (prevents ghost timers!)
  clearRoomTimers(record);

  for (const player of state.players) {
    if (player.socketId) {
      io.to(player.socketId).emit(
        'state:update',
        serializeForPlayer(state, player.id)
      );
    }
  }

  if (state.phase === 'LOBBY' || state.phase === 'GAME_OVER') {
    return;
  }

  // Reaction timer
  if (state.phase === 'REACTION_PHASE' && state.reactionDeadline) {
    const delay = Math.max(50, state.reactionDeadline - Date.now());
    record.reactionTimer = setTimeout(() => {
      record.reactionTimer = null;
      if (
        record.stateVersion === expectedVersion &&
        record.state.phase === 'REACTION_PHASE'
      ) {
        resolveActionStack(record.state);
        syncRoom(record);
      }
    }, delay);
  }

  // Turn timer (AFK auto-advance)
  if (
    state.settings.turnTimerSec > 0 &&
    state.turnDeadline &&
    (state.phase === 'ACTION_PHASE' || state.phase === 'PENDING_CHOICE')
  ) {
    const delay = Math.max(100, state.turnDeadline - Date.now());
    record.turnTimer = setTimeout(() => {
      record.turnTimer = null;
      if (
        record.stateVersion === expectedVersion &&
        handleTurnTimeout(record.state)
      ) {
        syncRoom(record);
      }
    }, delay);
  }

  // Bot timer
  const needsBot =
    (state.phase === 'REACTION_PHASE' &&
      state.reactionEligiblePlayerIds.some((id) => {
        const p = getPlayer(state, id);
        return Boolean(
          p && p.isBot && p.alive && !state.reactionAcceptedIds.includes(id)
        );
      })) ||
    (state.phase === 'PENDING_CHOICE' &&
      Boolean(
        state.pendingChoice &&
          getPlayer(state, state.pendingChoice.actorId)?.isBot
      )) ||
    (state.phase === 'ACTION_PHASE' &&
      Boolean(
        state.turnOrder[state.currentTurnIndex] &&
          getPlayer(state, state.turnOrder[state.currentTurnIndex])?.isBot
      ));

  if (needsBot) {
    const botDelay = state.phase === 'REACTION_PHASE' ? 850 : 950;
    record.botTimer = setTimeout(() => {
      record.botTimer = null;
      if (
        record.stateVersion === expectedVersion &&
        runBotStep(record.state)
      ) {
        syncRoom(record);
      }
    }, botDelay);
  }
}

function cleanupRoomIfEmpty(roomCode: string): void {
  const record = rooms.get(roomCode);
  if (!record) return;
  const hasHuman = record.state.players.some((p) => !p.isBot && p.connected);
  if (!hasHuman && record.state.phase === 'LOBBY') {
    if (record.reactionTimer) clearTimeout(record.reactionTimer);
    if (record.turnTimer) clearTimeout(record.turnTimer);
    if (record.botTimer) clearTimeout(record.botTimer);
    rooms.delete(roomCode);
  }
}

setInterval(() => {
  const now = Date.now();
  for (const [code, record] of rooms.entries()) {
    const anyConnected = record.state.players.some(
      (p) => p.connected && !p.isBot
    );
    if (!anyConnected && now - record.lastActivity > 60 * 60 * 1000) {
      if (record.reactionTimer) clearTimeout(record.reactionTimer);
      if (record.turnTimer) clearTimeout(record.turnTimer);
      if (record.botTimer) clearTimeout(record.botTimer);
      rooms.delete(code);
    }
  }
}, 5 * 60 * 1000);

function getMembership(socket: Socket) {
  const mem = socketMembership.get(socket.id);
  if (!mem) return null;
  const record = rooms.get(mem.roomCode);
  if (!record) return null;
  return { record, playerId: mem.playerId };
}

io.on('connection', (socket) => {
  socket.on('room:create', ({ playerName, playerToken }, ack) => {
    const code = generateRoomCode();
    const record = createRoomRecord(code);
    const token = playerToken || generateToken();
    const res = addPlayer(record.state, {
      name: playerName || 'PLAYER 1',
      socketId: socket.id,
      token,
      isBot: false,
    });
    if (!res.ok || !res.player) {
      ack({ ok: false, error: res.error || 'FAILED TO CREATE ROOM' });
      return;
    }
    socket.join(code);
    socketMembership.set(socket.id, { roomCode: code, playerId: res.player.id });
    syncRoom(record);
    ack({
      ok: true,
      roomCode: code,
      playerId: res.player.id,
      playerToken: token,
    });
  });

  socket.on('room:join', ({ roomCode, playerName, playerToken }, ack) => {
    const code = (roomCode || '').trim().toUpperCase();
    const record = rooms.get(code);
    if (!record) {
      ack({ ok: false, error: `ROOM ${code || '????'} NOT FOUND` });
      return;
    }

    if (playerToken) {
      const existing = record.state.players.find(
        (p) => p.token === playerToken
      );
      if (existing) {
        existing.socketId = socket.id;
        existing.connected = true;
        socket.join(code);
        socketMembership.set(socket.id, {
          roomCode: code,
          playerId: existing.id,
        });
        syncRoom(record);
        ack({
          ok: true,
          roomCode: code,
          playerId: existing.id,
          playerToken: existing.token,
        });
        return;
      }
    }

    const token = playerToken || generateToken();
    const res = addPlayer(record.state, {
      name: playerName || 'PLAYER',
      socketId: socket.id,
      token,
      isBot: false,
    });
    if (!res.ok || !res.player) {
      ack({ ok: false, error: res.error || 'FAILED TO JOIN ROOM' });
      return;
    }
    socket.join(code);
    socketMembership.set(socket.id, { roomCode: code, playerId: res.player.id });
    syncRoom(record);
    ack({
      ok: true,
      roomCode: code,
      playerId: res.player.id,
      playerToken: token,
    });
  });

  socket.on('room:rejoin', ({ roomCode, playerToken }, ack) => {
    const code = (roomCode || '').trim().toUpperCase();
    const record = rooms.get(code);
    if (!record) {
      ack({ ok: false, error: 'ROOM EXPIRED OR NOT FOUND' });
      return;
    }
    const existing = record.state.players.find((p) => p.token === playerToken);
    if (!existing) {
      ack({ ok: false, error: 'SESSION TOKEN NOT FOUND IN ROOM' });
      return;
    }
    existing.socketId = socket.id;
    existing.connected = true;
    socket.join(code);
    socketMembership.set(socket.id, { roomCode: code, playerId: existing.id });
    syncRoom(record);
    ack({
      ok: true,
      roomCode: code,
      playerId: existing.id,
      playerToken: existing.token,
    });
  });

  socket.on('room:leave', () => {
    const mem = getMembership(socket);
    if (!mem) return;
    const { record, playerId } = mem;
    socket.leave(record.state.roomCode);
    socketMembership.delete(socket.id);
    if (record.state.phase === 'LOBBY') {
      removePlayerInLobby(record.state, playerId);
      syncRoom(record);
      cleanupRoomIfEmpty(record.state.roomCode);
    } else {
      const p = getPlayer(record.state, playerId);
      if (p) {
        p.connected = false;
        p.socketId = null;
      }
      handlePlayerDisconnect(record.state, playerId);
      syncRoom(record);
    }
  });

  socket.on('room:addBot', (ack) => {
    const mem = getMembership(socket);
    if (!mem) return ack?.({ ok: false, error: 'NOT IN A ROOM' });
    const { record, playerId } = mem;
    const requester = getPlayer(record.state, playerId);
    if (!requester?.isHost) {
      return ack?.({ ok: false, error: 'ONLY HOST CAN ADD BOTS' });
    }
    const usedNames = new Set(record.state.players.map((p) => p.name));
    const botName =
      BOT_NAMES.find((n) => !usedNames.has(n)) ??
      `CPU-${record.state.players.length + 1}`;
    const res = addPlayer(record.state, {
      name: botName,
      socketId: null,
      token: generateToken(),
      isBot: true,
    });
    if (!res.ok) {
      socket.emit('error:toast', { message: res.error || 'CANNOT ADD BOT' });
      return ack?.({ ok: false, error: res.error });
    }
    syncRoom(record);
    ack?.({ ok: true });
  });

  socket.on('room:removeBot', ({ botId }, ack) => {
    const mem = getMembership(socket);
    if (!mem) return ack?.({ ok: false, error: 'NOT IN A ROOM' });
    const { record, playerId } = mem;
    const requester = getPlayer(record.state, playerId);
    if (!requester?.isHost) {
      return ack?.({ ok: false, error: 'ONLY HOST CAN REMOVE BOTS' });
    }
    const target = getPlayer(record.state, botId);
    if (!target || !target.isBot) {
      return ack?.({ ok: false, error: 'BOT NOT FOUND' });
    }
    removePlayerInLobby(record.state, botId);
    syncRoom(record);
    ack?.({ ok: true });
  });

  socket.on('room:updateSettings', ({ settings }, ack) => {
    const mem = getMembership(socket);
    if (!mem) return ack?.({ ok: false, error: 'NOT IN A ROOM' });
    const { record, playerId } = mem;
    const requester = getPlayer(record.state, playerId);
    if (!requester?.isHost) {
      return ack?.({ ok: false, error: 'ONLY HOST CAN UPDATE SETTINGS' });
    }
    const res = updateRoomSettings(record.state, settings);
    if (!res.ok) {
      socket.emit('error:toast', { message: res.error || 'INVALID SETTINGS' });
      return ack?.(res);
    }
    syncRoom(record);
    ack?.({ ok: true });
  });

  socket.on('room:updateDeck', ({ deckConfig }, ack) => {
    const mem = getMembership(socket);
    if (!mem) return ack?.({ ok: false, error: 'NOT IN A ROOM' });
    const { record, playerId } = mem;
    const requester = getPlayer(record.state, playerId);
    if (!requester?.isHost) {
      return ack?.({ ok: false, error: 'ONLY HOST CAN MODIFY DECK CONFIG' });
    }
    const res = updateDeckConfig(record.state, deckConfig);
    if (!res.ok) return ack?.(res);
    syncRoom(record);
    ack?.({ ok: true });
  });

  socket.on('room:applyPreset', ({ preset }, ack) => {
    const mem = getMembership(socket);
    if (!mem) return ack?.({ ok: false, error: 'NOT IN A ROOM' });
    const { record, playerId } = mem;
    const requester = getPlayer(record.state, playerId);
    if (!requester?.isHost) {
      return ack?.({ ok: false, error: 'ONLY HOST CAN APPLY PRESETS' });
    }
    const mode = record.state.settings.gameMode;
    const cfg =
      preset === 'QUICK_80'
        ? createQuickDeckConfig(mode)
        : preset === 'CHAOS'
        ? createChaosDeckConfig(mode)
        : createDefaultDeckConfig(mode);
    const res = updateDeckConfig(record.state, cfg);
    if (!res.ok) return ack?.(res);
    syncRoom(record);
    ack?.({ ok: true });
  });

  socket.on('room:autoScaleDeck', (ack) => {
    const mem = getMembership(socket);
    if (!mem) return ack?.({ ok: false, error: 'NOT IN A ROOM' });
    const { record, playerId } = mem;
    const requester = getPlayer(record.state, playerId);
    if (!requester?.isHost) {
      return ack?.({ ok: false, error: 'ONLY HOST CAN AUTO-SCALE DECK' });
    }
    const res = applyAutoScaleDeck(record.state);
    if (!res.ok) return ack?.(res);
    syncRoom(record);
    ack?.({ ok: true });
  });

  socket.on('game:start', (ack) => {
    const mem = getMembership(socket);
    if (!mem) return ack?.({ ok: false, error: 'NOT IN A ROOM' });
    const { record, playerId } = mem;
    const requester = getPlayer(record.state, playerId);
    if (!requester?.isHost) {
      return ack?.({ ok: false, error: 'ONLY HOST CAN START MATCH' });
    }
    const res = startGame(record.state);
    if (!res.ok) {
      socket.emit('error:toast', { message: res.error || 'CANNOT START' });
      return ack?.(res);
    }
    syncRoom(record);
    ack?.({ ok: true });
  });

  socket.on('game:restart', (ack) => {
    const mem = getMembership(socket);
    if (!mem) return ack?.({ ok: false, error: 'NOT IN A ROOM' });
    const { record, playerId } = mem;
    const requester = getPlayer(record.state, playerId);
    if (!requester?.isHost) {
      return ack?.({ ok: false, error: 'ONLY HOST CAN RESTART' });
    }
    record.state.phase = 'LOBBY';
    record.state.winnerId = null;
    record.state.actionStack = [];
    record.state.pendingChoice = null;
    record.state.drawQueue = [];
    record.state.packQueue = [];
    record.state.bombQueue = [];
    record.state.excessExileQueue = [];
    record.state.monochromeActive = false;
    record.state.turnDeadline = null;
    record.state.reactionDeadline = null;
    for (const p of record.state.players) {
      p.alive = true;
      p.hand = [];
      p.powerUps = [];
      p.blocked = false;
      p.skipDraw = false;
      p.attachedTimeBomb = null;
      p.smokeScreened = false;
      p.minimalistShield = false;
      p.fortifyCharges = 0;
    }
    syncRoom(record);
    ack?.({ ok: true });
  });

  socket.on('game:playCard', ({ cardId, targetId, siphonPowerUpId }, ack) => {
    const mem = getMembership(socket);
    if (!mem) return ack?.({ ok: false, error: 'NOT IN A ROOM' });
    const { record, playerId } = mem;
    const res = playCard(
      record.state,
      playerId,
      cardId,
      targetId,
      siphonPowerUpId
    );
    if (!res.ok) {
      socket.emit('error:toast', { message: res.error || 'INVALID PLAY' });
      return ack?.(res);
    }
    syncRoom(record);
    ack?.({ ok: true });
  });

  socket.on('game:react', ({ cardId }, ack) => {
    const mem = getMembership(socket);
    if (!mem) return ack?.({ ok: false, error: 'NOT IN A ROOM' });
    const { record, playerId } = mem;
    const res = reactCard(record.state, playerId, cardId);
    if (!res.ok) {
      socket.emit('error:toast', { message: res.error || 'INVALID REACTION' });
      return ack?.(res);
    }
    syncRoom(record);
    ack?.({ ok: true });
  });

  socket.on('game:acceptReaction', (ack) => {
    const mem = getMembership(socket);
    if (!mem) return ack?.({ ok: false, error: 'NOT IN A ROOM' });
    const { record, playerId } = mem;
    const res = acceptReaction(record.state, playerId);
    if (!res.ok) return ack?.(res);
    syncRoom(record);
    ack?.({ ok: true });
  });

  socket.on('game:submitChoice', (payload, ack) => {
    const mem = getMembership(socket);
    if (!mem) return ack?.({ ok: false, error: 'NOT IN A ROOM' });
    const { record, playerId } = mem;
    const res = submitChoice(record.state, playerId, payload);
    if (!res.ok) {
      socket.emit('error:toast', { message: res.error || 'INVALID CHOICE' });
      return ack?.(res);
    }
    syncRoom(record);
    ack?.({ ok: true });
  });

  socket.on('game:reorderPowerUps', ({ fromIndex, toIndex }, ack) => {
    const mem = getMembership(socket);
    if (!mem) return ack?.({ ok: false, error: 'NOT IN A ROOM' });
    const { record, playerId } = mem;
    const res = reorderPowerUps(record.state, playerId, fromIndex, toIndex);
    if (!res.ok) {
      socket.emit('error:toast', { message: res.error || 'CANNOT REORDER' });
      return ack?.(res);
    }
    syncRoom(record);
    ack?.({ ok: true });
  });

  socket.on('game:counterTimeBomb', ({ cardId }, ack) => {
    const mem = getMembership(socket);
    if (!mem) return ack?.({ ok: false, error: 'NOT IN A ROOM' });
    const { record, playerId } = mem;
    const res = counterAttachedTimeBomb(record.state, playerId, cardId);
    if (!res.ok) {
      socket.emit('error:toast', {
        message: res.error || 'CANNOT COUNTER TIME BOMB',
      });
      return ack?.(res);
    }
    syncRoom(record);
    ack?.({ ok: true });
  });

  socket.on('powerup:activate', ({ powerUpId }, ack) => {
    const mem = getMembership(socket);
    if (!mem) return ack?.({ ok: false, error: 'NOT IN A ROOM' });
    const { record, playerId } = mem;
    const res = activatePowerUp(record.state, playerId, powerUpId);
    if (!res.ok) {
      socket.emit('error:toast', {
        message: res.error || 'CANNOT ACTIVATE POWER-UP',
      });
      return ack?.(res);
    }
    syncRoom(record);
    ack?.({ ok: true });
  });

  socket.on('game:endTurn', (ack) => {
    const mem = getMembership(socket);
    if (!mem) return ack?.({ ok: false, error: 'NOT IN A ROOM' });
    const { record, playerId } = mem;
    const res = endTurn(record.state, playerId);
    if (!res.ok) {
      socket.emit('error:toast', { message: res.error || 'CANNOT END TURN' });
      return ack?.(res);
    }
    syncRoom(record);
    ack?.({ ok: true });
  });

  socket.on('disconnect', () => {
    const mem = getMembership(socket);
    if (!mem) return;
    const { record, playerId } = mem;
    socketMembership.delete(socket.id);
    const p = getPlayer(record.state, playerId);
    if (p) {
      p.connected = false;
      p.socketId = null;
    }
    handlePlayerDisconnect(record.state, playerId);
    syncRoom(record);
    cleanupRoomIfEmpty(record.state.roomCode);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`BOMB! v4.0 Game Server listening on port ${PORT}`);
});
