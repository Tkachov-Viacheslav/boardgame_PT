import type { RoomStateView } from '@boardgame/shared';

export const SESSION_TOKEN_KEY = 'boardgame_session_token';
export const NICKNAME_KEY = 'boardgame_nickname';
export const LAST_ROOM_KEY = 'boardgame_last_room';
export const SELECTED_PET_KEY = 'boardgame_selected_pet';

export interface CreatedRoomHandoff {
  code: string;
  socketId: string;
  state: RoomStateView | null;
  createdAtMs: number;
}

let pendingRoomHandoff: CreatedRoomHandoff | null = null;

export function getStoredSessionToken(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(SESSION_TOKEN_KEY)?.trim();
    return raw && raw.length > 0 ? raw : null;
  } catch {
    return null;
  }
}

export function setStoredSessionToken(token: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  const trimmed = token.trim();
  if (!trimmed) {
    return;
  }
  try {
    window.localStorage.setItem(SESSION_TOKEN_KEY, trimmed);
  } catch {
    // Ігноруємо обмеження сховища
  }
}

export function getStoredNickname(): string {
  if (typeof window === 'undefined') {
    return '';
  }
  try {
    return window.localStorage.getItem(NICKNAME_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

export function setStoredNickname(nickname: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  const trimmed = nickname.trim();
  if (!trimmed) {
    return;
  }
  try {
    window.localStorage.setItem(NICKNAME_KEY, trimmed);
  } catch {
    // Ігноруємо обмеження сховища
  }
}

export function getStoredPetId(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return window.localStorage.getItem(SELECTED_PET_KEY)?.trim() ?? null;
  } catch {
    return null;
  }
}

export function setStoredPetId(petId: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  const trimmed = petId.trim();
  if (!trimmed) {
    return;
  }
  try {
    window.localStorage.setItem(SELECTED_PET_KEY, trimmed);
  } catch {
    // Ігноруємо обмеження сховища
  }
}

export function getStoredLastRoomCode(): string | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(LAST_ROOM_KEY)?.trim().toUpperCase();
    return raw && /^[A-Z0-9]{6}$/.test(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function setStoredLastRoomCode(code: string): void {
  if (typeof window === 'undefined') {
    return;
  }
  const normalized = code.trim().toUpperCase();
  if (!/^[A-Z0-9]{6}$/.test(normalized)) {
    return;
  }
  try {
    window.localStorage.setItem(LAST_ROOM_KEY, normalized);
  } catch {
    // Ігноруємо обмеження сховища
  }
}

export function clearStoredLastRoomCode(): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    window.localStorage.removeItem(LAST_ROOM_KEY);
  } catch {
    // Ігноруємо обмеження сховища
  }
}

export function saveCreatedRoomHandoff(handoff: CreatedRoomHandoff): void {
  pendingRoomHandoff = handoff;
}

export function consumeCreatedRoomHandoff(
  code: string,
  currentSocketId: string | undefined,
): RoomStateView | null {
  if (!pendingRoomHandoff) {
    return null;
  }
  const handoff = pendingRoomHandoff;
  const isFresh = Date.now() - handoff.createdAtMs < 15_000;
  const matchesSocket =
    Boolean(currentSocketId) && handoff.socketId === currentSocketId;

  if (handoff.code === code.toUpperCase() && isFresh && matchesSocket) {
    pendingRoomHandoff = null;
    return handoff.state;
  }
  return null;
}
