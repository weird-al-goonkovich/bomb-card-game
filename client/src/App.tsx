import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CARD_METADATA,
  GROUP_LABELS,
  validateDeckConfig,
  type CardInstance,
  type DeckConfig,
  type SanitizedGameState,
} from '@bomb/shared';
import {
  createGameSocket,
  getActiveServerUrl,
  getLastRoom,
  getOrCreatePlayerToken,
  saveLastRoom,
  setServerUrlOverride,
  type GameSocket,
} from './socket';
import { CardTile } from './components/CardTile';
import { CardArtwork } from './components/CardArtwork';
import { DeckEditor } from './components/DeckEditor';
import { SettingsModal } from './components/SettingsModal';

const DirectionArrowSvg: React.FC<{ direction: 1 | -1 }> = ({ direction }) => (
  <svg
    width="24"
    height="24"
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={direction === -1 ? '-scale-x-100' : ''}
  >
    <rect x="4" y="2" width="7" height="2" fill="#D946EF" />
    <rect x="11" y="3" width="2" height="6" fill="#D946EF" />
    <rect x="10" y="9" width="4" height="2" fill="#FFFFFF" />
    <rect x="11" y="11" width="2" height="2" fill="#FFFFFF" />
    <rect x="3" y="4" width="2" height="7" fill="#D946EF" />
    <rect x="5" y="11" width="5" height="2" fill="#D946EF" />
  </svg>
);

