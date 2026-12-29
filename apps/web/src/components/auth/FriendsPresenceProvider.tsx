'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Gamepad2, X } from 'lucide-react';
import type {
  AckResponse,
  PetVisitEvent,
  PresenceSubscribeAckData,
  PresenceUpdateEvent,
  RoomInviteEvent,
  UserPresenceView,
} from '@boardgame/shared';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { getCurrentAuthToken } from '@/lib/authToken';
import {
  acceptFriendRequestDb,
  fetchMyFriendships,
  removeFriendshipDb,
  sendFriendRequestDb,
  type FriendshipItem,
} from '@/lib/friendsClient';
import { CATALOG_GAMES } from '@/lib/gameCatalog';
import {
  getRoomSocket,
  subscribeSocketReplaced,
  type TypedRoomSocket,
} from '@/lib/socketClient';
import { useAuth } from './AuthProvider';

export type FriendRelationState =
  | { kind: 'none' }
  | { kind: 'self' }
  | { kind: 'friends'; friendshipId: number }
  | { kind: 'outgoing'; friendshipId: number }
  | { kind: 'incoming'; friendshipId: number };

interface FriendsPresenceContextValue {
  friendships: readonly FriendshipItem[];
  acceptedFriends: readonly FriendshipItem[];
  incomingRequests: readonly FriendshipItem[];
  outgoingRequests: readonly FriendshipItem[];
  loading: boolean;
  presenceByUserId: Readonly<Record<string, UserPresenceView>>;
  refreshFriendships: () => Promise<void>;
  getRelationWith: (targetUserId: string) => FriendRelationState;
  sendFriendRequest: (targetUserId: string) => Promise<{ ok: boolean; errorUk?: string }>;
  acceptFriendRequest: (friendshipId: number) => Promise<{ ok: boolean; errorUk?: string }>;
  removeFriendship: (friendshipId: number) => Promise<{ ok: boolean; errorUk?: string }>;
  sendRoomInvite: (toUserId: string, roomCode: string) => Promise<AckResponse>;
  sendPetVisit: (toUserId: string, petId: string, petName?: string) => Promise<AckResponse>;
  incomingPetVisit: PetVisitEvent | null;
  dismissPetVisit: () => void;
}

const FriendsPresenceContext = createContext<FriendsPresenceContextValue>({
  friendships: [],
  acceptedFriends: [],
  incomingRequests: [],
  outgoingRequests: [],
  loading: false,
  presenceByUserId: {},
  refreshFriendships: async () => {},
  getRelationWith: () => ({ kind: 'none' }),
  sendFriendRequest: async () => ({ ok: false }),
  acceptFriendRequest: async () => ({ ok: false }),
  removeFriendship: async () => ({ ok: false }),
  sendRoomInvite: async () => ({ ok: false, errorUk: 'Недоступно' }),
  sendPetVisit: async () => ({ ok: false, errorUk: 'Недоступно' }),
  incomingPetVisit: null,
  dismissPetVisit: () => {},
});

export function useFriendsPresence(): FriendsPresenceContextValue {
  return useContext(FriendsPresenceContext);
}

const INVITE_TTL_MS = 25_000;

function RoomInviteToasts({
  invites,
  onAccept,
  onDismiss,
}: {
  invites: readonly RoomInviteEvent[];
  onAccept: (invite: RoomInviteEvent) => void;
  onDismiss: (inviteId: string) => void;
}) {
  if (invites.length === 0 || typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="pointer-events-none fixed right-3 top-3 z-[120] flex w-[calc(100vw-1.5rem)] max-w-sm flex-col gap-2 sm:right-4 sm:top-4"
      aria-live="polite"
    >
      {invites.map((invite) => {
        const gameTitle = CATALOG_GAMES[invite.gameId]?.titleUk ?? invite.gameId;
        return (
          <div
            key={invite.inviteId}
            className="pointer-events-auto flex flex-col gap-2.5 rounded-2xl border border-terracotta/40 bg-surface p-3.5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <AvatarBadge
                  nickname={invite.fromNickname}
                  avatarSeed={invite.fromUserId}
                  avatarUrl={invite.fromAvatarUrl}
                  profileUserId={invite.fromUserId}
                  size="md"
                />
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-textPrimary">
                    {invite.fromNickname}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-textMuted">
                    <Gamepad2 className="h-3.5 w-3.5 shrink-0 text-terracotta" />
                    <span className="truncate">Запрошує у «{gameTitle}»</span>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDismiss(invite.inviteId)}
                aria-label="Закрити запрошення"
                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-textMuted transition hover:bg-canvas hover:text-textPrimary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onAccept(invite)}
                className="flex-1 rounded-xl bg-olive px-3 py-1.5 text-xs font-semibold text-onAccent transition hover:bg-oliveHover"
              >
                Приєднатися
              </button>
              <button
                type="button"
                onClick={() => onDismiss(invite.inviteId)}
                className="rounded-xl border border-borderWarm bg-canvas px-3 py-1.5 text-xs font-semibold text-textMuted transition hover:text-textPrimary"
              >
                Пізніше
              </button>
            </div>
          </div>
        );
      })}
    </div>,
    document.body,
  );
}

