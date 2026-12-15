import type {
  AckResponse,
  TournamentCreatePayload,
  TournamentJoinPayload,
  TournamentSessionAckData,
  TournamentStateView,
} from '@boardgame/shared';
import {
  getStoredSessionToken,
  setStoredNickname,
  setStoredSessionToken,
} from '@/lib/session';
import {
  disconnectRoomSocket,
  ensureSocketConnected,
  withAckTimeout,
  type TypedRoomSocket,
} from '@/lib/socketClient';
export { resolveCodeRoute } from '@/lib/serverUrl';
import { getCurrentAuthToken } from '@/lib/supabaseClient';

export interface CreatedTournamentHandoff {
  code: string;
  socketId: string;
  state: TournamentStateView | null;
  createdAtMs: number;
}

let pendingTournamentHandoff: CreatedTournamentHandoff | null = null;

export function saveCreatedTournamentHandoff(handoff: CreatedTournamentHandoff): void {
  pendingTournamentHandoff = handoff;
}

export function consumeCreatedTournamentHandoff(
  code: string,
  currentSocketId: string | undefined,
): TournamentStateView | null {
  if (!pendingTournamentHandoff) {
    return null;
  }
  const handoff = pendingTournamentHandoff;
  const isFresh = Date.now() - handoff.createdAtMs < 15_000;
  const matchesSocket = Boolean(currentSocketId && handoff.socketId === currentSocketId);
  if (handoff.code === code.toUpperCase() && isFresh && matchesSocket) {
    pendingTournamentHandoff = null;
    return handoff.state;
  }
  return null;
}

export async function createTournamentViaSocket(
  input: Omit<TournamentCreatePayload, 'sessionToken' | 'authToken'>,
): Promise<AckResponse<TournamentSessionAckData>> {
  try {
    const socket = await ensureSocketConnected();
    const storedToken = getStoredSessionToken();
    const authToken = getCurrentAuthToken();
    const payload: TournamentCreatePayload = {
      ...input,
      ...(storedToken ? { sessionToken: storedToken } : {}),
      ...(authToken ? { authToken } : {}),
    };

    const response = await withAckTimeout<TournamentSessionAckData>((ack) => {
      socket.emit('tournament:create', payload, ack);
    });

    if (response.ok) {
      setStoredSessionToken(response.sessionToken);
      setStoredNickname(input.nickname);
      saveCreatedTournamentHandoff({
        code: response.code,
        socketId: socket.id ?? '',
        state: response.state ?? null,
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
      errorUk: err instanceof Error ? err.message : 'Не вдалося створити турнір',
    };
  }
}

export function joinTournamentViaSocket(
  socket: TypedRoomSocket,
  payload: TournamentJoinPayload,
): Promise<AckResponse<TournamentSessionAckData>> {
  const authToken = payload.authToken ?? getCurrentAuthToken();
  const fullPayload: TournamentJoinPayload = {
    ...payload,
    ...(authToken ? { authToken } : {}),
  };
  return withAckTimeout<TournamentSessionAckData>((ack) => {
    socket.emit('tournament:join', fullPayload, ack);
  });
}

