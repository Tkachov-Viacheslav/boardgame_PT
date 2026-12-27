'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react';
import {
  RoomCodeSchema,
  type ParticipantRole,
  type RoomErrorEvent,
  type RoomKickedEvent,
  type RoomNoticeEvent,
  type RoomReactionEvent,
  type RoomStateView,
} from '@boardgame/shared';
import {
  clearStoredLastRoomCode,
  consumeCreatedRoomHandoff,
  getStoredSessionToken,
  setStoredLastRoomCode,
  setStoredNickname,
  setStoredSessionToken,
} from '@/lib/session';
import { incrementLocalGamePlayCount } from '@/lib/gamePlayStats';
import {
  cancelScheduledDisconnect,
  clearSilentSocketRefresh,
  disconnectRoomSocket,
  ensureSocketConnected,
  getLatestBufferedRoomState,
  getRoomSocket,
  isSilentSocketRefresh,
  joinRoomViaSocket,
  resolveActiveServerUrl,
  scheduleDisconnectRoomSocket,
  subscribeSocketReplaced,
  type TypedRoomSocket,
} from '@/lib/socketClient';
import { useRoomActions, type RoomActions } from '@/hooks/useRoomActions';
import { useRoomIdleDisconnect } from '@/hooks/useRoomIdleDisconnect';
import {
  useRoomAudioCues,
  useRoomReactions,
  useRoomToasts,
  type RoomToastItem,
  type RoomToastOptions,
  type RoomToastVariant,
} from '@/hooks/useRoomFeedback';

export interface UseRoomSocketResult extends RoomActions {
  code: string;
  roomState: RoomStateView | null;
  isConnected: boolean;
  isIdlePaused: boolean;
  isJoining: boolean;
  needsJoinDialog: boolean;
  fatalErrorUk: string | null;
  kickedReasonUk: string | null;
  joinErrorUk: string | null;
  toasts: RoomToastItem[];
  activeReactions: Record<string, RoomReactionEvent>;
  reactionFeed: RoomReactionEvent[];
  pushToast: (
    messageUk: string,
    variant?: RoomToastVariant,
    options?: RoomToastOptions,
  ) => void;
  dismissToast: (id: string) => void;
  submitJoin: (nickname: string, preferredRole: ParticipantRole) => Promise<boolean>;
  reconnectFromIdle: () => void;
  retryJoinAfterKick: () => void;
}

interface SocketSubscriptionParams {
  code: string;
  isValidCode: boolean;
  invalidMessage: string | null;
  boundSocketRef: MutableRefObject<TypedRoomSocket | null>;
  socketBindEpoch: number;
  attemptAutoJoin: () => Promise<void>;
  onResetJoinRef: () => void;
  onConnectedChange: (connected: boolean) => void;
  onStateReceived: (state: RoomStateView) => void;
  onInvalidCode: (msg: string) => void;
  onKicked: (reasonUk: string) => void;
  pushToast: (
    msg: string,
    variant?: RoomToastVariant,
    options?: RoomToastOptions,
  ) => void;
  recordReaction: (event: RoomReactionEvent) => void;
}

function useRoomSocketListeners(params: SocketSubscriptionParams): void {
  const {
    code,
    isValidCode,
    invalidMessage,
    boundSocketRef,
    socketBindEpoch,
    attemptAutoJoin,
    onResetJoinRef,
    onConnectedChange,
    onStateReceived,
    onInvalidCode,
    onKicked,
    pushToast,
    recordReaction,
  } = params;

  useEffect(() => {
    if (!isValidCode) {
      disconnectRoomSocket();
      onInvalidCode(invalidMessage ?? 'Некоректний код кімнати');
      return;
    }

    cancelScheduledDisconnect();
    let cancelled = false;
    let boundSocket: TypedRoomSocket | null = null;

    const onConnect = (): void => {
      onConnectedChange(true);
      void attemptAutoJoin();
    };
    const onDisconnect = (): void => {
      onResetJoinRef();
      if (!isSilentSocketRefresh()) {
        onConnectedChange(false);
      }
    };
    const onState = (nextState: RoomStateView): void => {
      if (nextState.code === code) {
        onStateReceived(nextState);
      }
    };
    const onNotice = (notice: RoomNoticeEvent): void => {
      pushToast(notice.messageUk, notice.type === 'warning' ? 'warning' : 'info', {
        fromAdmin: notice.fromAdmin,
      });
    };
    const onError = (err: RoomErrorEvent): void => {
      if (err.code !== 'NICKNAME_REQUIRED') {
        pushToast(err.errorUk, 'error');
      }
    };
    const onRoomKicked = (event: RoomKickedEvent): void => {
      if (event.code === code) {
        onKicked(event.reasonUk);
      }
    };

    const attachAndConnect = (socket: TypedRoomSocket): void => {
      boundSocket = socket;
      boundSocketRef.current = socket;
      socket.on('connect', onConnect);
      socket.on('disconnect', onDisconnect);
      socket.on('room:state', onState);
      socket.on('room:notice', onNotice);
      socket.on('room:error', onError);
      socket.on('room:kicked', onRoomKicked);
      socket.on('room:reaction', recordReaction);

      if (socket.connected) {
        onConnectedChange(true);
        void attemptAutoJoin();
      } else {
        socket.connect();
      }
    };

    const existingSocket = getRoomSocket();
    if (existingSocket.connected) {
      attachAndConnect(existingSocket);
    } else {
      void resolveActiveServerUrl().then(() => {
        if (cancelled) return;
        attachAndConnect(getRoomSocket());
      });
    }

    return () => {
      cancelled = true;
      if (!boundSocket) return;
      if (boundSocketRef.current === boundSocket) {
        boundSocketRef.current = null;
      }
      boundSocket.off('connect', onConnect);
      boundSocket.off('disconnect', onDisconnect);
      boundSocket.off('room:state', onState);
      boundSocket.off('room:notice', onNotice);
      boundSocket.off('room:error', onError);
      boundSocket.off('room:kicked', onRoomKicked);
      boundSocket.off('room:reaction', recordReaction);
    };
  }, [
    attemptAutoJoin,
    boundSocketRef,
    code,
    invalidMessage,
    isValidCode,
    onConnectedChange,
    onInvalidCode,
    onKicked,
    onResetJoinRef,
    onStateReceived,
    pushToast,
    recordReaction,
    socketBindEpoch,
  ]);
}