export function FriendsPresenceProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const router = useRouter();
  const [friendships, setFriendships] = useState<FriendshipItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [presenceByUserId, setPresenceByUserId] = useState<
    Record<string, UserPresenceView>
  >({});
  const [invites, setInvites] = useState<RoomInviteEvent[]>([]);
  const [incomingPetVisit, setIncomingPetVisit] = useState<PetVisitEvent | null>(null);

  const myUserId = profile?.id ?? null;
  const displayNameRef = useRef<string>(profile?.displayName ?? 'Гравець');
  displayNameRef.current = profile?.displayName ?? 'Гравець';

  const refreshFriendships = useCallback(async (): Promise<void> => {
    if (!myUserId) {
      setFriendships([]);
      return;
    }
    setLoading(true);
    try {
      const list = await fetchMyFriendships(myUserId);
      setFriendships(list);
    } finally {
      setLoading(false);
    }
  }, [myUserId]);

  useEffect(() => {
    void refreshFriendships();
  }, [refreshFriendships]);

  const acceptedFriends = useMemo(
    () => friendships.filter((f) => f.status === 'accepted'),
    [friendships],
  );
  const incomingRequests = useMemo(
    () =>
      friendships.filter(
        (f) => f.status === 'pending' && f.addresseeId === myUserId,
      ),
    [friendships, myUserId],
  );
  const outgoingRequests = useMemo(
    () =>
      friendships.filter(
        (f) => f.status === 'pending' && f.requesterId === myUserId,
      ),
    [friendships, myUserId],
  );

  const friendIdsKey = useMemo(
    () => acceptedFriends.map((f) => f.peer.id).sort().join(','),
    [acceptedFriends],
  );
  const friendIdsRef = useRef<string[]>([]);
  friendIdsRef.current = friendIdsKey ? friendIdsKey.split(',') : [];

  const syncSocketPresence = useCallback((socket: TypedRoomSocket): void => {
    const token = getCurrentAuthToken();
    if (!token || !socket.connected) return;
    socket.emit(
      'presence:auth',
      { authToken: token, nickname: displayNameRef.current },
      () => {
        const ids = friendIdsRef.current;
        if (ids.length === 0) return;
        socket.emit(
          'presence:subscribe',
          { userIds: ids },
          (res: AckResponse<PresenceSubscribeAckData>) => {
            if (res.ok) {
              setPresenceByUserId(res.statuses);
            }
          },
        );
      },
    );
  }, []);

  useEffect(() => {
    if (!myUserId) {
      setPresenceByUserId({});
      setInvites([]);
      return;
    }

    let currentSocket = getRoomSocket();

    const onConnect = (): void => {
      syncSocketPresence(currentSocket);
    };

    const onPresenceUpdate = (event: PresenceUpdateEvent): void => {
      setPresenceByUserId((prev) => ({
        ...prev,
        [event.userId]: event.presence,
      }));
    };

    const onInviteReceived = (event: RoomInviteEvent): void => {
      setInvites((prev) => {
        if (prev.some((i) => i.inviteId === event.inviteId)) return prev;
        return [event, ...prev].slice(0, 3);
      });
      window.setTimeout(() => {
        setInvites((prev) => prev.filter((i) => i.inviteId !== event.inviteId));
      }, INVITE_TTL_MS);
    };

    const onPetVisited = (event: PetVisitEvent): void => {
      setIncomingPetVisit(event);
    };

    const attach = (sock: TypedRoomSocket): void => {
      sock.on('connect', onConnect);
      sock.on('presence:update', onPresenceUpdate);
      sock.on('invite:received', onInviteReceived);
      sock.on('pet:visited', onPetVisited);
      if (sock.connected) {
        syncSocketPresence(sock);
      } else {
        sock.connect();
      }
    };

    const detach = (sock: TypedRoomSocket): void => {
      sock.off('connect', onConnect);
      sock.off('presence:update', onPresenceUpdate);
      sock.off('invite:received', onInviteReceived);
      sock.off('pet:visited', onPetVisited);
    };

    attach(currentSocket);

    const unsubscribeReplaced = subscribeSocketReplaced((nextSocket) => {
      detach(currentSocket);
      currentSocket = nextSocket;
      attach(currentSocket);
    });

    return () => {
      unsubscribeReplaced();
      detach(currentSocket);
    };
  }, [myUserId, syncSocketPresence]);

  useEffect(() => {
    if (!myUserId) return;
    const socket = getRoomSocket();
    if (!socket.connected) return;
    const ids = friendIdsRef.current;
    socket.emit(
      'presence:subscribe',
      { userIds: ids },
      (res: AckResponse<PresenceSubscribeAckData>) => {
        if (res.ok) {
          setPresenceByUserId(res.statuses);
        }
      },
    );
  }, [myUserId, friendIdsKey]);

  const getRelationWith = useCallback(
    (targetUserId: string): FriendRelationState => {
      if (!myUserId) return { kind: 'none' };
      if (targetUserId === myUserId) return { kind: 'self' };
      const row = friendships.find((f) => f.peer.id === targetUserId);
      if (!row) return { kind: 'none' };
      if (row.status === 'accepted') return { kind: 'friends', friendshipId: row.id };
      if (row.requesterId === myUserId) return { kind: 'outgoing', friendshipId: row.id };
      return { kind: 'incoming', friendshipId: row.id };
    },
    [myUserId, friendships],
  );

  const sendFriendRequest = useCallback(
    async (targetUserId: string): Promise<{ ok: boolean; errorUk?: string }> => {
      if (!myUserId) return { ok: false, errorUk: 'Увійдіть через Discord' };
      const res = await sendFriendRequestDb(myUserId, targetUserId);
      if (res.ok) await refreshFriendships();
      return res;
    },
    [myUserId, refreshFriendships],
  );

  const acceptFriendRequest = useCallback(
    async (friendshipId: number): Promise<{ ok: boolean; errorUk?: string }> => {
      const res = await acceptFriendRequestDb(friendshipId);
      if (res.ok) await refreshFriendships();
      return res;
    },
    [refreshFriendships],
  );

  const removeFriendship = useCallback(
    async (friendshipId: number): Promise<{ ok: boolean; errorUk?: string }> => {
      const res = await removeFriendshipDb(friendshipId);
      if (res.ok) await refreshFriendships();
      return res;
    },
    [refreshFriendships],
  );

  const sendRoomInvite = useCallback(
    async (toUserId: string, roomCode: string): Promise<AckResponse> => {
      const socket = getRoomSocket();
      if (!socket.connected) {
        return { ok: false, errorUk: 'Немає зʼєднання із сервером' };
      }
      return new Promise<AckResponse>((resolve) => {
        const timer = window.setTimeout(() => {
          resolve({ ok: false, errorUk: 'Сервер не відповів вчасно' });
        }, 5_000);
        socket.emit(
          'invite:send',
          { toUserId, roomCode, nickname: displayNameRef.current },
          (ack: AckResponse) => {
            window.clearTimeout(timer);
            resolve(ack);
          },
        );
      });
    },
    [],
  );

  const sendPetVisit = useCallback(
    async (toUserId: string, petId: string, petName?: string): Promise<AckResponse> => {
      const socket = getRoomSocket();
      if (!socket.connected) {
        return { ok: false, errorUk: 'Немає зʼєднання із сервером' };
      }
      return new Promise<AckResponse>((resolve) => {
        const timer = window.setTimeout(() => {
          resolve({ ok: false, errorUk: 'Сервер не відповів вчасно' });
        }, 5_000);
        socket.emit(
          'pet:visit',
          { toUserId, petId, petName, nickname: displayNameRef.current },
          (ack: AckResponse) => {
            window.clearTimeout(timer);
            resolve(ack);
          },
        );
      });
    },
    [],
  );

  const dismissPetVisit = useCallback((): void => {
    setIncomingPetVisit(null);
  }, []);

  const handleDismissInvite = useCallback((inviteId: string): void => {
    setInvites((prev) => prev.filter((i) => i.inviteId !== inviteId));
  }, []);

  const handleAcceptInvite = useCallback(
    (invite: RoomInviteEvent): void => {
      handleDismissInvite(invite.inviteId);
      router.push(`/room/${invite.roomCode}`);
    },
    [handleDismissInvite, router],
  );

  const value = useMemo<FriendsPresenceContextValue>(
    () => ({
      friendships,
      acceptedFriends,
      incomingRequests,
      outgoingRequests,
      loading,
      presenceByUserId,
      refreshFriendships,
      getRelationWith,
      sendFriendRequest,
      acceptFriendRequest,
      removeFriendship,
      sendRoomInvite,
      sendPetVisit,
      incomingPetVisit,
      dismissPetVisit,
    }),
    [
      friendships,
      acceptedFriends,
      incomingRequests,
      outgoingRequests,
      loading,
      presenceByUserId,
      refreshFriendships,
      getRelationWith,
      sendFriendRequest,
      acceptFriendRequest,
      removeFriendship,
      sendRoomInvite,
      sendPetVisit,
      incomingPetVisit,
      dismissPetVisit,
    ],
  );

  return (
    <FriendsPresenceContext.Provider value={value}>
      {children}
      <RoomInviteToasts
        invites={invites}
        onAccept={handleAcceptInvite}
        onDismiss={handleDismissInvite}
      />
    </FriendsPresenceContext.Provider>
  );
}
