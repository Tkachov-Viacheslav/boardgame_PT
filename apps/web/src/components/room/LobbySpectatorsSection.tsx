'use client';

import { Crown, Dices, Hand, UserX } from 'lucide-react';
import type {
  AckResponse,
  ParticipantRole,
  ParticipantView,
} from '@boardgame/shared';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { cn } from '@/lib/cn';
import { LobbyNicknameEditor } from './LobbyNicknameEditor';

export interface LobbySpectatorsSectionProps {
  spectators: ParticipantView[];
  myId: string;
  myRole: ParticipantRole;
  isHost: boolean;
  onToggleNextGameQueue: () => void;
  onDraftNextPlayers: () => void;
  onUpdateNickname: (nickname: string) => Promise<AckResponse>;
  onKickParticipant: (targetPlayerId: string) => void;
}

function SpectatorChip({
  spec,
  isMe,
  canKick,
  onUpdateNickname,
  onKickParticipant,
}: {
  spec: ParticipantView;
  isMe: boolean;
  canKick: boolean;
  onUpdateNickname: (nickname: string) => Promise<AckResponse>;
  onKickParticipant: (targetPlayerId: string) => void;
}): React.JSX.Element {
  const isQueued = Boolean(spec.wantsNextGame);

  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 rounded-full border py-1 pl-1.5 pr-3 text-xs font-medium text-textPrimary transition',
        isQueued
          ? 'border-olive/50 bg-felt/60'
          : 'border-borderWarm bg-canvas/80',
      )}
    >
      <AvatarBadge
        nickname={spec.nickname}
        avatarSeed={spec.avatarSeed}
        avatarUrl={spec.avatarUrl}
        isOnline={spec.isConnected}
        size="sm"
      />
      {isMe ? (
        <LobbyNicknameEditor
          nickname={spec.nickname}
          compact
          onSave={onUpdateNickname}
        />
      ) : (
        <span>{spec.nickname}</span>
      )}
      {isQueued && (
        <span
          title="Хоче в наступну партію"
          className="inline-flex items-center gap-0.5 rounded-full bg-olive/15 px-1.5 py-0.5 text-[10px] font-bold text-olive"
        >
          <Hand className="h-3 w-3" />
          Хоче грати
        </span>
      )}
      {spec.isHost && <Crown className="h-3.5 w-3.5 text-[#B48A4E] dark:text-[#DFB674]" />}
      {canKick && (
        <button
          type="button"
          onClick={() => onKickParticipant(spec.id)}
          title={`Виключити ${spec.nickname} з кімнати`}
          aria-label={`Виключити ${spec.nickname}`}
          className="inline-flex h-5 w-5 items-center justify-center rounded-full text-textMuted transition hover:bg-terracotta/15 hover:text-terracotta"
        >
          <UserX className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}

export function LobbySpectatorsSection({
  spectators,
  myId,
  myRole,
  isHost,
  onToggleNextGameQueue,
  onDraftNextPlayers,
  onUpdateNickname,
  onKickParticipant,
}: LobbySpectatorsSectionProps): React.JSX.Element | null {
  if (spectators.length === 0) {
    return null;
  }

  const me = spectators.find((s) => s.id === myId);
  const myQueued = Boolean(me?.wantsNextGame);
  const queuedCount = spectators.filter((s) => s.wantsNextGame).length;
  const connectedQueuedCount = spectators.filter(
    (s) => s.wantsNextGame && s.isConnected,
  ).length;
  const sorted = [...spectators].sort(
    (a, b) => Number(Boolean(b.wantsNextGame)) - Number(Boolean(a.wantsNextGame)),
  );

  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-textMuted">
            Глядачі ({spectators.length})
          </h3>
          {queuedCount > 0 && (
            <span className="rounded-lg border border-olive/35 bg-felt px-2 py-0.5 text-[11px] font-semibold text-olive">
              Охочі: {queuedCount}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {myRole === 'spectator' && (
            <button
              type="button"
              aria-pressed={myQueued}
              onClick={onToggleNextGameQueue}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition active:scale-95',
                myQueued
                  ? 'border-olive bg-olive text-onAccent shadow-sm hover:bg-oliveHover'
                  : 'border-borderWarm bg-canvas text-textPrimary hover:bg-table',
              )}
            >
              <Hand className="h-3.5 w-3.5" />
              {myQueued ? 'У списку охочих ✓' : 'Хочу в наступну партію'}
            </button>
          )}

          {isHost && connectedQueuedCount > 0 && (
            <button
              type="button"
              onClick={onDraftNextPlayers}
              className="inline-flex items-center gap-1.5 rounded-xl bg-terracotta px-3 py-1.5 text-xs font-semibold text-onAccent shadow-sm transition hover:bg-terracottaHover active:scale-95"
            >
              <Dices className="h-3.5 w-3.5" />
              Випадковий вибір ({connectedQueuedCount})
            </button>
          )}
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-2">
        {sorted.map((spec) => (
          <SpectatorChip
            key={spec.id}
            spec={spec}
            isMe={spec.id === myId}
            canKick={isHost && spec.id !== myId && !spec.isHost}
            onUpdateNickname={onUpdateNickname}
            onKickParticipant={onKickParticipant}
          />
        ))}
      </div>
    </div>
  );
}
