'use client';

import { useCallback } from 'react';
import type {
  AckResponse,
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
  draftNextPlayers: () => Promise<AckResponse>;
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
    () => runAction(() => withAckTimeout((ack) => getRoomSocket().emit('game:start', {}, ack))),
    [runAction],
  );

  const restartGame = useCallback(
    () => runAction(() => withAckTimeout((ack) => getRoomSocket().emit('game:restart', {}, ack))),
    [runAction],
  );

  const rematchGame = useCallback(
    () => runAction(() => withAckTimeout((ack) => getRoomSocket().emit('game:rematch', {}, ack))),
    [runAction],
  );

  const respondRematch = useCallback(
    (accept: boolean) =>
      runAction(() =>
        withAckTimeout((ack) => getRoomSocket().emit('game:respondRematch', { accept }, ack)),
      ),
    [runAction],
  );

  const sendMove = useCallback(
    (move: unknown) =>
      runAction(() => withAckTimeout((ack) => getRoomSocket().emit('game:move', { move }, ack))),
    [runAction],
  );

  const togglePause = useCallback(
    () =>
      runAction(() => withAckTimeout((ack) => getRoomSocket().emit('host:togglePause', {}, ack))),
    [runAction],
  );

  const forceSkip = useCallback(
    () =>
      runAction(() => withAckTimeout((ack) => getRoomSocket().emit('host:forceSkip', {}, ack))),
    [runAction],
  );

  const setParticipantRole = useCallback(
    (targetPlayerId: string, role: ParticipantRole) =>
      runAction(() =>
        withAckTimeout((ack) =>
          getRoomSocket().emit('host:setRole', { targetPlayerId, role }, ack),
        ),
      ),
    [runAction],
  );

  const transferHost = useCallback(
    (targetPlayerId: string) =>
      runAction(() =>
        withAckTimeout((ack) =>
          getRoomSocket().emit('host:transferHost', { targetPlayerId }, ack),
        ),
      ),
    [runAction],
  );

  const kickParticipant = useCallback(
    (targetPlayerId: string) =>
      runAction(() =>
        withAckTimeout((ack) =>
          getRoomSocket().emit('host:kickParticipant', { targetPlayerId }, ack),
        ),
      ),
    [runAction],
  );

  const updateSettings = useCallback(
    (payload: {
      gameId?: GameId;
      turnTimerSec?: TurnTimerOption;
      gameConfig?: unknown;
      isPublic?: boolean;
    }) =>
      runAction(() =>
        withAckTimeout((ack) =>
          getRoomSocket().emit('host:updateSettings', payload, ack),
        ),
      ),
    [runAction],
  );

  const resignGame = useCallback(
    () =>
      runAction(() => withAckTimeout((ack) => getRoomSocket().emit('game:resign', {}, ack))),
    [runAction],
  );

  const offerDraw = useCallback(
    () =>
      runAction(() => withAckTimeout((ack) => getRoomSocket().emit('game:offerDraw', {}, ack))),
    [runAction],
  );

  const respondDraw = useCallback(
    (accept: boolean) =>
      runAction(() =>
        withAckTimeout((ack) => getRoomSocket().emit('game:respondDraw', { accept }, ack)),
      ),
    [runAction],
  );

  const sendReaction = useCallback(
    (emoji: ReactionEmoji) =>
      runAction(() =>
        withAckTimeout((ack) => getRoomSocket().emit('room:reaction', { emoji }, ack)),
      ),
    [runAction],
  );

  const updateNickname = useCallback(
    async (nickname: string): Promise<AckResponse> => {
      const trimmed = nickname.trim();
      const res = await runAction(() =>
        withAckTimeout((ack) =>
          getRoomSocket().emit('room:updateNickname', { nickname: trimmed }, ack),
        ),
      );
      if (res.ok) {
        setStoredNickname(trimmed);
      }
      return res;
    },
    [runAction],
  );

  const selectTeam = useCallback(
    (teamIndex: 0 | 1) =>
      runAction(() =>
        withAckTimeout((ack) =>
          getRoomSocket().emit('room:selectTeam', { teamIndex }, ack),
        ),
      ),
    [runAction],
  );

  const toggleNextGameQueue = useCallback(
    () =>
      runAction(() =>
        withAckTimeout((ack) =>
          getRoomSocket().emit('room:toggleNextGameQueue', {}, ack),
        ),
      ),
    [runAction],
  );

  const draftNextPlayers = useCallback(
    () =>
      runAction(() =>
        withAckTimeout((ack) =>
          getRoomSocket().emit('host:draftNextPlayers', {}, ack),
        ),
      ),
    [runAction],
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
    draftNextPlayers,
  };
}
