'use client';

import { useCallback } from 'react';
import type {
  AckResponse,
  BotDifficulty,
  GameId,
  ParticipantRole,
  ReactionEmoji,
  RoomStateView,
  TurnTimerOption,
} from '@boardgame/shared';
import {
  clearStoredLastRoomCode,
  getStoredSessionToken,
  setStoredNickname,
  setStoredSessionToken,
} from '@/lib/session';
import {
  clearBufferedRoomState,
  disconnectRoomSocket,
  getRoomSocket,
  joinRoomViaSocket,
  withAckTimeout,
} from '@/lib/socketClient';
import type { RoomToastVariant } from '@/hooks/useRoomFeedback';

export interface RoomActions {
  leaveRoom: () => Promise<void>;
  startGame: () => Promise<AckResponse>;
  restartGame: () => Promise<AckResponse>;
  rematchGame: () => Promise<AckResponse>;
  respondRematch: (accept: boolean) => Promise<AckResponse>;
  sendMove: (move: unknown) => Promise<AckResponse>;
  togglePause: () => Promise<AckResponse>;
  forceSkip: () => Promise<AckResponse>;
  setParticipantRole: (
    targetPlayerId: string,
    role: ParticipantRole,
  ) => Promise<AckResponse>;
  switchOwnLobbyRole: (nextRole: ParticipantRole) => Promise<AckResponse>;
  transferHost: (targetPlayerId: string) => Promise<AckResponse>;
  kickParticipant: (targetPlayerId: string) => Promise<AckResponse>;
  updateSettings: (payload: {
    gameId?: GameId;
    turnTimerSec?: TurnTimerOption;
    gameConfig?: unknown;
    isPublic?: boolean;
  }) => Promise<AckResponse>;
  resignGame: () => Promise<AckResponse>;
  offerDraw: () => Promise<AckResponse>;
  respondDraw: (accept: boolean) => Promise<AckResponse>;
  sendReaction: (emoji: ReactionEmoji) => Promise<AckResponse>;
  updateNickname: (nickname: string) => Promise<AckResponse>;
  selectTeam: (teamIndex: 0 | 1) => Promise<AckResponse>;
  toggleNextGameQueue: () => Promise<AckResponse>;
  joinActiveGame: () => Promise<AckResponse>;
  draftNextPlayers: () => Promise<AckResponse>;
  addBot: (difficulty: BotDifficulty, teamIndex?: 0 | 1) => Promise<AckResponse>;
  updateBot: (
    targetPlayerId: string,
    patch: { difficulty?: BotDifficulty; teamIndex?: 0 | 1 },
  ) => Promise<AckResponse>;
}

interface UseRoomActionsParams {
  code: string;
  roomState: RoomStateView | null;
  onStateUpdated: (state: RoomStateView) => void;
  onResetSocketJoin: () => void;
  pushToast: (messageUk: string, variant?: RoomToastVariant) => void;
}

