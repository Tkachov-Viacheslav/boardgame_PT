import { io, type Socket } from 'socket.io-client';
import type {
  AckResponse,
  ClientToServerEvents,
  RoomCreatePayload,
  RoomJoinPayload,
  RoomSessionAckData,
  RoomStateView,
  ServerToClientEvents,
} from '@boardgame/shared';
import {
  getStoredSessionToken,
  saveCreatedRoomHandoff,
  setStoredNickname,
  setStoredSessionToken,
} from '@/lib/session';
import {
  SERVER_URL,
  isLocalDevWithoutExplicitServer,
  onActiveServerUrlChange,
  resolveActiveServerUrl,
  resolveServerUrl,
} from '@/lib/serverUrl';
import { getCurrentAuthToken } from '@/lib/supabaseClient';

export { SERVER_URL, resolveActiveServerUrl, resolveServerUrl };
export type TypedRoomSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let sharedSocketUrl: string | null = null;

onActiveServerUrlChange((normalized) => {
  if (sharedSocket && sharedSocketUrl !== normalized && !sharedSocket.connected) {
    sharedSocket.removeAllListeners();
    sharedSocket.disconnect();
    sharedSocket = null;
    sharedSocketUrl = null;
  }
});

const SILENT_REFRESH_MS = 50 * 60 * 1000;
const ACK_TIMEOUT_MS = 8_000;
const UNMOUNT_DISCONNECT_DELAY_MS = 50;
const FAILOVER_CONNECT_ERROR_THRESHOLD = 3;
const INITIAL_CONNECT_ERROR_LIMIT = 2;

type SocketReplacedListener = (nextSocket: TypedRoomSocket) => void;
const socketReplacedListeners = new Set<SocketReplacedListener>();

let sharedSocket: TypedRoomSocket | null = null;
let refreshIntervalId: ReturnType<typeof setInterval> | null = null;
let pendingDisconnectTimerId: ReturnType<typeof setTimeout> | null = null;
let silentRefreshing = false;
let latestBufferedState: RoomStateView | null = null;
let consecutiveConnectErrors = 0;
let failoverCheckInFlight = false;

export function subscribeSocketReplaced(listener: SocketReplacedListener): () => void {
  socketReplacedListeners.add(listener);
  return () => {
    socketReplacedListeners.delete(listener);
  };
}

function notifySocketReplaced(nextSocket: TypedRoomSocket): void {
  socketReplacedListeners.forEach((listener) => listener(nextSocket));
}

function stopRefreshInterval(): void {
  if (refreshIntervalId !== null) {
    clearInterval(refreshIntervalId);
    refreshIntervalId = null;
  }
}

function startRefreshInterval(socket: TypedRoomSocket): void {
  stopRefreshInterval();
  refreshIntervalId = setInterval(() => {
    if (socket.connected) {
      silentRefreshing = true;
      socket.disconnect();
      socket.connect();
    }
  }, SILENT_REFRESH_MS);
}

export function isSilentSocketRefresh(): boolean {
  return silentRefreshing;
}

export function clearSilentSocketRefresh(): void {
  silentRefreshing = false;
}

export function getLatestBufferedRoomState(code: string): RoomStateView | null {
  if (latestBufferedState && latestBufferedState.code === code.toUpperCase()) {
    return latestBufferedState;
  }
  return null;
}

export function clearBufferedRoomState(): void {
  latestBufferedState = null;
}

export function cancelScheduledDisconnect(): void {
  if (pendingDisconnectTimerId !== null) {
    clearTimeout(pendingDisconnectTimerId);
    pendingDisconnectTimerId = null;
  }
}

export function disconnectRoomSocket(): void {
  cancelScheduledDisconnect();
  stopRefreshInterval();
  silentRefreshing = false;
  latestBufferedState = null;
  if (sharedSocket && (sharedSocket.connected || sharedSocket.active)) {
    sharedSocket.disconnect();
  }
}

export function scheduleDisconnectRoomSocket(): void {
  cancelScheduledDisconnect();
  pendingDisconnectTimerId = setTimeout(() => {
    pendingDisconnectTimerId = null;
    disconnectRoomSocket();
  }, UNMOUNT_DISCONNECT_DELAY_MS);
}