export function useRoomSocket(rawCode: string): UseRoomSocketResult {
  const parsed = useMemo(() => RoomCodeSchema.safeParse(rawCode), [rawCode]);
  const code = parsed.success ? parsed.data : rawCode.trim().toUpperCase();
  const invalidMsg = parsed.success
    ? null
    : parsed.error.issues[0]?.message ?? 'Некоректний код кімнати';

  const [roomState, setRoomState] = useState<RoomStateView | null>(null);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [isIdlePaused, setIsIdlePaused] = useState<boolean>(false);
  const [serverActivityTick, setServerActivityTick] = useState<number>(0);
  const [isJoining, setIsJoining] = useState<boolean>(true);
  const [needsJoinDialog, setNeedsJoinDialog] = useState<boolean>(false);
  const [fatalErrorUk, setFatalErrorUk] = useState<string | null>(invalidMsg);
  const [kickedReasonUk, setKickedReasonUk] = useState<string | null>(null);
  const [joinErrorUk, setJoinErrorUk] = useState<string | null>(null);
  const [socketBindEpoch, setSocketBindEpoch] = useState<number>(0);

  const boundSocketRef = useRef<TypedRoomSocket | null>(null);

  const { toasts, pushToast, dismissToast } = useRoomToasts();
  const { activeReactions, reactionFeed, recordReaction } = useRoomReactions();
  useRoomAudioCues(roomState);

  const prevPlayingKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (!roomState || roomState.status !== 'playing') {
      prevPlayingKeyRef.current = null;
      return;
    }
    const key = `${roomState.code}:${roomState.gameId}`;
    if (prevPlayingKeyRef.current !== key) {
      prevPlayingKeyRef.current = key;
      incrementLocalGamePlayCount(roomState.gameId);
    }
  }, [roomState]);

  useEffect(() => {
    cancelScheduledDisconnect();
    const unsubFailover = subscribeSocketReplaced(() => {
      setSocketBindEpoch((prev) => prev + 1);
    });
    return () => {
      unsubFailover();
      scheduleDisconnectRoomSocket();
    };
  }, []);

  const joinedSocketIdRef = useRef<string | null>(null);
  const resetSocketJoin = useCallback((): void => {
    joinedSocketIdRef.current = null;
  }, []);

  const applyJoinedState = useCallback((state: RoomStateView): void => {
    setRoomState(state);
    setStoredLastRoomCode(state.code);
    setIsIdlePaused(false);
    setServerActivityTick((prev) => prev + 1);
    setNeedsJoinDialog(false);
    setFatalErrorUk(null);
    setKickedReasonUk(null);
    setIsJoining(false);
  }, []);

  const attemptAutoJoin = useCallback(async (): Promise<void> => {
    const socket = getRoomSocket();
    if (!socket.connected || !parsed.success || joinedSocketIdRef.current === socket.id) {
      return;
    }
    const handoff = consumeCreatedRoomHandoff(code, socket.id);
    if (handoff) {
      joinedSocketIdRef.current = socket.id ?? null;
      applyJoinedState(handoff);
      clearSilentSocketRefresh();
      return;
    }
    setIsJoining(true);
    const token = getStoredSessionToken();
    const joinPayload = {
      code,
      ...(token ? { sessionToken: token } : {}),
    };
    let res = await joinRoomViaSocket(socket, joinPayload);
    if (!res.ok && res.code === 'TIMEOUT' && socket.connected) {
      res = await joinRoomViaSocket(socket, joinPayload);
    }
    clearSilentSocketRefresh();
    if (res.ok) {
      joinedSocketIdRef.current = socket.id ?? null;
      setStoredSessionToken(res.sessionToken);
      const nextState = res.state ?? getLatestBufferedRoomState(code);
      if (nextState) {
        applyJoinedState(nextState);
      } else {
        setIsJoining(false);
      }
      return;
    }
    setIsJoining(false);
    if (res.code === 'NICKNAME_REQUIRED') {
      setNeedsJoinDialog(true);
      setFatalErrorUk(null);
      return;
    }
    setNeedsJoinDialog(false);
    if (res.code === 'ROOM_NOT_FOUND') {
      clearStoredLastRoomCode();
    }
    setFatalErrorUk(res.errorUk);
    setIsConnected(false);
    disconnectRoomSocket();
  }, [applyJoinedState, code, parsed.success]);

  const handleInvalidCode = useCallback((msg: string): void => {
    setFatalErrorUk(msg);
    setIsJoining(false);
  }, []);

  const handleKicked = useCallback(
    (reasonUk: string): void => {
      resetSocketJoin();
      clearStoredLastRoomCode();
      setRoomState(null);
      setNeedsJoinDialog(false);
      setIsJoining(false);
      setIsConnected(false);
      setKickedReasonUk(reasonUk);
      disconnectRoomSocket();
    },
    [resetSocketJoin],
  );

  useRoomSocketListeners({
    code,
    isValidCode: parsed.success,
    invalidMessage: invalidMsg,
    boundSocketRef,
    socketBindEpoch,
    attemptAutoJoin,
    onResetJoinRef: resetSocketJoin,
    onConnectedChange: setIsConnected,
    onStateReceived: applyJoinedState,
    onInvalidCode: handleInvalidCode,
    onKicked: handleKicked,
    pushToast,
    recordReaction,
  });

  const submitJoin = useCallback(
    async (nickname: string, preferredRole: ParticipantRole): Promise<boolean> => {
      setJoinErrorUk(null);
      setIsJoining(true);
      let socket: ReturnType<typeof getRoomSocket>;
      try {
        cancelScheduledDisconnect();
        setIsIdlePaused(false);
        socket = await ensureSocketConnected();
        if (boundSocketRef.current !== socket) {
          setSocketBindEpoch((prev) => prev + 1);
        }
      } catch (err) {
        setIsJoining(false);
        setJoinErrorUk(
          err instanceof Error
            ? err.message
            : 'Не вдалося з’єднатися з ігровим сервером',
        );
        return false;
      }
      const token = getStoredSessionToken();
      const res = await joinRoomViaSocket(socket, {
        code,
        nickname: nickname.trim(),
        preferredRole,
        ...(token ? { sessionToken: token } : {}),
      });
      setIsJoining(false);
      if (!res.ok) {
        setJoinErrorUk(res.errorUk);
        return false;
      }
      joinedSocketIdRef.current = socket.id ?? null;
      setStoredSessionToken(res.sessionToken);
      setStoredNickname(nickname.trim());
      if (res.state) {
        applyJoinedState(res.state);
      } else {
        setNeedsJoinDialog(false);
      }
      return true;
    },
    [applyJoinedState, code],
  );

  const handleIdlePause = useCallback((): void => {
    resetSocketJoin();
    setIsIdlePaused(true);
    setIsConnected(false);
    disconnectRoomSocket();
  }, [resetSocketJoin]);

  const reconnectFromIdle = useCallback((): void => {
    if (!parsed.success) {
      return;
    }
    cancelScheduledDisconnect();
    setIsIdlePaused(false);
    void resolveActiveServerUrl().then(() => {
      const socket = getRoomSocket();
      if (boundSocketRef.current !== socket) {
        setSocketBindEpoch((prev) => prev + 1);
        return;
      }
      if (socket.connected) {
        setIsConnected(true);
        void attemptAutoJoin();
      } else {
        socket.connect();
      }
    });
  }, [attemptAutoJoin, parsed.success]);

  const retryJoinAfterKick = useCallback((): void => {
    if (!parsed.success) {
      return;
    }
    setKickedReasonUk(null);
    setFatalErrorUk(null);
    setJoinErrorUk(null);
    setNeedsJoinDialog(true);
  }, [parsed.success]);

  useRoomIdleDisconnect({
    enabled: parsed.success && fatalErrorUk === null && kickedReasonUk === null,
    isIdlePaused,
    serverActivityTick,
    onIdlePause: handleIdlePause,
    onResumeFromIdle: reconnectFromIdle,
  });

  const actions = useRoomActions({
    code,
    roomState,
    onStateUpdated: applyJoinedState,
    onResetSocketJoin: resetSocketJoin,
    pushToast,
  });

  return {
    code,
    roomState,
    isConnected,
    isIdlePaused,
    isJoining,
    needsJoinDialog,
    fatalErrorUk,
    kickedReasonUk,
    joinErrorUk,
    toasts,
    activeReactions,
    reactionFeed,
    pushToast,
    dismissToast,
    submitJoin,
    reconnectFromIdle,
    retryJoinAfterKick,
    ...actions,
  };
}