export default function App() {
  const [serverUrl, setServerUrl] = useState<string>(getActiveServerUrl());
  const [connected, setConnected] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const [playerName, setPlayerName] = useState(() => {
    try {
      return localStorage.getItem('bomb_player_name') || 'PLAYER1';
    } catch {
      return 'PLAYER1';
    }
  });
  const [joinCode, setJoinCode] = useState('');
  const [lobbyTab, setLobbyTab] = useState<'PLAYERS' | 'DECK'>('PLAYERS');

  const [gameState, setGameState] = useState<SanitizedGameState | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    message: string;
    tone: string;
  } | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());

  const socketRef = useRef<GameSocket | null>(null);
  const tokenRef = useRef<string>(getOrCreatePlayerToken());
  const logEndRef = useRef<HTMLDivElement | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!banner) return;
    const t = setTimeout(() => setBanner(null), 3200);
    return () => clearTimeout(t);
  }, [banner]);

  // Live reaction countdown ticker
  useEffect(() => {
    if (gameState?.phase !== 'REACTION_PHASE' || !gameState.reactionDeadline) {
      return;
    }
    const id = setInterval(() => setNowMs(Date.now()), 80);
    return () => clearInterval(id);
  }, [gameState?.phase, gameState?.reactionDeadline]);

  // Scroll combat log to bottom
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [gameState?.logs.length]);

  // Socket connection + auto-rejoin
  useEffect(() => {
    const sock = createGameSocket(serverUrl);
    socketRef.current = sock;

    sock.on('connect', () => {
      setConnected(true);
      const lastRoom = getLastRoom();
      if (lastRoom) {
        sock.emit(
          'room:rejoin',
          { roomCode: lastRoom, playerToken: tokenRef.current },
          (res) => {
            if (!res.ok) {
              saveLastRoom(null);
            }
          }
        );
      }
    });

    sock.on('disconnect', () => {
      setConnected(false);
    });

    sock.on('state:update', (nextState) => {
      setGameState(nextState);
    });

    sock.on('deck:reshuffled', ({ message }) => {
      setBanner({ message, tone: 'system' });
    });

    sock.on('banner:notify', ({ message, tone }) => {
      setBanner({ message, tone });
    });

    sock.on('error:toast', ({ message }) => {
      showToast(message);
    });

    return () => {
      sock.disconnect();
      socketRef.current = null;
    };
  }, [serverUrl]);

  // Clear selection if card no longer in hand
  useEffect(() => {
    if (!gameState || !selectedCardId) return;
    if (!gameState.myHand.some((c) => c.id === selectedCardId)) {
      setSelectedCardId(null);
    }
  }, [gameState, selectedCardId]);

  const me = useMemo(
    () => gameState?.players.find((p) => p.id === gameState.myId) ?? null,
    [gameState]
  );

  const selectedCard: CardInstance | null = useMemo(() => {
    if (!gameState || !selectedCardId) return null;
    return gameState.myHand.find((c) => c.id === selectedCardId) ?? null;
  }, [gameState, selectedCardId]);

  const isMyTurn = Boolean(
    gameState &&
      gameState.phase === 'ACTION_PHASE' &&
      gameState.activePlayerId === gameState.myId &&
      me?.alive
  );

  const canIReact = Boolean(
    gameState &&
      gameState.phase === 'REACTION_PHASE' &&
      me?.alive &&
      gameState.actionStack.length > 0 &&
      !gameState.reactionAcceptedIds.includes(gameState.myId)
  );

  const isEligibleAcceptor = Boolean(
    gameState &&
      gameState.phase === 'REACTION_PHASE' &&
      gameState.reactionEligiblePlayerIds.includes(gameState.myId) &&
      !gameState.reactionAcceptedIds.includes(gameState.myId)
  );

  const handleSaveServer = (nextUrl: string | null) => {
    setServerUrlOverride(nextUrl);
    saveLastRoom(null);
    setGameState(null);
    setServerUrl(getActiveServerUrl());
  };

  const handleCreateRoom = () => {
    const clean = playerName.trim().toUpperCase() || 'PLAYER1';
    try {
      localStorage.setItem('bomb_player_name', clean);
    } catch {
      // ignore
    }
    socketRef.current?.emit(
      'room:create',
      { playerName: clean, playerToken: tokenRef.current },
      (res) => {
        if (!res.ok) {
          showToast(res.error || 'FAILED TO CREATE ROOM');
        } else if (res.roomCode) {
          saveLastRoom(res.roomCode);
        }
      }
    );
  };

  const handleJoinRoom = () => {
    const clean = playerName.trim().toUpperCase() || 'PLAYER';
    const code = joinCode.trim().toUpperCase();
    if (code.length !== 4) {
      showToast('ENTER A 4-LETTER ROOM CODE');
      return;
    }
    try {
      localStorage.setItem('bomb_player_name', clean);
    } catch {
      // ignore
    }
    socketRef.current?.emit(
      'room:join',
      { roomCode: code, playerName: clean, playerToken: tokenRef.current },
      (res) => {
        if (!res.ok) {
          showToast(res.error || 'FAILED TO JOIN ROOM');
        } else if (res.roomCode) {
          saveLastRoom(res.roomCode);
        }
      }
    );
  };

  const handleLeaveRoom = () => {
    socketRef.current?.emit('room:leave');
    saveLastRoom(null);
    setGameState(null);
    setSelectedCardId(null);
  };

  const handlePlaySelected = () => {
    if (!selectedCard || !gameState) return;
    if (gameState.phase === 'REACTION_PHASE') {
      socketRef.current?.emit('game:react', { cardId: selectedCard.id }, (res) => {
        if (!res?.ok && res?.error) showToast(res.error);
        else setSelectedCardId(null);
      });
    } else {
      socketRef.current?.emit(
        'game:playCard',
        { cardId: selectedCard.id },
        (res) => {
          if (!res?.ok && res?.error) showToast(res.error);
          else setSelectedCardId(null);
        }
      );
    }
  };

  const handleDeckChange = (next: DeckConfig) => {
    socketRef.current?.emit('room:updateDeck', { deckConfig: next });
  };

  const handleDeckPreset = (preset: 'STANDARD' | 'CHAOS' | 'RESET') => {
    socketRef.current?.emit('room:applyPreset', { preset });
  };

  const getPlayerName = (id: string | null | undefined) => {
    if (!id || !gameState) return 'SYSTEM';
    return gameState.players.find((p) => p.id === id)?.name ?? id;
  };

  const reactionRemainingPct = useMemo(() => {
    if (!gameState?.reactionDeadline) return 0;
    const rem = Math.max(0, gameState.reactionDeadline - nowMs);
    return Math.min(100, (rem / 8000) * 100);
  }, [gameState?.reactionDeadline, nowMs]);

  const reactionRemainingSec = useMemo(() => {
    if (!gameState?.reactionDeadline) return '0.0';
    const rem = Math.max(0, gameState.reactionDeadline - nowMs);
    return (rem / 1000).toFixed(1);
  }, [gameState?.reactionDeadline, nowMs]);

  // =================== TITLE / HOME SCREEN ===================
  if (!gameState) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center p-4">
        {showSettings && (
          <SettingsModal
            currentUrl={serverUrl}
            onSave={handleSaveServer}
            onClose={() => setShowSettings(false)}
          />
        )}

        <div className="pixel-panel w-full max-w-lg p-6">
          <div className="flex items-center justify-between border-b-2 border-[#2B2B3D] pb-4">
            <div className="flex items-center gap-3">
              <CardArtwork type="BOMB" size={44} />
              <div>
                <h1 className="font-pixel text-2xl tracking-wider text-[#FF2A55] drop-shadow-[0_0_12px_rgba(255,42,85,0.65)]">
                  BOMB!
                </h1>
                <div className="font-pixel text-[8px] text-[#00F0FF]">
                  8-BIT RETRO MULTIPLAYER EDITION
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="pixel-btn bg-[#101016] px-3 py-2 text-[9px] text-[#F8FAFC]"
            >
              SERVER
            </button>
          </div>

          <div className="mt-4 flex items-center justify-between border-2 border-[#232333] bg-[#0D0D14] px-3 py-2">
            <span className="font-pixel text-[8px] text-slate-400">
              UPLINK STATUS
            </span>
            <span
              className={`font-pixel text-[9px] ${
                connected ? 'text-[#39FF14]' : 'text-[#FF2A55]'
              }`}
            >
              {connected ? 'ONLINE' : 'CONNECTING...'}
            </span>
          </div>

          <div className="mt-5 space-y-4">
            <div>
              <label className="font-pixel text-[9px] text-[#00F0FF]">
                CALLSIGN (PLAYER NAME)
              </label>
              <input
                type="text"
                maxLength={16}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value.toUpperCase())}
                className="mt-1.5 w-full border-2 border-[#2B2B3D] bg-[#09090D] px-3 py-2.5 font-pixel text-xs text-white outline-none focus:border-[#00F0FF]"
              />
            </div>

            <button
              type="button"
              disabled={!connected}
              onClick={handleCreateRoom}
              className="pixel-btn w-full bg-[#240B12] py-3.5 text-xs text-[#FF2A55]"
            >
              CREATE NEW ARENA
            </button>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t-2 border-[#232333]" />
              <span className="mx-3 font-pixel text-[8px] text-slate-500">
                OR JOIN CODE
              </span>
              <div className="flex-grow border-t-2 border-[#232333]" />
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                maxLength={4}
                placeholder="ABCD"
                value={joinCode}
                onChange={(e) =>
                  setJoinCode(
                    e.target.value.toUpperCase().replace(/[^A-Z]/g, '')
                  )
                }
                className="w-36 border-2 border-[#2B2B3D] bg-[#09090D] px-3 py-2.5 text-center font-pixel text-sm tracking-widest text-[#39FF14] outline-none focus:border-[#39FF14]"
              />
              <button
                type="button"
                disabled={!connected}
                onClick={handleJoinRoom}
                className="pixel-btn flex-1 bg-[#0B2214] py-2.5 text-xs text-[#39FF14]"
              >
                JOIN ARENA
              </button>
            </div>
          </div>

          {toast && (
            <div className="mt-4 border-2 border-[#FF2A55] bg-[#2A0B14] px-3 py-2 font-retro text-lg text-[#FF8CA3]">
              [ALERT] {toast}
            </div>
          )}

          <div className="mt-5 truncate text-center font-retro text-base text-slate-500">
            ENDPOINT: {serverUrl}
          </div>
        </div>
      </div>
    );
  }

  // =================== LOBBY SCREEN ===================
  if (gameState.phase === 'LOBBY') {
    const deckValidation = validateDeckConfig(
      gameState.deckConfig,
      gameState.players.length
    );

    return (
      <div className="mx-auto flex min-h-screen max-w-4xl flex-col gap-4 p-4">
        {showSettings && (
          <SettingsModal
            currentUrl={serverUrl}
            onSave={handleSaveServer}
            onClose={() => setShowSettings(false)}
          />
        )}

        <div className="pixel-panel flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3">
            <CardArtwork type="BOMB" size={36} />
            <div>
              <div className="font-pixel text-[9px] text-slate-400">
                ARENA ROOM CODE
              </div>
              <div className="font-pixel text-xl tracking-widest text-[#39FF14]">
                {gameState.roomCode}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(gameState.roomCode);
                showToast(`COPIED ROOM CODE: ${gameState.roomCode}`);
              }}
              className="pixel-btn bg-[#101016] px-3 py-2 text-[9px] text-[#00F0FF]"
            >
              COPY CODE
            </button>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="pixel-btn bg-[#101016] px-3 py-2 text-[9px] text-[#F8FAFC]"
            >
              SERVER
            </button>
            <button
              type="button"
              onClick={handleLeaveRoom}
              className="pixel-btn bg-[#101016] px-3 py-2 text-[9px] text-[#FF2A55]"
            >
              LEAVE
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setLobbyTab('PLAYERS')}
            className={`pixel-btn px-4 py-2.5 text-[10px] ${
              lobbyTab === 'PLAYERS'
                ? 'bg-[#1D1D2B] text-[#00F0FF]'
                : 'bg-[#101016] text-slate-400'
            }`}
          >
            PLAYERS ({gameState.players.length}/6)
          </button>
          <button
            type="button"
            onClick={() => setLobbyTab('DECK')}
            className={`pixel-btn px-4 py-2.5 text-[10px] ${
              lobbyTab === 'DECK'
                ? 'bg-[#1D1D2B] text-[#D946EF]'
                : 'bg-[#101016] text-slate-400'
            }`}
          >
            DECK CONFIG ({deckValidation.totalCards})
          </button>
        </div>

        <div className="pixel-panel flex-1 p-4">
          {lobbyTab === 'PLAYERS' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {gameState.players.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between border-2 border-[#2B2B3D] bg-[#101016] p-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-pixel text-[10px] text-white">
                          {p.name}
                        </span>
                        {p.isHost && (
                          <span className="border border-[#FF9900] px-1.5 py-0.5 font-pixel text-[7px] text-[#FF9900]">
                            HOST
                          </span>
                        )}
                        {p.isBot && (
                          <span className="border border-[#00F0FF] px-1.5 py-0.5 font-pixel text-[7px] text-[#00F0FF]">
                            BOT
                          </span>
                        )}
                        {p.id === gameState.myId && (
                          <span className="border border-[#39FF14] px-1.5 py-0.5 font-pixel text-[7px] text-[#39FF14]">
                            YOU
                          </span>
                        )}
                      </div>
                      <div className="mt-1 font-retro text-base text-slate-400">
                        STATUS: {p.connected ? 'READY' : 'RECONNECTING'}
                      </div>
                    </div>

                    {me?.isHost && p.isBot && (
                      <button
                        type="button"
                        onClick={() =>
                          socketRef.current?.emit('room:removeBot', {
                            botId: p.id,
                          })
                        }
                        className="pixel-btn bg-[#1A0A0F] px-2.5 py-1 text-[8px] text-[#FF2A55]"
                      >
                        REMOVE
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-[#232333] pt-4">
                {me?.isHost ? (
                  <>
                    <button
                      type="button"
                      disabled={gameState.players.length >= 6}
                      onClick={() => socketRef.current?.emit('room:addBot')}
                      className="pixel-btn bg-[#101016] px-4 py-3 text-[10px] text-[#00F0FF]"
                    >
                      + ADD BOT
                    </button>

                    <button
                      type="button"
                      disabled={
                        gameState.players.length < 2 || !deckValidation.valid
                      }
                      onClick={() => socketRef.current?.emit('game:start')}
                      className="pixel-btn bg-[#0C2610] px-6 py-3 text-xs text-[#39FF14]"
                    >
                      START MATCH
                    </button>
                  </>
                ) : (
                  <div className="font-pixel text-[10px] text-slate-400">
                    WAITING FOR HOST TO START MATCH...
                  </div>
                )}
              </div>
            </div>
          ) : (
            <DeckEditor
              deckConfig={gameState.deckConfig}
              playerCount={gameState.players.length}
              isHost={Boolean(me?.isHost)}
              onChange={handleDeckChange}
              onPreset={handleDeckPreset}
            />
          )}
        </div>

        {toast && (
          <div className="border-2 border-[#FF2A55] bg-[#2A0B14] px-3 py-2 font-retro text-lg text-[#FF8CA3]">
            [ALERT] {toast}
          </div>
        )}
      </div>
    );
  }

  // =================== ACTIVE GAME TABLE UI ===================
  const topStack =
    gameState.actionStack.length > 0
      ? gameState.actionStack[gameState.actionStack.length - 1]
      : null;

  const isChoiceForMe =
    gameState.phase === 'PENDING_CHOICE' &&
    gameState.pendingChoice?.actorId === gameState.myId;

  return (
    <div className="flex min-h-screen flex-col gap-3 p-2.5 sm:p-4">
      {showSettings && (
        <SettingsModal
          currentUrl={serverUrl}
          onSave={handleSaveServer}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Floating Retro Banner */}
      <AnimatePresence>
        {banner && (
          <motion.div
            initial={{ y: -40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -40, opacity: 0 }}
            className="pointer-events-none fixed left-1/2 top-4 z-50 -translate-x-1/2 border-4 border-[#00F0FF] bg-[#0D0D14] px-5 py-2.5 text-center shadow-[0_0_24px_rgba(0,240,255,0.45)]"
          >
            <span className="font-pixel text-[10px] text-white sm:text-xs">
              {banner.message}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top HUD Bar */}
      <header className="pixel-panel flex flex-wrap items-center justify-between gap-2 px-3 py-2">
        <div className="flex items-center gap-3">
          <CardArtwork type="BOMB" size={28} />
          <span className="font-pixel text-sm text-[#FF2A55]">BOMB!</span>
          <span className="border-2 border-[#2B2B3D] bg-[#09090D] px-2 py-1 font-pixel text-[9px] text-[#39FF14]">
            ROOM {gameState.roomCode}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 border-2 border-[#2B2B3D] bg-[#09090D] px-2.5 py-1">
            <DirectionArrowSvg direction={gameState.turnDirection} />
            <span className="font-pixel text-[8px] text-[#D946EF]">
              {gameState.turnDirection === 1 ? 'CLOCKWISE' : 'COUNTER-CW'}
            </span>
          </div>

          <span
            className={`font-pixel text-[8px] ${
              connected ? 'text-[#39FF14]' : 'text-[#FF2A55]'
            }`}
          >
            {connected ? 'LIVE' : 'RECONNECTING'}
          </span>

          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="pixel-btn bg-[#101016] px-2.5 py-1 text-[8px] text-[#F8FAFC]"
          >
            CFG
          </button>
          <button
            type="button"
            onClick={handleLeaveRoom}
            className="pixel-btn bg-[#101016] px-2.5 py-1 text-[8px] text-[#FF2A55]"
          >
            EXIT
          </button>
        </div>
      </header>

      {/* Turn Order Ring */}
      <section className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {gameState.turnOrder.map((pid, idx) => {
          const p = gameState.players.find((x) => x.id === pid);
          if (!p) return null;
          const isActive = gameState.activePlayerId === p.id;
          const isMe = p.id === gameState.myId;
          return (
            <div
              key={p.id}
              className={`border-2 bg-[#14141C] p-2.5 transition-all ${
                !p.alive
                  ? 'border-[#2A1419] opacity-45'
                  : isActive
                  ? 'border-[#39FF14] shadow-[0_0_14px_rgba(57,255,20,0.4)]'
                  : 'border-[#2B2B3D]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate font-pixel text-[9px] text-white">
                  {idx + 1}. {p.name}
                </span>
                {isMe && (
                  <span className="font-pixel text-[7px] text-[#00F0FF]">
                    YOU
                  </span>
                )}
              </div>

              <div className="mt-1.5 flex items-center justify-between font-retro text-lg text-slate-300">
                <span>CARDS: {p.handCount}</span>
                {!p.alive && (
                  <span className="font-pixel text-[7px] text-[#FF2A55]">
                    OUT
                  </span>
                )}
              </div>

              <div className="mt-1 flex flex-wrap gap-1">
                {isActive && p.alive && (
                  <span className="bg-[#39FF14] px-1.5 py-0.5 font-pixel text-[7px] text-black">
                    ACTIVE
                  </span>
                )}
                {p.blocked && (
                  <span className="bg-[#FF9900] px-1.5 py-0.5 font-pixel text-[7px] text-black">
                    BLOCKED
                  </span>
                )}
                {p.skipDraw && (
                  <span className="bg-[#00F0FF] px-1.5 py-0.5 font-pixel text-[7px] text-black">
                    SKIPPED
                  </span>
                )}
              </div>

              {/* Private Revealed Hand (via REVEAL) */}
              {p.revealedHand && p.revealedHand.length > 0 && (
                <div className="mt-2 border-t border-[#D946EF] pt-1.5">
                  <div className="font-pixel text-[7px] text-[#D946EF]">
                    REVEALED HAND:
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {p.revealedHand.map((rc) => (
                      <span
                        key={rc.id}
                        className="border px-1 py-0.5 font-pixel text-[6px]"
                        style={{
                          borderColor: CARD_METADATA[rc.type].color,
                          color: CARD_METADATA[rc.type].color,
                        }}
                      >
                        {CARD_METADATA[rc.type].shortLabel}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>

      {/* Center Arena + Combat Log */}
      <section className="grid flex-1 grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Table Center (Piles + Reaction Stack) */}
        <div className="pixel-panel flex flex-col justify-between gap-4 p-4 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-around gap-4">
            {/* Draw Pile */}
            <div className="flex flex-col items-center gap-2">
              <div className="pixel-card flex h-36 w-24 flex-col items-center justify-center border-[#00F0FF] bg-[#101016] p-2">
                <CardArtwork type="SHUFFLE" size={44} />
                <span className="mt-2 font-pixel text-[8px] text-[#00F0FF]">
                  DRAW PILE
                </span>
                <span className="mt-1 font-pixel text-sm text-white">
                  {gameState.deckCount}
                </span>
              </div>
              {gameState.drawQueueCount > 0 && (
                <span className="font-pixel text-[8px] text-[#39FF14]">
                  QUEUED DRAWS: {gameState.drawQueueCount}
                </span>
              )}
            </div>

            {/* Action Stack / Reaction Status */}
            <div className="flex min-w-[240px] flex-1 flex-col items-center justify-center gap-2 border-2 border-[#232333] bg-[#0B0B11] p-3">
              <div className="font-pixel text-[9px] text-slate-400">
                PHASE: <span className="text-[#00F0FF]">{gameState.phase}</span>
              </div>

              {gameState.phase === 'REACTION_PHASE' && topStack ? (
                <div className="w-full space-y-2.5 text-center">
                  <div
                    className="font-pixel text-[10px]"
                    style={{ color: CARD_METADATA[topStack.card.type].color }}
                  >
                    STACK ({gameState.actionStack.length}):{' '}
                    {CARD_METADATA[topStack.card.type].label}
                  </div>
                  <div className="font-retro text-lg text-slate-200">
                    {topStack.source === 'DRAW_BOMB'
                      ? `${getPlayerName(topStack.targetId)} DREW A BOMB!`
                      : topStack.isGlobal
                      ? `GLOBAL CARD BY ${getPlayerName(topStack.actorId)}`
                      : topStack.targetId
                      ? `${getPlayerName(topStack.actorId)} -> ${getPlayerName(
                          topStack.targetId
                        )}`
                      : `CAST BY ${getPlayerName(topStack.actorId)}`}
                  </div>

                  {/* 8-Second Countdown Bar */}
                  <div className="h-4 w-full border-2 border-[#2B2B3D] bg-[#09090D]">
                    <div
                      className="h-full transition-all duration-75"
                      style={{
                        width: `${reactionRemainingPct}%`,
                        backgroundColor:
                          topStack.card.type === 'BOMB' ? '#FF2A55' : '#00F0FF',
                      }}
                    />
                  </div>
                  <div className="font-pixel text-[9px] text-slate-300">
                    TIMER: {reactionRemainingSec}S
                  </div>

                  {isEligibleAcceptor ? (
                    <button
                      type="button"
                      onClick={() =>
                        socketRef.current?.emit('game:acceptReaction')
                      }
                      className="pixel-btn bg-[#241808] px-4 py-2 text-[10px] text-[#FF9900]"
                    >
                      ACCEPT / PASS
                    </button>
                  ) : (
                    <div className="font-retro text-base text-slate-400">
                      WAITING FOR RESPONSE (OR SELECT A COUNTER CARD BELOW)
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2 text-center">
                  <div className="font-pixel text-xs text-white">
                    {isMyTurn
                      ? 'YOUR TURN - PLAY CARDS OR END TURN'
                      : `${getPlayerName(gameState.activePlayerId)}'S TURN`}
                  </div>
                  {isMyTurn && (
                    <button
                      type="button"
                      onClick={() => socketRef.current?.emit('game:endTurn')}
                      className="pixel-btn bg-[#0B2412] px-5 py-2.5 text-[10px] text-[#39FF14]"
                    >
                      {me?.skipDraw
                        ? 'END TURN (SKIP DRAW)'
                        : 'END TURN & DRAW 1'}
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Discard Pile */}
            <div className="flex flex-col items-center gap-2">
              {gameState.discardTop ? (
                <CardTile
                  card={gameState.discardTop}
                  compact
                  showTooltip={false}
                />
              ) : (
                <div className="flex h-28 w-20 flex-col items-center justify-center border-2 border-dashed border-[#2B2B3D] bg-[#0D0D14] p-2 text-center">
                  <span className="font-pixel text-[7px] text-slate-500">
                    DISCARD EMPTY
                  </span>
                </div>
              )}
              <span className="font-pixel text-[8px] text-slate-400">
                DISCARD: {gameState.discardCount}
              </span>
            </div>
          </div>

          {toast && (
            <div className="border-2 border-[#FF2A55] bg-[#2A0B14] px-3 py-1.5 font-retro text-lg text-[#FF8CA3]">
              [ALERT] {toast}
            </div>
          )}
        </div>

        {/* Combat Log */}
        <aside className="pixel-panel flex max-h-64 flex-col p-3 lg:col-span-4 lg:max-h-none">
          <div className="border-b-2 border-[#232333] pb-2 font-pixel text-[9px] text-[#00F0FF]">
            COMBAT LOG
          </div>
          <div className="mt-2 flex-1 space-y-1.5 overflow-y-auto pr-1 font-retro text-lg leading-tight">
            {gameState.logs.map((entry) => (
              <div
                key={entry.id}
                className={
                  entry.tone === 'danger'
                    ? 'text-[#FF2A55]'
                    : entry.tone === 'defense'
                    ? 'text-[#00F0FF]'
                    : entry.tone === 'action'
                    ? 'text-[#FF9900]'
                    : entry.tone === 'system'
                    ? 'text-[#39FF14]'
                    : 'text-slate-300'
                }
              >
                &gt; {entry.text}
              </div>
            ))}
            <div ref={logEndRef} />
          </div>
        </aside>
      </section>

      {/* Bottom Hand + Retro Inspector Panel */}
      <section className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Player Hand */}
        <div className="pixel-panel p-3 lg:col-span-8">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-pixel text-[9px] text-[#F8FAFC]">
              YOUR HAND ({gameState.myHand.length})
            </span>
            <span className="font-retro text-base text-slate-400">
              HOVER TO PEEK | CLICK TO INSPECT &amp; PLAY
            </span>
          </div>

          {gameState.myHand.length === 0 ? (
            <div className="py-10 text-center font-pixel text-[10px] text-slate-500">
              NO CARDS IN HAND
            </div>
          ) : (
            <div className="flex flex-wrap justify-center gap-2.5 pt-2 sm:justify-start">
              {gameState.myHand.map((card) => (
                <CardTile
                  key={card.id}
                  card={card}
                  selected={card.id === selectedCardId}
                  onSelect={() => setSelectedCardId(card.id)}
                />
              ))}
            </div>
          )}
        </div>

        {/* Retro Card Inspector */}
        <div className="pixel-panel flex flex-col justify-between p-4 lg:col-span-4">
          {selectedCard ? (
            <>
              <div>
                <div className="flex items-start gap-3">
                  <div
                    className="border-2 bg-[#09090D] p-2"
                    style={{
                      borderColor: CARD_METADATA[selectedCard.type].color,
                    }}
                  >
                    <CardArtwork type={selectedCard.type} size={52} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className="font-pixel text-xs"
                      style={{ color: CARD_METADATA[selectedCard.type].color }}
                    >
                      {CARD_METADATA[selectedCard.type].label}
                    </div>
                    <div className="mt-1 font-pixel text-[8px] text-slate-400">
                      {GROUP_LABELS[CARD_METADATA[selectedCard.type].group]}
                    </div>
                  </div>
                </div>

                <p className="mt-3 font-retro text-lg leading-snug text-slate-100">
                  {CARD_METADATA[selectedCard.type].description}
                </p>

                <div className="mt-2 border-t border-[#232333] pt-2 font-retro text-base leading-snug text-[#00F0FF]">
                  COUNTERS: {CARD_METADATA[selectedCard.type].counterRules}
                </div>
              </div>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  disabled={!isMyTurn && !canIReact}
                  onClick={handlePlaySelected}
                  className="pixel-btn flex-1 bg-[#101016] py-3 text-[10px]"
                  style={{ color: CARD_METADATA[selectedCard.type].color }}
                >
                  {gameState.phase === 'REACTION_PHASE'
                    ? 'PLAY REACTION'
                    : 'PLAY CARD'}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCardId(null)}
                  className="pixel-btn bg-[#101016] px-3 py-3 text-[9px] text-slate-400"
                >
                  CLR
                </button>
              </div>
            </>
          ) : (
            <div className="flex h-full flex-col items-center justify-center py-6 text-center">
              <div className="font-pixel text-[10px] text-slate-400">
                RETRO INSPECTOR
              </div>
              <p className="mt-2 font-retro text-lg text-slate-500">
                SELECT ANY CARD IN YOUR HAND TO INSPECT ITS RULES AND DEPLOY IT.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* PENDING_CHOICE Modal */}
      {isChoiceForMe && gameState.pendingChoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="pixel-panel w-full max-w-2xl p-5">
            {(gameState.pendingChoice.type === 'DONATION_PICK_TARGET' ||
              gameState.pendingChoice.type === 'REVEAL_PICK_TARGET') && (
              <div className="space-y-4">
                <h3 className="font-pixel text-xs text-[#FF9900]">
                  {gameState.pendingChoice.type === 'DONATION_PICK_TARGET'
                    ? 'SELECT OPPONENT FOR DONATION'
                    : 'SELECT OPPONENT TO REVEAL'}
                </h3>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {gameState.pendingChoice.validTargetIds.map((tid) => (
                    <button
                      key={tid}
                      type="button"
                      onClick={() =>
                        socketRef.current?.emit('game:submitChoice', {
                          targetId: tid,
                        })
                      }
                      className="pixel-btn bg-[#101016] p-3 text-[10px] text-[#00F0FF]"
                    >
                      {getPlayerName(tid)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {gameState.pendingChoice.type === 'GRAB_CARD' && (
              <div className="space-y-4">
                <h3 className="font-pixel text-xs text-[#FF9900]">
                  GRAB 1 HIDDEN CARD FROM{' '}
                  {getPlayerName(gameState.pendingChoice.targetId)}
                </h3>
                <div className="flex flex-wrap justify-center gap-3">
                  {Array.from({
                    length: gameState.pendingChoice.targetHandCount,
                  }).map((_, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        socketRef.current?.emit('game:submitChoice', {
                          cardIndex: idx,
                        })
                      }
                      className="pixel-card flex h-28 w-20 flex-col items-center justify-center border-[#FF9900] bg-[#101016]"
                    >
                      <span className="font-pixel text-lg text-[#FF9900]">
                        ?
                      </span>
                      <span className="mt-2 font-pixel text-[8px] text-slate-400">
                        #{idx + 1}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {gameState.pendingChoice.type === 'DONATION_GIVE_CARD' && (
              <div className="space-y-4">
                <h3 className="font-pixel text-xs text-[#FF9900]">
                  CHOOSE 1 CARD FROM YOUR HAND TO DONATE TO{' '}
                  {getPlayerName(gameState.pendingChoice.receiverId)}
                </h3>
                <div className="flex flex-wrap justify-center gap-2.5">
                  {gameState.myHand.map((c) => (
                    <CardTile
                      key={c.id}
                      card={c}
                      compact
                      onSelect={() =>
                        socketRef.current?.emit('game:submitChoice', {
                          cardId: c.id,
                        })
                      }
                    />
                  ))}
                </div>
              </div>
            )}

            {(gameState.pendingChoice.type === 'SEARCH_PICK' ||
              gameState.pendingChoice.type === 'JUNKYARD_PICK') && (
              <div className="space-y-4">
                <h3 className="font-pixel text-xs text-[#D946EF]">
                  {gameState.pendingChoice.type === 'SEARCH_PICK'
                    ? 'SEARCH TOP OF DECK - PICK 1 CARD (ORDER PRESERVED)'
                    : 'JUNKYARD - SALVAGE 1 OF THE OLDEST DISCARDS'}
                </h3>
                <div className="flex flex-wrap justify-center gap-3">
                  {(gameState.pendingChoice.cards ?? []).map((c) => (
                    <CardTile
                      key={c.id}
                      card={c}
                      onSelect={() =>
                        socketRef.current?.emit('game:submitChoice', {
                          cardId: c.id,
                        })
                      }
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* GAME OVER Overlay */}
      {gameState.phase === 'GAME_OVER' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
          <div className="pixel-panel w-full max-w-md space-y-5 p-6 text-center">
            <div className="flex justify-center">
              <CardArtwork type="BOMB" size={64} />
            </div>
            <h2 className="font-pixel text-lg text-[#39FF14]">MATCH OVER</h2>
            <div className="font-pixel text-xs text-white">
              WINNER: {getPlayerName(gameState.winnerId)}
            </div>
            {me?.isHost ? (
              <button
                type="button"
                onClick={() => socketRef.current?.emit('game:restart')}
                className="pixel-btn w-full bg-[#0C2610] py-3 text-xs text-[#39FF14]"
              >
                RETURN TO LOBBY
              </button>
            ) : (
              <div className="font-retro text-lg text-slate-400">
                WAITING FOR HOST TO RETURN TO LOBBY...
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
