'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  RoomCodeSchema,
  type ParticipantRole,
  type RoomErrorEvent,
  type RoomNoticeEvent,
  type RoomReactionEvent,
  type RoomStateView,
} from '@boardgame/shared';
import {
  consumeCreatedRoomHandoff,
  getStoredSessionToken,
  setStoredNickname,
  setStoredSessionToken,
} from '@/lib/session';
import {
  clearSilentSocketRefresh,
  getLatestBufferedRoomState,
  getRoomSocket,
  isSilentSocketRefresh,
  joinRoomViaSocket,
} from '@/lib/socketClient';
import { useRoomActions, type RoomActions } from '@/hooks/useRoomActions';
import {
  useRoomAudioCues,
  useRoomReactions,
  useRoomToasts,
  type RoomToastItem,
  type RoomToastVariant,
} from '@/hooks/useRoomFeedback';

export interface UseRoomSocketResult extends RoomActions {
  code: string;
  roomState: RoomStateView | null;
  isConnected: boolean;
  isJoining: boolean;
  needsJoinDialog: boolean;
  fatalErrorUk: string | null;
  joinErrorUk: string | null;
  toasts: RoomToastItem[];
  activeReactions: Record<string, RoomReactionEvent>;
  reactionFeed: RoomReactionEvent[];
  pushToast: (messageUk: string, variant?: RoomToastVariant) => void;
  dismissToast: (id: string) => void;
  submitJoin: (nickname: string, preferredRole: ParticipantRole) => Promise<boolean>;
}

interface SocketSubscriptionParams {
  code: string;
  isValidCode: boolean;
  invalidMessage: string | null;
  attemptAutoJoin: () => Promise<void>;
  onResetJoinRef: () => void;
  onConnectedChange: (connected: boolean) => void;
  onStateReceived: (state: RoomStateView) => void;
  onInvalidCode: (msg: string) => void;
  pushToast: (msg: string, variant?: RoomToastVariant) => void;
  recordReaction: (event: RoomReactionEvent) => void;
}

function useRoomSocketListeners(params: SocketSubscriptionParams): void {
  const {
    code,
    isValidCode,
    invalidMessage,
    attemptAutoJoin,
    onResetJoinRef,
    onConnectedChange,
    onStateReceived,
    onInvalidCode,
    pushToast,
    recordReaction,
  } = params;

  useEffect(() => {
    if (!isValidCode) {
      onInvalidCode(invalidMessage ?? 'Некоректний код кімнати');
      return;
    }

    const socket = getRoomSocket();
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
      pushToast(notice.messageUk, notice.type === 'warning' ? 'warning' : 'info');
    };
    const onError = (err: RoomErrorEvent): void => {
      if (err.code !== 'NICKNAME_REQUIRED') {
        pushToast(err.errorUk, 'error');
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:state', onState);
    socket.on('room:notice', onNotice);
    socket.on('room:error', onError);
    socket.on('room:reaction', recordReaction);

    if (socket.connected) {
      onConnectedChange(true);
      void attemptAutoJoin();
    } else {
      socket.connect();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:state', onState);
      socket.off('room:notice', onNotice);
      socket.off('room:error', onError);
      socket.off('room:reaction', recordReaction);
    };
  }, [
    attemptAutoJoin,
    code,
    invalidMessage,
    isValidCode,
    onConnectedChange,
    onInvalidCode,
    onResetJoinRef,
    onStateReceived,
    pushToast,
    recordReaction,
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
  const [isJoining, setIsJoining] = useState<boolean>(true);
  const [needsJoinDialog, setNeedsJoinDialog] = useState<boolean>(false);
  const [fatalErrorUk, setFatalErrorUk] = useState<string | null>(invalidMsg);
  const [joinErrorUk, setJoinErrorUk] = useState<string | null>(null);

  const { toasts, pushToast, dismissToast } = useRoomToasts();
  const { activeReactions, reactionFeed, recordReaction } = useRoomReactions();
  useRoomAudioCues(roomState);

  const joinedSocketIdRef = useRef<string | null>(null);
  const resetSocketJoin = useCallback((): void => {
    joinedSocketIdRef.current = null;
  }, []);

  const applyJoinedState = useCallback((state: RoomStateView): void => {
    setRoomState(state);
    setNeedsJoinDialog(false);
    setFatalErrorUk(null);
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
    const res = await joinRoomViaSocket(socket, {
      code,
      ...(token ? { sessionToken: token } : {}),
    });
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
    setNeedsJoinDialog(res.code === 'NICKNAME_REQUIRED');
    setFatalErrorUk(res.code === 'NICKNAME_REQUIRED' ? null : res.errorUk);
  }, [applyJoinedState, code, parsed.success]);

  const handleInvalidCode = useCallback((msg: string): void => {
    setFatalErrorUk(msg);
    setIsJoining(false);
  }, []);

  useRoomSocketListeners({
    code,
    isValidCode: parsed.success,
    invalidMessage: invalidMsg,
    attemptAutoJoin,
    onResetJoinRef: resetSocketJoin,
    onConnectedChange: setIsConnected,
    onStateReceived: applyJoinedState,
    onInvalidCode: handleInvalidCode,
    pushToast,
    recordReaction,
  });

  const submitJoin = useCallback(
    async (nickname: string, preferredRole: ParticipantRole): Promise<boolean> => {
      const socket = getRoomSocket();
      setJoinErrorUk(null);
      setIsJoining(true);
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
    isJoining,
    needsJoinDialog,
    fatalErrorUk,
    joinErrorUk,
    toasts,
    activeReactions,
    reactionFeed,
    pushToast,
    dismissToast,
    submitJoin,
    ...actions,
  };
}
