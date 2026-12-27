'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  TournamentCodeSchema,
  type AckResponse,
  type ParticipantRole,
  type ReactionEmoji,
  type RoomErrorEvent,
  type RoomKickedEvent,
  type RoomNoticeEvent,
  type RoomReactionEvent,
  type TournamentStateView,
  type TournamentUpdateSettingsPayload,
} from '@boardgame/shared';
import { useStickerChannel } from '@/components/stickers';
import {
  getStoredSessionToken,
  setStoredNickname,
  setStoredSessionToken,
} from '@/lib/session';
import {
  cancelScheduledDisconnect,
  disconnectRoomSocket,
  getRoomSocket,
  resolveActiveServerUrl,
  subscribeSocketReplaced,
  withAckTimeout,
  type TypedRoomSocket,
} from '@/lib/socketClient';
import {
  consumeCreatedTournamentHandoff,
  joinTournamentViaSocket,
} from '@/lib/tournamentClient';

export interface TournamentToast {
  id: string;
  messageUk: string;
  tone: 'info' | 'warning' | 'error' | 'success';
  fromAdmin?: boolean;
}

export interface UseTournamentSocketResult {
  code: string;
  state: TournamentStateView | null;
  isConnected: boolean;
  needsJoinDialog: boolean;
  isJoining: boolean;
  joinErrorUk: string | null;
  fatalErrorUk: string | null;
  kickedReasonUk: string | null;
  toasts: TournamentToast[];
  activeReactions: Record<string, RoomReactionEvent>;
  reactionFeed: RoomReactionEvent[];
  dismissToast: (id: string) => void;
  pushToast: (
    messageUk: string,
    tone?: TournamentToast['tone'],
    options?: { fromAdmin?: boolean },
  ) => void;
  submitJoin: (nickname: string, preferredRole?: ParticipantRole) => Promise<void>;
  retryJoinAfterKick: () => void;
  leaveTournament: () => Promise<void>;
  startTournament: () => Promise<AckResponse>;
  startNextStage: () => Promise<AckResponse>;
  restartTournament: () => Promise<AckResponse>;
  updateSettings: (payload: TournamentUpdateSettingsPayload) => Promise<AckResponse>;
  setRole: (targetPlayerId: string, role: ParticipantRole) => Promise<AckResponse>;
  kickParticipant: (targetPlayerId: string) => Promise<AckResponse>;
  updateNickname: (nickname: string) => Promise<AckResponse>;
  watchMatch: (matchId: string | null) => Promise<AckResponse>;
  sendMove: (move: unknown) => Promise<AckResponse>;
  resign: () => Promise<AckResponse>;
  offerDraw: () => Promise<AckResponse>;
  respondDraw: (accept: boolean) => Promise<AckResponse>;
  hostForfeitMatch: (matchId: string, winnerId: string) => Promise<AckResponse>;
  sendReaction: (emoji: ReactionEmoji) => Promise<AckResponse>;
}

