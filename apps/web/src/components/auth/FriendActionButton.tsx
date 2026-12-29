'use client';

import { useState } from 'react';
import { Check, Clock, Loader2, UserCheck, UserPlus } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { useFriendsPresence } from './FriendsPresenceProvider';

export interface FriendActionButtonProps {
  targetUserId: string;
  compact?: boolean;
}

export function FriendActionButton({
  targetUserId,
  compact = false,
}: FriendActionButtonProps) {
  const { profile } = useAuth();
  const {
    getRelationWith,
    sendFriendRequest,
    acceptFriendRequest,
    removeFriendship,
  } = useFriendsPresence();
  const [busy, setBusy] = useState<boolean>(false);

  if (!profile) return null;
  const relation = getRelationWith(targetUserId);
  if (relation.kind === 'self') return null;

  const baseClass = compact
    ? 'inline-flex h-8 items-center gap-1 rounded-xl border px-2.5 text-[11px] font-semibold transition disabled:opacity-55'
    : 'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-55';

  if (relation.kind === 'friends') {
    return (
      <button
        type="button"
        disabled={busy}
        title="Ви друзі (натисніть, щоб видалити з друзів)"
        onClick={async () => {
          setBusy(true);
          try {
            await removeFriendship(relation.friendshipId);
          } finally {
            setBusy(false);
          }
        }}
        className={`${baseClass} border-olive/35 bg-felt text-olive hover:border-terracotta/40 hover:text-terracotta`}
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserCheck className="h-3.5 w-3.5" />}
        <span>У друзях</span>
      </button>
    );
  }

  if (relation.kind === 'outgoing') {
    return (
      <button
        type="button"
        disabled={busy}
        title="Скасувати запит у друзі"
        onClick={async () => {
          setBusy(true);
          try {
            await removeFriendship(relation.friendshipId);
          } finally {
            setBusy(false);
          }
        }}
        className={`${baseClass} border-borderWarm bg-canvas/70 text-textMuted hover:text-textPrimary`}
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Clock className="h-3.5 w-3.5" />}
        <span>Запит надіслано</span>
      </button>
    );
  }

  if (relation.kind === 'incoming') {
    return (
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await acceptFriendRequest(relation.friendshipId);
          } finally {
            setBusy(false);
          }
        }}
        className={`${baseClass} border-olive bg-olive text-onAccent hover:bg-oliveHover`}
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
        <span>Прийняти запит</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await sendFriendRequest(targetUserId);
        } finally {
          setBusy(false);
        }
      }}
      className={`${baseClass} border-terracotta/40 bg-terracotta/12 text-terracotta hover:bg-terracotta hover:text-onAccent`}
    >
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserPlus className="h-3.5 w-3.5" />}
      <span>Додати в друзі</span>
    </button>
  );
}
