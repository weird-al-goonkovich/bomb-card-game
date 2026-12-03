import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  validateDeckConfig,
  type ChoiceSubmissionPayload,
  type DeckConfig,
  type RoomSettings,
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
import { CardArtwork } from './components/CardArtwork';
import { DeckEditor } from './components/DeckEditor';
import { SettingsModal } from './components/SettingsModal';
import { GameTable } from './components/GameTable';
import type { PowerUpCalloutEvent } from './components/JuiceEffects';
import { sfx } from './sfx';

const REACTION_PRESETS = [5, 8, 12, 15, 20];
const TURN_TIMER_PRESETS = [0, 15, 30, 45, 60];

export default function App() {
  const [serverUrl, setServerUrl] = useState<string>(getActiveServerUrl());
  const [connected, setConnected] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [crtEnabled, setCrtEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bomb_crt_enabled') !== 'false';
    } catch {
      return true;
    }
  });

  const [playerName, setPlayerName] = useState(() => {
    try {
      return localStorage.getItem('bomb_player_name') || 'PLAYER1';
    } catch {
      return 'PLAYER1';
    }
  });
  const [joinCode, setJoinCode] = useState('');
  const [lobbyTab, setLobbyTab] = useState<'PLAYERS' | 'RULES' | 'DECK'>(
    'PLAYERS'
  );

  const [gameState, setGameState] = useState<SanitizedGameState | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [banner, setBanner] = useState<{
    message: string;
    tone: string;
  } | null>(null);
  const [callouts, setCallouts] = useState<PowerUpCalloutEvent[]>([]);
  const [bombImpactActive, setBombImpactActive] = useState(false);

  const socketRef = useRef<GameSocket | null>(null);
  const tokenRef = useRef<string>(getOrCreatePlayerToken());
  const calloutUidRef = useRef(1);

  const showToast = (msg: string) => setToast(msg);

  const toggleCrt = (enabled: boolean) => {
    setCrtEnabled(enabled);
    try {
      localStorage.setItem('bomb_crt_enabled', String(enabled));
    } catch {
      // ignore
    }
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
            if (!res.ok) saveLastRoom(null);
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
      sfx.dealWhoosh();
      setBanner({ message, tone: 'system' });
    });

    sock.on('powerup:triggered', ({ playerId, powerUpId, label, exiled }) => {
      if (exiled) sfx.exileShatter();
      else sfx.powerUpPop();
      const uid = calloutUidRef.current++;
      setCallouts((prev) => [...prev, { uid, playerId, powerUpId, label, exiled }]);
      setTimeout(() => {
        setCallouts((prev) => prev.filter((c) => c.uid !== uid));
      }, 1700);
    });

    sock.on('banner:notify', ({ message, tone }) => {
      setBanner({ message, tone });
      if (tone === 'danger' && message.includes('BOMB')) {
        sfx.bombExplosion();
        setBombImpactActive(true);
        setTimeout(() => setBombImpactActive(false), 680);
      } else if (tone === 'danger' && message.includes('ELIMINATED')) {
        sfx.bombExplosion();
        setBombImpactActive(true);
        setTimeout(() => setBombImpactActive(false), 680);
      }
    });

    sock.on('error:toast', ({ message }) => {
      showToast(message);
    });

    return () => {
      sock.disconnect();
      socketRef.current = null;
    };
  }, [serverUrl]);

  const me = useMemo(
    () => gameState?.players.find((p) => p.id === gameState.myId) ?? null,
    [gameState]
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
    sfx.snapPlay();
    socketRef.current?.emit(
      'room:create',
      { playerName: clean, playerToken: tokenRef.current },
      (res) => {
        if (!res.ok) showToast(res.error || 'FAILED TO CREATE ROOM');
        else if (res.roomCode) saveLastRoom(res.roomCode);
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
    sfx.snapPlay();
    socketRef.current?.emit(
      'room:join',
      { roomCode: code, playerName: clean, playerToken: tokenRef.current },
      (res) => {
        if (!res.ok) showToast(res.error || 'FAILED TO JOIN ROOM');
        else if (res.roomCode) saveLastRoom(res.roomCode);
      }
    );
  };

  const handleLeaveRoom = () => {
    socketRef.current?.emit('room:leave');
    saveLastRoom(null);
    setGameState(null);
  };

  const handleUpdateSettings = (patch: Partial<RoomSettings>) => {
    socketRef.current?.emit('room:updateSettings', { settings: patch });
  };

  const handleDeckChange = (next: DeckConfig) => {
    socketRef.current?.emit('room:updateDeck', { deckConfig: next });
  };

  const handleDeckPreset = (preset: 'STANDARD' | 'CHAOS' | 'RESET') => {
    socketRef.current?.emit('room:applyPreset', { preset });
  };

  const handleAutoScale = () => {
    socketRef.current?.emit('room:autoScaleDeck');
  };

  const settingsOverlay = showSettings && (
    <SettingsModal
      currentUrl={serverUrl}
      crtEnabled={crtEnabled}
      onToggleCrt={toggleCrt}
      onSave={handleSaveServer}
      onClose={() => setShowSettings(false)}
    />
  );

  // =================== TITLE / HOME SCREEN ===================
  if (!gameState) {
    return (
      <div className="arena-bg flex min-h-screen flex-col items-center justify-center p-4">
        <div className="arena-vortex" />
        {crtEnabled && <div className="crt-overlay" />}
        {settingsOverlay}

        <div className="pixel-panel relative z-10 w-full max-w-lg p-6">
          <div className="flex items-center justify-between border-b-2 border-[#2B2B3D] pb-4">
            <div className="flex items-center gap-3">
              <CardArtwork type="BOMB" size={48} />
              <div>
                <h1 className="font-pixel text-2xl tracking-wider text-[#FF2A55] drop-shadow-[0_0_12px_rgba(255,42,85,0.65)]">
                  BOMB! v2.0
                </h1>
                <div className="font-pixel text-[8px] text-[#FFD700]">
                  CHAOS POWER-UPS &amp; 8P RADIAL ARENA
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowSettings(true)}
              className="pixel-btn bg-[#101016] px-3 py-2 text-[9px] text-[#F8FAFC]"
            >
              CFG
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
      gameState.players.length,
      gameState.settings.gameMode
    );
    const { settings } = gameState;
    const isHost = Boolean(me?.isHost);

    return (
      <div className="arena-bg min-h-screen p-4">
        <div className="arena-vortex" />
        {crtEnabled && <div className="crt-overlay" />}
        {settingsOverlay}

        <div className="relative z-10 mx-auto flex max-w-4xl flex-col gap-4">
          <div className="pixel-panel flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3">
              <CardArtwork type="BOMB" size={38} />
              <div>
                <div className="font-pixel text-[8px] text-slate-400">
                  ARENA CODE ({settings.gameMode} MODE)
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
                CFG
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

          {/* Lobby Tabs */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setLobbyTab('PLAYERS')}
              className={`pixel-btn px-4 py-2.5 text-[10px] ${
                lobbyTab === 'PLAYERS'
                  ? 'bg-[#1D1D2B] text-[#00F0FF]'
                  : 'bg-[#101016] text-slate-400'
              }`}
            >
              PLAYERS ({gameState.players.length}/{settings.maxPlayers})
            </button>
            <button
              type="button"
              onClick={() => setLobbyTab('RULES')}
              className={`pixel-btn px-4 py-2.5 text-[10px] ${
                lobbyTab === 'RULES'
                  ? 'bg-[#1D1D2B] text-[#FFD700]'
                  : 'bg-[#101016] text-slate-400'
              }`}
            >
              MATCH RULES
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

          <div className="pixel-panel p-4">
            {lobbyTab === 'PLAYERS' && (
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

                      {isHost && p.isBot && (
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
                  {isHost ? (
                    <>
                      <button
                        type="button"
                        disabled={gameState.players.length >= settings.maxPlayers}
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
            )}

            {lobbyTab === 'RULES' && (
              <div className="space-y-5">
                {!isHost && (
                  <div className="font-retro text-lg text-slate-400">
                    VIEW-ONLY MODE: HOST CONTROLS ROOM SETTINGS.
                  </div>
                )}

                {/* CLASSIC vs CHAOS */}
                <div className="space-y-2">
                  <div className="font-pixel text-[9px] text-[#FFD700]">
                    GAME MODE
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      disabled={!isHost}
                      onClick={() => handleUpdateSettings({ gameMode: 'CLASSIC' })}
                      className={`border-2 p-3 text-left ${
                        settings.gameMode === 'CLASSIC'
                          ? 'border-[#00F0FF] bg-[#0A222B]'
                          : 'border-[#2B2B3D] bg-[#101016]'
                      }`}
                    >
                      <div className="font-pixel text-[10px] text-[#00F0FF]">
                        CLASSIC MODE
                      </div>
                      <div className="mt-1 font-retro text-lg text-slate-300">
                        PURE 19-CARD CORE BOMB! RULES. NO BOOSTERS OR POWER-UPS.
                      </div>
                    </button>

                    <button
                      type="button"
                      disabled={!isHost}
                      onClick={() => handleUpdateSettings({ gameMode: 'CHAOS' })}
                      className={`border-2 p-3 text-left ${
                        settings.gameMode === 'CHAOS'
                          ? 'border-[#FFD700] bg-[#261B04]'
                          : 'border-[#2B2B3D] bg-[#101016]'
                      }`}
                    >
                      <div className="font-pixel text-[10px] text-[#FFD700]">
                        CHAOS MODE
                      </div>
                      <div className="mt-1 font-retro text-lg text-slate-300">
                        4 BOOSTER CARDS + 24 UNIQUE POWER-UPS + 3-SLOT TRAYS!
                      </div>
                    </button>
                  </div>
                </div>

                {/* MAX PLAYERS 2-8 */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-[#232333] pt-4">
                  <div>
                    <div className="font-pixel text-[9px] text-[#00F0FF]">
                      MAX PLAYERS (2 TO 8)
                    </div>
                    <div className="font-retro text-lg text-slate-300">
                      ADJUST ROOM CAPACITY FOR RADIAL TABLE
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      disabled={
                        !isHost ||
                        settings.maxPlayers <= Math.max(2, gameState.players.length)
                      }
                      onClick={() =>
                        handleUpdateSettings({
                          maxPlayers: settings.maxPlayers - 1,
                        })
                      }
                      className="pixel-btn h-9 w-9 bg-[#101016] text-xs text-[#FF2A55]"
                    >
                      -
                    </button>
                    <span className="w-8 text-center font-pixel text-sm text-white">
                      {settings.maxPlayers}
                    </span>
                    <button
                      type="button"
                      disabled={!isHost || settings.maxPlayers >= 8}
                      onClick={() =>
                        handleUpdateSettings({
                          maxPlayers: settings.maxPlayers + 1,
                        })
                      }
                      className="pixel-btn h-9 w-9 bg-[#101016] text-xs text-[#39FF14]"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* REACTION TIMER (3-30s) */}
                <div className="space-y-2 border-t-2 border-[#232333] pt-4">
                  <div className="flex items-center justify-between">
                    <span className="font-pixel text-[9px] text-[#FF9900]">
                      REACTION TIMER: {settings.reactionTimerSec}S (3S - 30S)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!isHost || settings.reactionTimerSec <= 3}
                        onClick={() =>
                          handleUpdateSettings({
                            reactionTimerSec: settings.reactionTimerSec - 1,
                          })
                        }
                        className="pixel-btn h-7 w-7 bg-[#101016] text-[9px] text-[#FF2A55]"
                      >
                        -
                      </button>
                      <button
                        type="button"
                        disabled={!isHost || settings.reactionTimerSec >= 30}
                        onClick={() =>
                          handleUpdateSettings({
                            reactionTimerSec: settings.reactionTimerSec + 1,
                          })
                        }
                        className="pixel-btn h-7 w-7 bg-[#101016] text-[9px] text-[#39FF14]"
                      >
                        +
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {REACTION_PRESETS.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          handleUpdateSettings({ reactionTimerSec: sec })
                        }
                        className={`pixel-btn px-3 py-1.5 text-[9px] ${
                          settings.reactionTimerSec === sec
                            ? 'bg-[#291804] text-[#FF9900]'
                            : 'bg-[#101016] text-slate-400'
                        }`}
                      >
                        {sec}S
                      </button>
                    ))}
                  </div>
                </div>

                {/* TURN TIMER (AFK AUTO-ADVANCE) */}
                <div className="space-y-2 border-t-2 border-[#232333] pt-4">
                  <div className="font-pixel text-[9px] text-[#39FF14]">
                    TURN TIMER (AFK AUTO-ADVANCE):{' '}
                    {settings.turnTimerSec === 0
                      ? 'OFF'
                      : `${settings.turnTimerSec}S`}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {TURN_TIMER_PRESETS.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        disabled={!isHost}
                        onClick={() =>
                          handleUpdateSettings({ turnTimerSec: sec })
                        }
                        className={`pixel-btn px-3 py-1.5 text-[9px] ${
                          settings.turnTimerSec === sec
                            ? 'bg-[#0B2412] text-[#39FF14]'
                            : 'bg-[#101016] text-slate-400'
                        }`}
                      >
                        {sec === 0 ? 'OFF' : `${sec}S`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {lobbyTab === 'DECK' && (
              <DeckEditor
                deckConfig={gameState.deckConfig}
                playerCount={gameState.players.length}
                gameMode={settings.gameMode}
                isHost={isHost}
                onChange={handleDeckChange}
                onPreset={handleDeckPreset}
                onAutoScale={handleAutoScale}
              />
            )}
          </div>

          {toast && (
            <div className="border-2 border-[#FF2A55] bg-[#2A0B14] px-3 py-2 font-retro text-lg text-[#FF8CA3]">
              [ALERT] {toast}
            </div>
          )}
        </div>
      </div>
    );
  }

  // =================== ACTIVE GAME TABLE ===================
  return (
    <>
      {crtEnabled && <div className="crt-overlay" />}
      {settingsOverlay}
      <GameTable
        gameState={gameState}
        connected={connected}
        banner={banner}
        toast={toast}
        callouts={callouts}
        bombImpactActive={bombImpactActive}
        onPlayCard={(cardId) =>
          socketRef.current?.emit('game:playCard', { cardId }, (res) => {
            if (!res?.ok && res?.error) showToast(res.error);
          })
        }
        onReactCard={(cardId) =>
          socketRef.current?.emit('game:react', { cardId }, (res) => {
            if (!res?.ok && res?.error) showToast(res.error);
          })
        }
        onAcceptReaction={() => socketRef.current?.emit('game:acceptReaction')}
        onSubmitChoice={(payload: ChoiceSubmissionPayload) =>
          socketRef.current?.emit('game:submitChoice', payload, (res) => {
            if (!res?.ok && res?.error) showToast(res.error);
          })
        }
        onReorderPowerUps={(fromIndex, toIndex) =>
          socketRef.current?.emit(
            'game:reorderPowerUps',
            { fromIndex, toIndex },
            (res) => {
              if (!res?.ok && res?.error) showToast(res.error);
            }
          )
        }
        onEndTurn={() =>
          socketRef.current?.emit('game:endTurn', (res) => {
            if (!res?.ok && res?.error) showToast(res.error);
          })
        }
        onRestart={() => socketRef.current?.emit('game:restart')}
        onOpenSettings={() => setShowSettings(true)}
        onLeave={handleLeaveRoom}
      />
    </>
  );
}