export function useTournamentSocket(rawCode: string): UseTournamentSocketResult {
  const parsedCode = TournamentCodeSchema.safeParse(rawCode);
  const code = parsedCode.success ? parsedCode.data : rawCode.trim().toUpperCase();

  const [state, setState] = useState<TournamentStateView | null>(null);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [needsJoinDialog, setNeedsJoinDialog] = useState<boolean>(false);
  const [isJoining, setIsJoining] = useState<boolean>(false);
  const [joinErrorUk, setJoinErrorUk] = useState<string | null>(null);
  const [fatalErrorUk, setFatalErrorUk] = useState<string | null>(
    parsedCode.success ? null : 'Некоректний код турніру',
  );
  const [kickedReasonUk, setKickedReasonUk] = useState<string | null>(null);
  const [toasts, setToasts] = useState<TournamentToast[]>([]);
  const { activeReactions, reactionFeed, recordReaction } = useStickerChannel();

  const socketRef = useRef<TypedRoomSocket | null>(null);
  const hasJoinedRef = useRef<boolean>(false);
  const lastNicknameRef = useRef<string | undefined>(undefined);
  const lastPreferredRoleRef = useRef<ParticipantRole | undefined>(undefined);
  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      for (const timerId of timers.values()) {
        clearTimeout(timerId);
      }
      timers.clear();
    };
  }, []);

  const dismissToast = useCallback((id: string) => {
    const timerId = toastTimersRef.current.get(id);
    if (timerId !== undefined) {
      clearTimeout(timerId);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (
      messageUk: string,
      tone: TournamentToast['tone'] = 'info',
      options?: { fromAdmin?: boolean },
    ) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const fromAdmin = Boolean(options?.fromAdmin);
      setToasts((prev) => {
        const pinned = prev.filter((item) => item.fromAdmin);
        const regular = prev.filter((item) => !item.fromAdmin).slice(-3);
        const nextItem: TournamentToast = fromAdmin
          ? { id, messageUk, tone, fromAdmin: true }
          : { id, messageUk, tone };
        return [...pinned, ...regular, nextItem];
      });
      if (!fromAdmin) {
        const timerId = setTimeout(() => {
          toastTimersRef.current.delete(id);
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, 4_500);
        toastTimersRef.current.set(id, timerId);
      }
    },
    [],
  );

  const attemptJoin = useCallback(
    async (
      socket: TypedRoomSocket,
      nickname?: string,
      preferredRole?: ParticipantRole,
    ): Promise<void> => {
      const token = getStoredSessionToken();
      if (!nickname && !token) {
        setNeedsJoinDialog(true);
        return;
      }

      setIsJoining(true);
      setJoinErrorUk(null);
      const res = await joinTournamentViaSocket(socket, {
        code,
        ...(nickname ? { nickname } : {}),
        ...(token ? { sessionToken: token } : {}),
        ...(preferredRole ? { preferredRole } : {}),
      });
      setIsJoining(false);

      if (res.ok) {
        hasJoinedRef.current = true;
        setStoredSessionToken(res.sessionToken);
        if (nickname) {
          setStoredNickname(nickname);
        }
        setNeedsJoinDialog(false);
        setFatalErrorUk(null);
        setKickedReasonUk(null);
        if (res.state) {
          setState(res.state);
        }
        return;
      }

      if (res.code === 'TOURNAMENT_NOT_FOUND') {
        setFatalErrorUk(res.errorUk);
        setNeedsJoinDialog(false);
      } else if (res.code === 'NICKNAME_REQUIRED') {
        setNeedsJoinDialog(true);
      } else {
        setJoinErrorUk(res.errorUk);
        setNeedsJoinDialog(true);
      }
    },
    [code],
  );

  useEffect(() => {
    if (!parsedCode.success) {
      return;
    }

    let disposed = false;
    cancelScheduledDisconnect();

    const bindSocket = (socket: TypedRoomSocket): (() => void) => {
      socketRef.current = socket;

      const onConnect = (): void => {
        if (disposed) return;
        setIsConnected(true);
        const handoffState = consumeCreatedTournamentHandoff(code, socket.id);
        if (handoffState) {
          hasJoinedRef.current = true;
          setState(handoffState);
          setNeedsJoinDialog(false);
          return;
        }
        void attemptJoin(socket, lastNicknameRef.current, lastPreferredRoleRef.current);
      };

      const onDisconnect = (): void => {
        if (disposed) return;
        setIsConnected(false);
      };

      const onState = (next: TournamentStateView): void => {
        if (disposed || next.code !== code) return;
        hasJoinedRef.current = true;
        setState(next);
        setNeedsJoinDialog(false);
      };

      const onNotice = (event: RoomNoticeEvent): void => {
        if (disposed) return;
        pushToast(event.messageUk, event.type === 'warning' ? 'warning' : 'info', {
          fromAdmin: event.fromAdmin,
        });
      };

      const onError = (event: RoomErrorEvent): void => {
        if (disposed) return;
        pushToast(event.errorUk, 'error');
      };

      const onKicked = (event: RoomKickedEvent): void => {
        if (disposed || event.code !== code) return;
        hasJoinedRef.current = false;
        setKickedReasonUk(event.reasonUk);
        setState(null);
      };

      const onReaction = (event: RoomReactionEvent): void => {
        if (disposed) return;
        recordReaction(event);
      };

      socket.on('connect', onConnect);
      socket.on('disconnect', onDisconnect);
      socket.on('tournament:state', onState);
      socket.on('tournament:reaction', onReaction);
      socket.on('tournament:notice', onNotice);
      socket.on('tournament:error', onError);
      socket.on('tournament:kicked', onKicked);

      if (socket.connected) {
        onConnect();
      } else {
        socket.connect();
      }

      return () => {
        socket.off('connect', onConnect);
        socket.off('disconnect', onDisconnect);
        socket.off('tournament:state', onState);
        socket.off('tournament:reaction', onReaction);
        socket.off('tournament:notice', onNotice);
        socket.off('tournament:error', onError);
        socket.off('tournament:kicked', onKicked);
      };
    };

    let unbindCurrent: (() => void) | null = null;
    let unsubReplace: (() => void) | null = null;

    void resolveActiveServerUrl().then(() => {
      if (disposed) return;
      const socket = getRoomSocket();
      unbindCurrent = bindSocket(socket);
      unsubReplace = subscribeSocketReplaced((nextSocket) => {
        unbindCurrent?.();
        unbindCurrent = bindSocket(nextSocket);
      });
    });

    return () => {
      disposed = true;
      unbindCurrent?.();
      unsubReplace?.();
      disconnectRoomSocket();
    };
  }, [attemptJoin, code, parsedCode.success, pushToast, recordReaction]);

  const emitAction = useCallback(
    async (
      executor: (socket: TypedRoomSocket, ack: (res: AckResponse) => void) => void,
    ): Promise<AckResponse> => {
      const socket = socketRef.current;
      if (!socket || !socket.connected) {
        const err: AckResponse = {
          ok: false,
          code: 'OFFLINE',
          errorUk: 'Немає зʼєднання із сервером',
        };
        pushToast(err.errorUk, 'error');
        return err;
      }
      const res = await withAckTimeout((ack) => executor(socket, ack));
      if (!res.ok) {
        pushToast(res.errorUk, 'error');
      }
      return res;
    },
    [pushToast],
  );

  const submitJoin = useCallback(
    async (nickname: string, preferredRole?: ParticipantRole): Promise<void> => {
      lastNicknameRef.current = nickname;
      lastPreferredRoleRef.current = preferredRole;
      const socket = socketRef.current;
      if (!socket) return;
      await attemptJoin(socket, nickname, preferredRole);
    },
    [attemptJoin],
  );

  const retryJoinAfterKick = useCallback(() => {
    setKickedReasonUk(null);
    setNeedsJoinDialog(true);
  }, []);

  const leaveTournament = useCallback(async (): Promise<void> => {
    const socket = socketRef.current;
    if (socket?.connected && hasJoinedRef.current) {
      await withAckTimeout((ack) => {
        socket.emit('tournament:leave', {}, ack);
      });
    }
    hasJoinedRef.current = false;
  }, []);

  const startTournament = useCallback(
    () => emitAction((s, ack) => s.emit('tournament:start', {}, ack)),
    [emitAction],
  );

  const startNextStage = useCallback(
    () => emitAction((s, ack) => s.emit('tournament:startNextStage', {}, ack)),
    [emitAction],
  );

  const restartTournament = useCallback(
    () => emitAction((s, ack) => s.emit('tournament:restart', {}, ack)),
    [emitAction],
  );

  const updateSettings = useCallback(
    (payload: TournamentUpdateSettingsPayload) =>
      emitAction((s, ack) => s.emit('tournament:updateSettings', payload, ack)),
    [emitAction],
  );

  const setRole = useCallback(
    (targetPlayerId: string, role: ParticipantRole) =>
      emitAction((s, ack) => s.emit('tournament:setRole', { targetPlayerId, role }, ack)),
    [emitAction],
  );

  const kickParticipant = useCallback(
    (targetPlayerId: string) =>
      emitAction((s, ack) => s.emit('tournament:kickParticipant', { targetPlayerId }, ack)),
    [emitAction],
  );

  const updateNickname = useCallback(
    async (nickname: string) => {
      const res = await emitAction((s, ack) =>
        s.emit('tournament:updateNickname', { nickname }, ack),
      );
      if (res.ok) {
        setStoredNickname(nickname);
      }
      return res;
    },
    [emitAction],
  );

  const watchMatch = useCallback(
    (matchId: string | null) =>
      emitAction((s, ack) => s.emit('tournament:watchMatch', { matchId }, ack)),
    [emitAction],
  );

  const sendMove = useCallback(
    (move: unknown) => emitAction((s, ack) => s.emit('tournament:move', { move }, ack)),
    [emitAction],
  );

  const resign = useCallback(
    () => emitAction((s, ack) => s.emit('tournament:resign', {}, ack)),
    [emitAction],
  );

  const offerDraw = useCallback(
    () => emitAction((s, ack) => s.emit('tournament:offerDraw', {}, ack)),
    [emitAction],
  );

  const respondDraw = useCallback(
    (accept: boolean) =>
      emitAction((s, ack) => s.emit('tournament:respondDraw', { accept }, ack)),
    [emitAction],
  );

  const hostForfeitMatch = useCallback(
    (matchId: string, winnerId: string) =>
      emitAction((s, ack) => s.emit('tournament:hostForfeitMatch', { matchId, winnerId }, ack)),
    [emitAction],
  );

  const sendReaction = useCallback(
    (emoji: ReactionEmoji) =>
      emitAction((s, ack) => s.emit('tournament:reaction', { emoji }, ack)),
    [emitAction],
  );

  return {
    code,
    state,
    isConnected,
    needsJoinDialog,
    isJoining,
    joinErrorUk,
    fatalErrorUk,
    kickedReasonUk,
    toasts,
    activeReactions,
    reactionFeed,
    dismissToast,
    pushToast,
    submitJoin,
    retryJoinAfterKick,
    leaveTournament,
    startTournament,
    startNextStage,
    restartTournament,
    updateSettings,
    setRole,
    kickParticipant,
    updateNickname,
    watchMatch,
    sendMove,
    resign,
    offerDraw,
    respondDraw,
    hostForfeitMatch,
    sendReaction,
  };
}