export function useRoomActions({
  code,
  roomState,
  onStateUpdated,
  onResetSocketJoin,
  pushToast,
}: UseRoomActionsParams): RoomActions {
  const emitWithAck = useCallback(
    <T = Record<string, never>>(
      send: (socket: ReturnType<typeof getRoomSocket>, ack: (res: AckResponse<T>) => void) => void,
    ): Promise<AckResponse<T>> => {
      const socket = getRoomSocket();
      if (!socket.connected) {
        return Promise.resolve({
          ok: false,
          code: 'DISCONNECTED',
          errorUk: 'Немає зʼєднання з сервером — зачекайте перепідключення',
        });
      }
      return withAckTimeout<T>((ack) => send(socket, ack));
    },
    [],
  );

  const runAction = useCallback(
    async (send: () => Promise<AckResponse>): Promise<AckResponse> => {
      const res = await send();
      if (!res.ok) {
        pushToast(res.errorUk, 'error');
      }
      return res;
    },
    [pushToast],
  );

  const leaveRoom = useCallback(async (): Promise<void> => {
    const socket = getRoomSocket();
    onResetSocketJoin();
    clearBufferedRoomState();
    clearStoredLastRoomCode();
    try {
      if (socket.connected) {
        await withAckTimeout((ack) => socket.emit('room:leave', {}, ack));
      }
    } finally {
      disconnectRoomSocket();
    }
  }, [onResetSocketJoin]);

  const startGame = useCallback(
    () => runAction(() => emitWithAck((socket, ack) => socket.emit('game:start', {}, ack))),
    [emitWithAck, runAction],
  );

  const restartGame = useCallback(
    () => runAction(() => emitWithAck((socket, ack) => socket.emit('game:restart', {}, ack))),
    [emitWithAck, runAction],
  );

  const rematchGame = useCallback(
    () => runAction(() => emitWithAck((socket, ack) => socket.emit('game:rematch', {}, ack))),
    [emitWithAck, runAction],
  );

  const respondRematch = useCallback(
    (accept: boolean) =>
      runAction(() =>
        emitWithAck((socket, ack) => socket.emit('game:respondRematch', { accept }, ack)),
      ),
    [emitWithAck, runAction],
  );

  const sendMove = useCallback(
    (move: unknown) =>
      runAction(() => emitWithAck((socket, ack) => socket.emit('game:move', { move }, ack))),
    [emitWithAck, runAction],
  );

  const togglePause = useCallback(
    () => runAction(() => emitWithAck((socket, ack) => socket.emit('host:togglePause', {}, ack))),
    [emitWithAck, runAction],
  );

  const forceSkip = useCallback(
    () => runAction(() => emitWithAck((socket, ack) => socket.emit('host:forceSkip', {}, ack))),
    [emitWithAck, runAction],
  );

  const setParticipantRole = useCallback(
    (targetPlayerId: string, role: ParticipantRole) =>
      runAction(() =>
        emitWithAck((socket, ack) =>
          socket.emit('host:setRole', { targetPlayerId, role }, ack),
        ),
      ),
    [emitWithAck, runAction],
  );

  const transferHost = useCallback(
    (targetPlayerId: string) =>
      runAction(() =>
        emitWithAck((socket, ack) =>
          socket.emit('host:transferHost', { targetPlayerId }, ack),
        ),
      ),
    [emitWithAck, runAction],
  );

  const kickParticipant = useCallback(
    (targetPlayerId: string) =>
      runAction(() =>
        emitWithAck((socket, ack) =>
          socket.emit('host:kickParticipant', { targetPlayerId }, ack),
        ),
      ),
    [emitWithAck, runAction],
  );

  const updateSettings = useCallback(
    (payload: {
      gameId?: GameId;
      turnTimerSec?: TurnTimerOption;
      gameConfig?: unknown;
      isPublic?: boolean;
    }) =>
      runAction(() =>
        emitWithAck((socket, ack) =>
          socket.emit('host:updateSettings', payload, ack),
        ),
      ),
    [emitWithAck, runAction],
  );

  const resignGame = useCallback(
    () => runAction(() => emitWithAck((socket, ack) => socket.emit('game:resign', {}, ack))),
    [emitWithAck, runAction],
  );

  const offerDraw = useCallback(
    () => runAction(() => emitWithAck((socket, ack) => socket.emit('game:offerDraw', {}, ack))),
    [emitWithAck, runAction],
  );

  const respondDraw = useCallback(
    (accept: boolean) =>
      runAction(() =>
        emitWithAck((socket, ack) => socket.emit('game:respondDraw', { accept }, ack)),
      ),
    [emitWithAck, runAction],
  );

  const sendReaction = useCallback(
    (emoji: ReactionEmoji) =>
      runAction(() =>
        emitWithAck((socket, ack) => socket.emit('room:reaction', { emoji }, ack)),
      ),
    [emitWithAck, runAction],
  );

  const updateNickname = useCallback(
    async (nickname: string): Promise<AckResponse> => {
      const trimmed = nickname.trim();
      const res = await runAction(() =>
        emitWithAck((socket, ack) =>
          socket.emit('room:updateNickname', { nickname: trimmed }, ack),
        ),
      );
      if (res.ok) {
        setStoredNickname(trimmed);
      }
      return res;
    },
    [emitWithAck, runAction],
  );

  const selectTeam = useCallback(
    (teamIndex: 0 | 1) =>
      runAction(() =>
        emitWithAck((socket, ack) =>
          socket.emit('room:selectTeam', { teamIndex }, ack),
        ),
      ),
    [emitWithAck, runAction],
  );

  const toggleNextGameQueue = useCallback(
    () =>
      runAction(() =>
        emitWithAck((socket, ack) =>
          socket.emit('room:toggleNextGameQueue', {}, ack),
        ),
      ),
    [emitWithAck, runAction],
  );

  const joinActiveGame = useCallback(
    () =>
      runAction(() =>
        emitWithAck((socket, ack) =>
          socket.emit('room:joinGame', {}, ack),
        ),
      ),
    [emitWithAck, runAction],
  );

  const draftNextPlayers = useCallback(
    () =>
      runAction(() =>
        emitWithAck((socket, ack) =>
          socket.emit('host:draftNextPlayers', {}, ack),
        ),
      ),
    [emitWithAck, runAction],
  );

  const addBot = useCallback(
    (difficulty: BotDifficulty, teamIndex?: 0 | 1) =>
      runAction(() =>
        emitWithAck((socket, ack) =>
          socket.emit(
            'host:addBot',
            teamIndex !== undefined ? { difficulty, teamIndex } : { difficulty },
            ack,
          ),
        ),
      ),
    [emitWithAck, runAction],
  );

  const updateBot = useCallback(
    (targetPlayerId: string, patch: { difficulty?: BotDifficulty; teamIndex?: 0 | 1 }) =>
      runAction(() =>
        emitWithAck((socket, ack) =>
          socket.emit('host:updateBot', { targetPlayerId, ...patch }, ack),
        ),
      ),
    [emitWithAck, runAction],
  );

  const switchOwnLobbyRole = useCallback(
    async (nextRole: ParticipantRole): Promise<AckResponse> => {
      if (!roomState) {
        return { ok: false, errorUk: 'Стан кімнати ще завантажується' };
      }
      if (roomState.me.isHost) {
        return setParticipantRole(roomState.me.id, nextRole);
      }
      const me = roomState.participants.find((p) => p.id === roomState.me.id);
      const socket = getRoomSocket();
      await withAckTimeout((ack) => socket.emit('room:leave', {}, ack));
      const token = getStoredSessionToken();
      const rejoin = await joinRoomViaSocket(socket, {
        code,
        nickname: me?.nickname ?? 'Гравець',
        preferredRole: nextRole,
        ...(token ? { sessionToken: token } : {}),
      });
      if (!rejoin.ok) {
        pushToast(rejoin.errorUk, 'error');
        return rejoin;
      }
      setStoredSessionToken(rejoin.sessionToken);
      if (rejoin.state) {
        onStateUpdated(rejoin.state);
      }
      return { ok: true };
    },
    [code, onStateUpdated, pushToast, roomState, setParticipantRole],
  );

  return {
    leaveRoom,
    startGame,
    restartGame,
    rematchGame,
    respondRematch,
    sendMove,
    togglePause,
    forceSkip,
    setParticipantRole,
    switchOwnLobbyRole,
    transferHost,
    kickParticipant,
    updateSettings,
    resignGame,
    offerDraw,
    respondDraw,
    sendReaction,
    updateNickname,
    selectTeam,
    toggleNextGameQueue,
    joinActiveGame,
    draftNextPlayers,
    addBot,
    updateBot,
  };
}
