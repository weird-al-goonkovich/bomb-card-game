import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@bomb/shared';

const STORAGE_SERVER_KEY = 'bomb_server_url_override';
const STORAGE_TOKEN_KEY = 'bomb_player_token';
const STORAGE_ROOM_KEY = 'bomb_last_room';

export function getDefaultServerUrl(): string {
  const envUrl = import.meta.env.VITE_SERVER_URL as string | undefined;
  if (envUrl && envUrl.trim().length > 0) {
    return envUrl.trim().replace(/\/+$/, '');
  }
  if (
    typeof window !== 'undefined' &&
    window.location.protocol.startsWith('http') &&
    window.location.hostname !== 'localhost' &&
    window.location.hostname !== '127.0.0.1'
  ) {
    return window.location.origin;
  }
  return 'http://localhost:3001';
}

export function getActiveServerUrl(): string {
  try {
    const override = localStorage.getItem(STORAGE_SERVER_KEY);
    if (override && override.trim().length > 0) {
      return override.trim().replace(/\/+$/, '');
    }
  } catch {
    // ignore storage errors
  }
  return getDefaultServerUrl();
}

export function setServerUrlOverride(url: string | null): void {
  try {
    if (!url || !url.trim()) {
      localStorage.removeItem(STORAGE_SERVER_KEY);
    } else {
      localStorage.setItem(STORAGE_SERVER_KEY, url.trim().replace(/\/+$/, ''));
    }
  } catch {
    // ignore
  }
}

export function getOrCreatePlayerToken(): string {
  try {
    let tok = localStorage.getItem(STORAGE_TOKEN_KEY);
    if (!tok) {
      tok =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID().replace(/-/g, '')
          : `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(STORAGE_TOKEN_KEY, tok);
    }
    return tok;
  } catch {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  }
}

export function saveLastRoom(roomCode: string | null): void {
  try {
    if (!roomCode) localStorage.removeItem(STORAGE_ROOM_KEY);
    else localStorage.setItem(STORAGE_ROOM_KEY, roomCode.toUpperCase());
  } catch {
    // ignore
  }
}

export function getLastRoom(): string | null {
  try {
    return localStorage.getItem(STORAGE_ROOM_KEY);
  } catch {
    return null;
  }
}

export type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function createGameSocket(url: string): GameSocket {
  return io(url, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 5000,
    timeout: 15000,
  });
}
