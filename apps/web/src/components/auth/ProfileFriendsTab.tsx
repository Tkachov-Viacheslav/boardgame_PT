'use client';

import { useState } from 'react';
import { Check, Loader2, PawPrint, UserMinus, Users, X } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { PET_CATALOG } from '@/components/pet/petCatalog';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { CATALOG_GAMES } from '@/lib/gameCatalog';
import { useFriendsPresence } from './FriendsPresenceProvider';

export function ProfileFriendsTab() {
  const { selectedPet, petPreferences } = useAuth();
  const {
    acceptedFriends,
    incomingRequests,
    outgoingRequests,
    loading,
    presenceByUserId,
    acceptFriendRequest,
    removeFriendship,
    sendPetVisit,
  } = useFriendsPresence();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [visitStatus, setVisitStatus] = useState<{
    friendId: number;
    text: string;
    ok: boolean;
  } | null>(null);

  const handleSendPet = async (friendId: number, peerId: string): Promise<void> => {
    const petName = petPreferences.customNames[selectedPet] || PET_CATALOG[selectedPet].nameUk;
    const res = await sendPetVisit(peerId, selectedPet, petName);
    setVisitStatus({
      friendId,
      text: res.ok ? 'Пет уже прямує в гості!' : res.errorUk,
      ok: res.ok,
    });
    window.setTimeout(() => {
      setVisitStatus((prev) => (prev?.friendId === friendId ? null : prev));
    }, 3_000);
  };

  const sortedFriends = [...acceptedFriends].sort((a, b) => {
    const aOnline = presenceByUserId[a.peer.id]?.online ? 1 : 0;
    const bOnline = presenceByUserId[b.peer.id]?.online ? 1 : 0;
    if (aOnline !== bOnline) return bOnline - aOnline;
    return a.peer.displayName.localeCompare(b.peer.displayName, 'uk');
  });

  if (loading && acceptedFriends.length === 0 && incomingRequests.length === 0) {
    return (
      <div className="flex items-center justify-center py-10 text-textMuted">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-h-80 space-y-4 overflow-y-auto pr-1">
      {incomingRequests.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-terracotta">
            Вхідні запити ({incomingRequests.length})
          </p>
          {incomingRequests.map((req) => (
            <div
              key={req.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-terracotta/30 bg-terracotta/[0.05] px-3 py-2"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <AvatarBadge
                  nickname={req.peer.displayName}
                  avatarSeed={req.peer.id}
                  avatarUrl={req.peer.avatarUrl}
                  profileUserId={req.peer.id}
                  size="sm"
                />
                <span className="truncate text-xs font-semibold text-textPrimary">
                  {req.peer.displayName}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={busyId === req.id}
                  onClick={async () => {
                    setBusyId(req.id);
                    try {
                      await acceptFriendRequest(req.id);
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="inline-flex h-7 items-center gap-1 rounded-lg bg-olive px-2.5 text-[11px] font-semibold text-onAccent transition hover:bg-oliveHover disabled:opacity-50"
                >
                  <Check className="h-3 w-3" />
                  Прийняти
                </button>
                <button
                  type="button"
                  disabled={busyId === req.id}
                  aria-label="Відхилити запит"
                  onClick={async () => {
                    setBusyId(req.id);
                    try {
                      await removeFriendship(req.id);
                    } finally {
                      setBusyId(null);
                    }
                  }}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-borderWarm text-textMuted transition hover:text-terracotta"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {sortedFriends.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-borderWarm bg-canvas/50 px-5 py-7 text-center">
          <Users className="h-6 w-6 text-textMuted" />
          <p className="mt-2 text-xs font-semibold text-textPrimary">
            Поки немає друзів
          </p>
          <p className="mt-1 max-w-xs text-[11px] text-textMuted">
            Натисніть на аватарку гравця в кімнаті чи лобі, щоб додати його в друзі й запрошувати в ігри в один клік.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-textMuted">
            Друзі ({sortedFriends.length})
          </p>
          {sortedFriends.map((friend) => {
            const presence = presenceByUserId[friend.peer.id];
            const isOnline = Boolean(presence?.online);
            const gameTitle = presence?.gameId
              ? CATALOG_GAMES[presence.gameId]?.titleUk ?? presence.gameId
              : null;

            return (
              <div
                key={friend.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-borderWarm bg-canvas/60 px-3 py-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <AvatarBadge
                    nickname={friend.peer.displayName}
                    avatarSeed={friend.peer.id}
                    avatarUrl={friend.peer.avatarUrl}
                    profileUserId={friend.peer.id}
                    isOnline={isOnline}
                    size="sm"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-textPrimary">
                      {friend.peer.displayName}
                    </p>
                    <p className="truncate text-[11px] text-textMuted">
                      {isOnline
                        ? gameTitle
                          ? `У кімнаті · ${gameTitle}`
                          : 'У мережі'
                        : 'Не в мережі'}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {isOnline && (
                    <button
                      type="button"
                      title="Відправити пета в гості"
                      aria-label={`Відправити пета в гості до ${friend.peer.displayName}`}
                      onClick={() => void handleSendPet(friend.id, friend.peer.id)}
                      className="inline-flex h-7 items-center gap-1 rounded-lg border border-terracotta/30 bg-terracotta/[0.08] px-2 text-[11px] font-semibold text-terracotta transition hover:bg-terracotta/[0.16]"
                    >
                      <PawPrint className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === friend.id}
                    title="Видалити з друзів"
                    aria-label={`Видалити ${friend.peer.displayName} з друзів`}
                    onClick={async () => {
                      setBusyId(friend.id);
                      try {
                        await removeFriendship(friend.id);
                      } finally {
                        setBusyId(null);
                      }
                    }}
                  className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-textMuted transition hover:bg-terracotta/12 hover:text-terracotta"
                  >
                    <UserMinus className="h-3.5 w-3.5" />
                  </button>
                </div>
                {visitStatus?.friendId === friend.id && (
                  <p
                    className={`sr-only ${visitStatus.ok ? 'text-olive' : 'text-terracotta'}`}
                    role="status"
                  >
                    {visitStatus.text}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {outgoingRequests.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-textMuted">
            Надіслані запити ({outgoingRequests.length})
          </p>
          {outgoingRequests.map((req) => (
            <div
              key={req.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-borderWarm/70 bg-canvas/40 px-3 py-1.5 text-xs text-textMuted"
            >
              <span className="truncate">{req.peer.displayName}</span>
              <button
                type="button"
                disabled={busyId === req.id}
                onClick={async () => {
                  setBusyId(req.id);
                  try {
                    await removeFriendship(req.id);
                  } finally {
                    setBusyId(null);
                  }
                }}
                className="text-[11px] font-semibold text-textMuted hover:text-terracotta"
              >
                Скасувати
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
