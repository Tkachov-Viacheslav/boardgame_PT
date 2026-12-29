'use client';

import { useState } from 'react';
import { Check, Loader2, Send, Users } from 'lucide-react';
import { useAuth } from '@/components/auth/AuthProvider';
import { useFriendsPresence } from '@/components/auth/FriendsPresenceProvider';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { CATALOG_GAMES } from '@/lib/gameCatalog';

export interface InviteFriendsSectionProps {
  roomCode: string;
}

export function InviteFriendsSection({ roomCode }: InviteFriendsSectionProps) {
  const { profile } = useAuth();
  const { acceptedFriends, presenceByUserId, sendRoomInvite } = useFriendsPresence();
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [sentIds, setSentIds] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!profile || acceptedFriends.length === 0) return null;

  const sortedFriends = [...acceptedFriends].sort((a, b) => {
    const aOnline = presenceByUserId[a.peer.id]?.online ? 1 : 0;
    const bOnline = presenceByUserId[b.peer.id]?.online ? 1 : 0;
    if (aOnline !== bOnline) return bOnline - aOnline;
    return a.peer.displayName.localeCompare(b.peer.displayName, 'uk');
  });

  const onlineCount = sortedFriends.filter((f) => presenceByUserId[f.peer.id]?.online).length;

  const handleInvite = async (targetUserId: string): Promise<void> => {
    setSendingId(targetUserId);
    setFeedback(null);
    try {
      const res = await sendRoomInvite(targetUserId, roomCode);
      if (res.ok) {
        setSentIds((prev) => ({ ...prev, [targetUserId]: true }));
        window.setTimeout(() => {
          setSentIds((prev) => ({ ...prev, [targetUserId]: false }));
        }, 5_000);
      } else {
        setFeedback(res.errorUk);
      }
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div className="rounded-2xl border border-borderWarm bg-surface p-3.5 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-textPrimary">
          <Users className="h-3.5 w-3.5 text-olive" />
          <span>Запросити друзів</span>
        </div>
        <span className="text-[11px] font-medium text-textMuted">
          Онлайн: {onlineCount}
        </span>
      </div>

      {feedback && (
        <p className="mt-1.5 text-[11px] font-medium text-terracotta">{feedback}</p>
      )}

      <div className="mt-2.5 flex max-h-40 flex-col gap-1.5 overflow-y-auto pr-0.5">
        {sortedFriends.map((friend) => {
          const presence = presenceByUserId[friend.peer.id];
          const isOnline = Boolean(presence?.online);
          const alreadyHere = presence?.roomCode === roomCode;
          const isSent = Boolean(sentIds[friend.peer.id]);
          const gameTitle = presence?.gameId
            ? CATALOG_GAMES[presence.gameId]?.titleUk ?? presence.gameId
            : null;

          return (
            <div
              key={friend.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-borderWarm/80 bg-canvas/55 px-2.5 py-1.5"
            >
              <div className="flex min-w-0 items-center gap-2">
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
                  <p className="truncate text-[10px] text-textMuted">
                    {alreadyHere
                      ? 'Уже в цій кімнаті'
                      : isOnline
                        ? gameTitle
                          ? `У грі · ${gameTitle}`
                          : 'У мережі'
                        : 'Не в мережі'}
                  </p>
                </div>
              </div>

              {!alreadyHere && (
                <button
                  type="button"
                  disabled={!isOnline || sendingId === friend.peer.id || isSent}
                  onClick={() => void handleInvite(friend.peer.id)}
                  className="inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border border-olive/35 bg-felt px-2.5 text-[11px] font-semibold text-olive transition hover:bg-olive hover:text-onAccent disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {sendingId === friend.peer.id ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : isSent ? (
                    <>
                      <Check className="h-3 w-3" />
                      Надіслано
                    </>
                  ) : (
                    <>
                      <Send className="h-3 w-3" />
                      Запросити
                    </>
                  )}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