export function getRoomSocket(): TypedRoomSocket {
  const targetUrl = resolveServerUrl();
  if (sharedSocket && (sharedSocketUrl === targetUrl || sharedSocket.connected)) {
    return sharedSocket;
  }
  if (sharedSocket) {
    sharedSocket.removeAllListeners();
    sharedSocket.disconnect();
    sharedSocket = null;
  }
  const socket: TypedRoomSocket = io(targetUrl, {
    autoConnect: false,
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 600,
    reconnectionDelayMax: 4_000,
  });

  socket.on('connect', () => {
    consecutiveConnectErrors = 0;
    startRefreshInterval(socket);
  });

  socket.on('connect_error', () => {
    consecutiveConnectErrors += 1;
    if (
      consecutiveConnectErrors < FAILOVER_CONNECT_ERROR_THRESHOLD ||
      failoverCheckInFlight ||
      isLocalDevWithoutExplicitServer()
    ) {
      return;
    }
    failoverCheckInFlight = true;
    const prevUrl = sharedSocketUrl;
    void resolveActiveServerUrl(true)
      .then((resolvedUrl) => {
        if (resolvedUrl && prevUrl && resolvedUrl !== prevUrl && sharedSocket === socket) {
          consecutiveConnectErrors = 0;
          const nextSocket = getRoomSocket();
          nextSocket.connect();
          notifySocketReplaced(nextSocket);
        }
      })
      .finally(() => {
        failoverCheckInFlight = false;
      });
  });

  socket.on('disconnect', () => {
    if (!silentRefreshing) {
      stopRefreshInterval();
    }
  });

  socket.on('room:state', (state) => {
    latestBufferedState = state;
  });

  sharedSocket = socket;
  sharedSocketUrl = targetUrl;
  return socket;
}

export async function ensureSocketConnected(): Promise<TypedRoomSocket> {
  cancelScheduledDisconnect();
  if (!sharedSocket?.connected) {
    await resolveActiveServerUrl();
  }
  const socket = getRoomSocket();
  if (socket.connected) {
    return socket;
  }

  return new Promise<TypedRoomSocket>((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Не вдалося з’єднатися з ігровим сервером'));
    }, ACK_TIMEOUT_MS);

    let errorCount = 0;
    const onConnect = (): void => {
      cleanup();
      resolve(socket);
    };
    const onError = (): void => {
      errorCount += 1;
      if (errorCount < INITIAL_CONNECT_ERROR_LIMIT) {
        return;
      }
      cleanup();
      reject(new Error('Сервер наразі недоступний. Перевірте з’єднання'));
    };
    const cleanup = (): void => {
      clearTimeout(timer);
      socket.off('connect', onConnect);
      socket.off('connect_error', onError);
    };

    socket.on('connect', onConnect);
    socket.on('connect_error', onError);
    socket.connect();
  });
}

export function withAckTimeout<T = Record<string, never>>(
  executor: (ack: (res: AckResponse<T>) => void) => void,
): Promise<AckResponse<T>> {
  return new Promise<AckResponse<T>>((resolve) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve({
          ok: false,
          code: 'TIMEOUT',
          errorUk: 'Час очікування відповіді від сервера вичерпано',
        });
      }
    }, ACK_TIMEOUT_MS);

    executor((response) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        resolve(response);
      }
    });
  });
}

export async function createRoomViaSocket(
  input: Omit<RoomCreatePayload, 'sessionToken' | 'authToken'>,
): Promise<AckResponse<RoomSessionAckData>> {
  try {
    const socket = await ensureSocketConnected();
    const storedToken = getStoredSessionToken();
    const authToken = getCurrentAuthToken();
    const payload: RoomCreatePayload = {
      ...input,
      ...(storedToken ? { sessionToken: storedToken } : {}),
      ...(authToken ? { authToken } : {}),
    };
    const response = await withAckTimeout<RoomSessionAckData>((ack) => {
      socket.emit('room:create', payload, ack);
    });
    if (response.ok) {
      setStoredSessionToken(response.sessionToken);
      setStoredNickname(input.nickname);
      if (response.state) {
        latestBufferedState = response.state;
      }
      saveCreatedRoomHandoff({
        code: response.code,
        socketId: socket.id ?? '',
        state: response.state ?? latestBufferedState,
        createdAtMs: Date.now(),
      });
    } else {
      disconnectRoomSocket();
    }
    return response;
  } catch (err) {
    disconnectRoomSocket();
    return {
      ok: false,
      code: 'CONNECT_ERROR',
      errorUk:
        err instanceof Error ? err.message : 'Не вдалося створити кімнату',
    };
  }
}

export function joinRoomViaSocket(
  socket: TypedRoomSocket,
  payload: RoomJoinPayload,
): Promise<AckResponse<RoomSessionAckData>> {
  const authToken = payload.authToken ?? getCurrentAuthToken();
  const fullPayload: RoomJoinPayload = {
    ...payload,
    ...(authToken ? { authToken } : {}),
  };
  return withAckTimeout<RoomSessionAckData>((ack) => {
    socket.emit('room:join', fullPayload, ack);
  });
}
